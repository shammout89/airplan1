// Request correlation for both request paths. An inbound id is reused only when
// it looks like our own id format; otherwise a fresh one is generated so a client
// cannot inject arbitrary text into logs or response headers.
const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

export function resolveRequestId(request: Request): string {
  const incoming = request.headers.get("x-request-id");
  return incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
}

// Forwards the resolved id to the application so route handlers and logs can use
// the same correlation value.
export function requestWithId(request: Request, id: string): Request {
  if (request.headers.get("x-request-id") === id) return request;
  const headers = new Headers(request.headers);
  headers.set("x-request-id", id);
  return new Request(request, { headers });
}

export const REQUEST_ID_HEADER = "X-Request-Id";
