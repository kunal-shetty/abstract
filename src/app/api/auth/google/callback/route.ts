import { ensureUser } from "@/lib/account";
import { redirectUri, requestOrigin } from "@/lib/origin";
import { googleConfig, setSession, takeOAuthCookie, userIdForGoogle } from "@/lib/session";

export const dynamic = "force-dynamic";

interface IdClaims {
  iss: string;
  aud: string;
  sub: string;
  exp: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

// GET /api/auth/google/callback?code=…&state=… : Google sends the user back here.
export async function GET(req: Request) {
  const origin = requestOrigin(req);
  const fail = (msg: string) => Response.redirect(`${origin}/profile?error=${encodeURIComponent(msg)}`);
  const cfg = googleConfig();
  if (!cfg) return fail("Sign-in is not configured on this server");

  const q = new URL(req.url).searchParams;
  const pending = await takeOAuthCookie();
  if (q.get("error")) return fail(q.get("error") === "access_denied" ? "Sign-in was cancelled" : `Google returned: ${q.get("error")}`);
  const code = q.get("code");
  // The state value ties this response to the browser that started the flow (CSRF protection).
  if (!code || !pending || q.get("state") !== pending.state) return fail("Sign-in expired or was started in another tab. Please try again.");

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: redirectUri(req),
        grant_type: "authorization_code",
        code_verifier: pending.verifier,
      }),
    });
    const tokens = (await res.json()) as { id_token?: string; error?: string; error_description?: string };
    if (!res.ok || !tokens.id_token) return fail(`Google sign-in failed: ${tokens.error_description ?? tokens.error ?? res.status}`);

    // The ID token came straight from Google's token endpoint over TLS, authenticated with our
    // client secret, so its claims can be trusted without re-verifying the signature (OIDC Core 3.1.3.7).
    const claims = JSON.parse(Buffer.from(tokens.id_token.split(".")[1], "base64url").toString()) as IdClaims;
    const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
    if (!issOk || claims.aud !== cfg.clientId || claims.exp < Date.now() / 1000 || !claims.sub) return fail("Google sign-in returned an invalid token");
    if (!claims.email || claims.email_verified === false) return fail("Your Google account's email address isn't verified");

    const user = {
      id: userIdForGoogle(claims.sub),
      email: claims.email,
      name: claims.name ?? claims.email.split("@")[0],
      picture: claims.picture ?? null,
    };
    const { isNew } = await ensureUser(user);
    await setSession(user);
    return Response.redirect(`${origin}${isNew ? "/profile?welcome=1" : pending.next}`);
  } catch (e) {
    console.error("google callback failed:", e);
    return fail("Something went wrong while signing you in. Please try again.");
  }
}
