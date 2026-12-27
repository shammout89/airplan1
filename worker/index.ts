import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import { runAdFeedSchedules } from "../lib/ad-publication-sync";
import { applySecurityHeaders } from "../lib/security-headers";
import { REQUEST_ID_HEADER, requestWithId, resolveRequestId } from "../lib/request-id";
import {
  ApiRateLimiter,
  RATE_LIMIT_MESSAGE,
  isRateLimitedPath,
  rateLimitSettings,
  requestIdentity,
  withRateLimitHeaders,
} from "../lib/api-rate-limit.mjs";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import {
  deploymentTrust,
  sanitizeIngressHeaders,
  trustPlatformIdentity,
} from "../lib/deployment-trust.mjs";

// The gateway enforces the same headers for the self-hosted path. Dev keeps the
// upstream CSP because Vite injects inline HMR scripts and a websocket.
function hardened(response: Response, requestId: string): Response {
  const headers = applySecurityHeaders(new Headers(response.headers), { csp: !import.meta.env.DEV });
  if (!headers.has(REQUEST_ID_HEADER)) headers.set(REQUEST_ID_HEADER, requestId);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// One limiter per isolate configuration. The Worker has no durable counter, so the
// budget is per isolate; docs/P1_ROBUSTNESS_0_52_0_AR.md records that boundary.
let limiter: ApiRateLimiter | null = null;
let limiterKey = "";
function limiterFor(env: Cloudflare.Env) {
  const settings = rateLimitSettings({
    AEROPLAN_API_RATE_LIMIT: (env as Record<string, string | undefined>).AEROPLAN_API_RATE_LIMIT,
    AEROPLAN_API_RATE_WINDOW_MS: (env as Record<string, string | undefined>).AEROPLAN_API_RATE_WINDOW_MS,
  });
  const key = `${settings.limit}:${settings.windowMs}`;
  if (!limiter || limiterKey !== key) {
    limiter = new ApiRateLimiter(settings);
    limiterKey = key;
  }
  return limiter;
}

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const dev = Boolean(import.meta.env.DEV);
    const hostname = new URL(request.url).hostname;
    // F-02: Cloudflare/D1 has no signed audit chain. Fail closed unless this is
    // local development/preview, a managed Sites preview hostname, or the deployment
    // explicitly accepts preview-only mode.
    const trust = deploymentTrust({ env, dev, hostname });
    if (!trust.allowed) {
      const blockedId = resolveRequestId(request);
      const headers = new Headers({ "Content-Type": "application/json; charset=utf-8" });
      return hardened(
        new Response(JSON.stringify({ error: trust.message, requestId: blockedId }), {
          status: trust.status,
          headers,
        }),
        blockedId,
      );
    }
    // F-03: strip client-supplied identity/forwarding headers. Platform-injected
    // identity is honored only when this deployment explicitly trusts the platform.
    const sanitized = sanitizeIngressHeaders(request.headers, {
      trustIdentityHeaders: trustPlatformIdentity({ env, dev, hostname }),
    });
    const ingress = sanitized ? new Request(request, { headers: sanitized }) : request;
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const requestId = resolveRequestId(ingress);
    let verdict: ReturnType<ApiRateLimiter["check"]> | null = null;
    if (isRateLimitedPath(new URL(ingress.url).pathname)) {
      verdict = limiterFor(env).check(requestIdentity(ingress));
      if (!verdict.allowed) {
        const headers = withRateLimitHeaders(
          new Headers({ "Content-Type": "application/json; charset=utf-8" }),
          verdict,
        );
        return hardened(
          new Response(JSON.stringify({ error: RATE_LIMIT_MESSAGE, requestId }), { status: 429, headers }),
          requestId,
        );
      }
    }
    const response = hardened(
      await runWithConnectorBinding(binding, async () =>
        handler.fetch(requestWithId(ingress, requestId), env, ctx),
      ),
      requestId,
    );
    if (verdict) withRateLimitHeaders(response.headers, verdict);
    return response;
  },
  // Cron trigger (see vite.config.ts `triggers`): the AD feed is read on the server
  // schedule, not from a browser tab. Each workspace keeps its own next-due time.
  async scheduled(_event: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      runAdFeedSchedules(env.DB!)
        .then((summary) => {
          if (summary.ran) console.log(JSON.stringify({ event: "ad-feed-schedule", ...summary }));
        })
        .catch((e) => console.error("ad-feed-schedule failed:", e instanceof Error ? e.message : String(e))),
    );
  },
};

export default worker;
