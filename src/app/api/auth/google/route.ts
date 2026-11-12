import { googleConfig, pkceChallenge, randomToken, safeNext, setOAuthCookie } from "@/lib/session";
import { redirectUri, requestOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

// GET /api/auth/google?next=/library : start Google sign-in (authorization code flow + PKCE).
export async function GET(req: Request) {
  const cfg = googleConfig();
  if (!cfg) return Response.redirect(`${requestOrigin(req)}/profile?error=${encodeURIComponent("Sign-in is not configured on this server")}`);

  const state = randomToken();
  const verifier = randomToken();
  await setOAuthCookie({ state, verifier, next: safeNext(new URL(req.url).searchParams.get("next")) });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri(req),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: pkceChallenge(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return Response.redirect(url.toString());
}
