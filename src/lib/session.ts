import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

// Our own sign-in: Google OAuth 2.0 (authorization code + PKCE) handled by the routes in
// app/api/auth/google, and a signed, httpOnly session cookie. No third-party auth service.

export interface SessionUser {
  id: string; // users.id (a UUID derived from the Google account id)
  email: string;
  name: string;
  picture: string | null;
}

const SESSION_COOKIE = "ps_session";
export const OAUTH_COOKIE = "ps_oauth";
const SESSION_DAYS = 30;

export const googleConfig = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const secret = process.env.SESSION_SECRET;
  return clientId && clientSecret && secret && secret.length >= 32 ? { clientId, clientSecret, secret } : null;
};

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

/** Compact signed token: base64url(JSON payload) + "." + HMAC-SHA256. */
export function seal(payload: object, maxAgeSec: number): string {
  const cfg = googleConfig();
  if (!cfg) throw new Error("auth is not configured");
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + maxAgeSec }));
  return `${body}.${sign(body, cfg.secret)}`;
}

export function unseal<T>(token: string | undefined): T | null {
  const cfg = googleConfig();
  if (!cfg || !token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = Buffer.from(sign(body, cfg.secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as T & { exp: number };
    return data.exp > Date.now() / 1000 ? data : null;
  } catch {
    return null;
  }
}

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

export async function getSession(): Promise<SessionUser | null> {
  const s = unseal<SessionUser>((await cookies()).get(SESSION_COOKIE)?.value);
  return s ? { id: s.id, email: s.email, name: s.name, picture: s.picture } : null;
}

export async function setSession(user: SessionUser) {
  const age = SESSION_DAYS * 86400;
  (await cookies()).set(SESSION_COOKIE, seal(user, age), cookieOpts(age));
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function setOAuthCookie(data: { state: string; verifier: string; next: string }) {
  (await cookies()).set(OAUTH_COOKIE, seal(data, 600), cookieOpts(600));
}

export async function takeOAuthCookie() {
  const jar = await cookies();
  const data = unseal<{ state: string; verifier: string; next: string }>(jar.get(OAUTH_COOKIE)?.value);
  jar.delete(OAUTH_COOKIE);
  return data;
}

export const randomToken = () => randomBytes(32).toString("base64url");
export const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

/** Only same-site relative paths are allowed as a post-login destination. */
export const safeNext = (next: string | null | undefined) => (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/");

/** State-changing account routes: the cookie is SameSite=Lax; also require a same-origin request. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    return false;
  }
}

/** Stable UUID (v5-style, SHA-1) for a Google account id, used as users.id. */
export function userIdForGoogle(sub: string): string {
  const h = createHash("sha1").update("paperscroll:google:" + sub).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
