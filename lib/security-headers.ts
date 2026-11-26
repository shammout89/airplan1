// Shared definition of the response security headers for both request paths:
// the Cloudflare/Vinext worker (worker/index.ts) and the self-hosted Node
// gateway (selfhost/server.mjs). The gateway keeps its own copy because it runs
// as plain ESM; `npm run check:consistency` fails if the two CSP texts drift.
export const DOCUMENT_CSP =
  "default-src 'none'; script-src 'self' 'unsafe-inline'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self'; worker-src 'self' blob:; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()",
};

// Adds the headers that are missing from an upstream response without
// overwriting anything the application set deliberately.
export function applySecurityHeaders(target: Headers, { csp = true }: { csp?: boolean } = {}): Headers {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!target.has(name)) target.set(name, value);
  }
  if (csp && !target.has("Content-Security-Policy")) {
    target.set("Content-Security-Policy", DOCUMENT_CSP);
  }
  return target;
}
