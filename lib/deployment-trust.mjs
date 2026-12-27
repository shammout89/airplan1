/**
 * Deployment trust rules for the Cloudflare Worker entry and tests (F-02, F-03).
 *
 * Owner decision (2026-12-27): self-host Docker with Node/SQLite is the only
 * supported production deployment because it enforces the signed audit chain.
 * Cloudflare/D1 is preview/development only. The worker refuses requests unless
 * it runs in local development/preview, on a managed ChatGPT Sites hostname
 * (*.chatgpt.site), or the deployment explicitly acknowledges the preview-only
 * boundary. Any other hostname (including a custom domain or a standalone
 * Cloudflare deployment) stays fail-closed until both variables are set.
 *
 * Identity headers are accepted only from the managed hosting platform, which
 * strips client-supplied values before injection. Every other ingress strips
 * client `oai-*`, `x-oai-*`, `x-forwarded-*`, `Forwarded` and `x-vinext-*`
 * headers. Untrusted identity headers are removed, so requests fail closed with
 * 401 instead of trusting a client-supplied user ID.
 */

export const D1_PREVIEW_ACK = "preview-only-no-signed-audit";
export const TRUSTED_IDENTITY_SOURCE = "platform";
export const HOSTED_PREVIEW_DOMAIN = "chatgpt.site";
export const DEPLOYMENT_BLOCKED_MESSAGE =
  "النشر على Cloudflare/D1 غير مدعوم للإنتاج لأن سلسلة التدقيق الموقعة غير متاحة فيه. استخدم النشر الذاتي عبر Docker للإنتاج. لمعاينة تطويرية فقط اضبط AEROPLAN_D1_PREVIEW_ACK=preview-only-no-signed-audit.";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** True only for the OpenAI-managed Sites hostname namespace. */
export function isHostedPreviewHost(hostname = "") {
  const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
  return host === HOSTED_PREVIEW_DOMAIN || host.endsWith("." + HOSTED_PREVIEW_DOMAIN);
}
const IDENTITY_HEADERS = new Set([
  "oai-authenticated-user-id",
  "oai-authenticated-user-email",
  "oai-authenticated-user-full-name",
  "oai-authenticated-user-full-name-encoding",
]);

/**
 * Returns the deployment guard verdict for a worker request.
 * @param {{env?: object, dev?: boolean, hostname?: string}} [options]
 * @returns {{allowed:boolean, mode:string, status:number, message:string}}
 */
export function deploymentTrust({ env = {}, dev = false, hostname = "" } = {}) {
  const config = /** @type {Record<string, string | undefined>} */ (env || {});
  const host = String(hostname || "").toLowerCase();
  if (dev || LOCAL_HOSTNAMES.has(host)) {
    return { allowed: true, mode: "local-preview", status: 200, message: "" };
  }
  if (isHostedPreviewHost(host)) {
    return { allowed: true, mode: "hosted-preview", status: 200, message: "" };
  }
  if (String(config.AEROPLAN_D1_PREVIEW_ACK || "").trim() === D1_PREVIEW_ACK) {
    return { allowed: true, mode: "d1-preview", status: 200, message: "" };
  }
  return {
    allowed: false,
    mode: "blocked",
    status: 503,
    message: DEPLOYMENT_BLOCKED_MESSAGE,
  };
}

/**
 * True only when platform-injected identity headers may be trusted.
 * Managed Sites hostnames are trusted by default. On any other hostname an
 * explicit AEROPLAN_TRUSTED_IDENTITY_SOURCE=platform setting is required; an
 * unrecognized non-empty setting fails closed even on a managed hostname.
 * @param {{env?: object, dev?: boolean, hostname?: string}} [options]
 */
export function trustPlatformIdentity({ env = {}, dev = false, hostname = "" } = {}) {
  const config = /** @type {Record<string, string | undefined>} */ (env || {});
  if (Boolean(dev)) return true;
  const source = String(config.AEROPLAN_TRUSTED_IDENTITY_SOURCE || "").trim();
  if (source) return source === TRUSTED_IDENTITY_SOURCE;
  return isHostedPreviewHost(hostname);
}

/**
 * Removes client-settable identity and forwarding headers from a worker request.
 * Returns null when no header changed so the caller can keep the original Request
 * (and its platform metadata) intact.
 * @param {HeadersInit} input
 * @param {{trustIdentityHeaders?: boolean}} [options]
 * @returns {Headers | null}
 */
export function sanitizeIngressHeaders(input, { trustIdentityHeaders = false } = {}) {
  const headers = new Headers(input);
  let changed = false;
  for (const name of [...headers.keys()]) {
    const lower = name.toLowerCase();
    const forwarding = lower.startsWith("x-oai-") ||
      lower.startsWith("x-forwarded-") ||
      lower === "forwarded" ||
      lower.startsWith("x-vinext-");
    const identity = lower.startsWith("oai-") &&
      !(trustIdentityHeaders && IDENTITY_HEADERS.has(lower));
    if (forwarding || identity) {
      headers.delete(name);
      changed = true;
    }
  }
  return changed ? headers : null;
}
