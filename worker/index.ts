import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import { applySecurityHeaders } from "../lib/security-headers";
import { REQUEST_ID_HEADER, requestWithId, resolveRequestId } from "../lib/request-id";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

// The gateway enforces the same headers for the self-hosted path. Dev keeps the
// upstream CSP because Vite injects inline HMR scripts and a websocket.
function hardened(response: Response, requestId: string): Response {
  const headers = applySecurityHeaders(new Headers(response.headers), { csp: !import.meta.env.DEV });
  if (!headers.has(REQUEST_ID_HEADER)) headers.set(REQUEST_ID_HEADER, requestId);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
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
    const requestId = resolveRequestId(request);
    return runWithConnectorBinding(binding, async () =>
      hardened(await handler.fetch(requestWithId(request, requestId), env, ctx), requestId),
    );
  },
};

export default worker;
