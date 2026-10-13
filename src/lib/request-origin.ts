import type { NextRequest } from "next/server";

/**
 * The origin the visitor actually used (e.g. 127.0.0.1 vs localhost, or the public domain behind a proxy),
 * so redirects after email links and OAuth keep the session cookies they just set.
 */
export function publicOrigin(request: NextRequest) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
    return `${proto}://${forwardedHost}`;
  }
  const host = request.headers.get("host");
  return host ? `${request.nextUrl.protocol}//${host}` : request.nextUrl.origin;
}
