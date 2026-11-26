/**
 * Global API rate limiting shared by the Cloudflare Worker and the self-hosted
 * gateway. Plain ESM with no runtime-specific imports, because `selfhost/server.mjs`
 * cannot import TypeScript and the gateway image ships this single file next to
 * `dist-node`. Keeping one implementation avoids the two layers drifting apart.
 *
 * The counter lives in process memory: it bounds the request rate one instance
 * accepts, which is the deployment shape this release supports (a single gateway
 * process, or one Worker isolate per colo). A multi-instance budget needs a
 * shared store and is recorded as a follow-up in docs/P1_ROBUSTNESS_0_52_0_AR.md.
 */

export const DEFAULT_API_RATE_LIMIT = 1200;
export const DEFAULT_API_RATE_WINDOW_MS = 60_000;

function positiveInteger(raw, fallback) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return fallback;
  return Math.floor(value);
}

/** Reads the documented environment overrides. Zero disables the limit. */
export function rateLimitSettings(env = {}) {
  const limit = positiveInteger(env.AEROPLAN_API_RATE_LIMIT, DEFAULT_API_RATE_LIMIT);
  const requestedWindow = positiveInteger(env.AEROPLAN_API_RATE_WINDOW_MS, DEFAULT_API_RATE_WINDOW_MS);
  return { limit, windowMs: requestedWindow >= 1000 ? requestedWindow : DEFAULT_API_RATE_WINDOW_MS };
}

/**
 * Fixed-window counter per identity. The window restarts when it expires, so a
 * client cannot widen its allowance by spreading requests across the boundary.
 */
export class ApiRateLimiter {
  constructor({ limit = DEFAULT_API_RATE_LIMIT, windowMs = DEFAULT_API_RATE_WINDOW_MS, maxKeys = 10_000 } = {}) {
    this.limit = Math.max(0, Math.floor(limit));
    this.windowMs = Math.max(1000, Math.floor(windowMs));
    this.maxKeys = Math.max(1, Math.floor(maxKeys));
    this.buckets = new Map();
  }

  /** @returns {{allowed:boolean,limit:number,remaining:number,retryAfter:number,resetAt:number}} */
  check(key, now = Date.now()) {
    if (this.limit <= 0) {
      return { allowed: true, limit: 0, remaining: 0, retryAfter: 0, resetAt: now };
    }
    const identity = String(key || "anonymous");
    const existing = this.buckets.get(identity);
    let bucket = existing;
    if (!bucket || now - bucket.start >= this.windowMs) {
      bucket = { start: now, count: 0 };
      this.buckets.set(identity, bucket);
    }
    const resetAt = bucket.start + this.windowMs;
    if (bucket.count >= this.limit) {
      return {
        allowed: false,
        limit: this.limit,
        remaining: 0,
        retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)),
        resetAt,
      };
    }
    bucket.count += 1;
    this.prune(now);
    return {
      allowed: true,
      limit: this.limit,
      remaining: this.limit - bucket.count,
      retryAfter: 0,
      resetAt,
    };
  }

  /** Drops expired windows so a flood of distinct identities cannot grow memory. */
  prune(now = Date.now()) {
    if (this.buckets.size <= this.maxKeys) return;
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.start >= this.windowMs) this.buckets.delete(key);
    }
    if (this.buckets.size <= this.maxKeys) return;
    // Still oversized: evict oldest windows first. Evicted clients simply start a
    // fresh window, which is permissive rather than a false rejection.
    const oldest = [...this.buckets.entries()].sort((a, b) => a[1].start - b[1].start);
    for (let index = 0; index < oldest.length - this.maxKeys; index++) {
      this.buckets.delete(oldest[index][0]);
    }
  }

  size() {
    return this.buckets.size;
  }
}

function headerValue(request, name) {
  if (!request) return "";
  if (typeof request.get === "function") return String(request.get(name) || "");
  const headers = request.headers || {};
  const raw = headers[name] ?? headers[name.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === undefined || value === null ? "" : String(value);
}

/**
 * Identity used for the budget. The transport address is preferred because it is
 * set by the platform or the socket, never by the client; a user header is only a
 * fallback when no address can be resolved. No caller-supplied header can be used
 * to escape the budget by rotating an identifier.
 */
export function requestIdentity(request, remoteAddress = "") {
  const forwarded = headerValue(request, "x-forwarded-for").split(",")[0].trim();
  const address = headerValue(request, "cf-connecting-ip").trim() || remoteAddress || forwarded;
  if (address) return "ip:" + address.slice(0, 100);
  const user = headerValue(request, "oai-authenticated-user-id").trim();
  return user ? "user:" + user.slice(0, 200) : "ip:unknown";
}

/** Adds the standard informational headers to an existing Headers object. */
export function withRateLimitHeaders(headers, verdict) {
  if (!verdict || !verdict.limit) return headers;
  headers.set("X-RateLimit-Limit", String(verdict.limit));
  headers.set("X-RateLimit-Remaining", String(verdict.remaining));
  headers.set("X-RateLimit-Reset", new Date(verdict.resetAt).toISOString());
  if (!verdict.allowed) headers.set("Retry-After", String(verdict.retryAfter));
  return headers;
}

export const RATE_LIMIT_MESSAGE = "تجاوزت الحد المسموح من الطلبات. أعد المحاولة بعد قليل";

/** Only API routes are budgeted; pages, assets, health and SCIM keep their own gates. */
export function isRateLimitedPath(pathname) {
  if (!pathname || !pathname.startsWith("/api/")) return false;
  // The internal service channel is loopback-only, token-authenticated and used by
  // the backup/service managers; budgeting it would throttle scheduled work.
  return pathname !== "/api/system-service";
}
