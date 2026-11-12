import "server-only";

/** Public origin of this request (honours a reverse proxy's forwarded headers). */
export function requestOrigin(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return new URL(req.url).origin;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Must be listed under "Authorised redirect URIs" on the Google OAuth client. */
export const redirectUri = (req: Request) => `${requestOrigin(req)}/api/auth/google/callback`;
