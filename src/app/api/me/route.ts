import { deleteUser, ensureUser, getAccount, updateProfile } from "@/lib/account";
import { usingSupabase } from "@/lib/db";
import { clearSession, getSession, googleConfig, sameOrigin } from "@/lib/session";

export const dynamic = "force-dynamic";

const configured = () => googleConfig() !== null && usingSupabase();
const deny = (status: number, error: string) => Response.json({ error }, { status });

// GET /api/me : who is signed in, plus their profile, saves and understood papers.
export async function GET() {
  if (!configured()) return Response.json({ configured: false, user: null });
  const user = await getSession();
  if (!user) return Response.json({ configured: true, user: null });
  try {
    let account = await getAccount(user.id);
    // Session is valid but the row is gone (e.g. database reset): recreate it.
    if (!account.profile) account = { ...account, profile: (await ensureUser(user)).profile };
    return Response.json({ configured: true, user, ...account });
  } catch (e) {
    return deny(500, (e as Error).message);
  }
}

// PATCH /api/me : update name, college, topics, level, streak.
export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return deny(403, "forbidden");
  const user = await getSession();
  if (!user) return deny(401, "not signed in");
  try {
    const profile = await updateProfile(user.id, (await req.json().catch(() => ({}))) ?? {});
    return Response.json({ profile });
  } catch (e) {
    return deny(400, (e as Error).message);
  }
}

// DELETE /api/me : delete the account and everything attached to it.
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return deny(403, "forbidden");
  const user = await getSession();
  if (!user) return deny(401, "not signed in");
  try {
    await deleteUser(user.id);
    await clearSession();
    return Response.json({ ok: true });
  } catch (e) {
    return deny(500, (e as Error).message);
  }
}
