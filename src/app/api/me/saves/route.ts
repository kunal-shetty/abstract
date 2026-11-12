import { addSaves, removeSave } from "@/lib/account";
import { getSession, sameOrigin } from "@/lib/session";

// POST /api/me/saves  { paperIds: [...] }  save one or more papers
// POST /api/me/saves  { paperId, saved: false }  remove one
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  const user = await getSession();
  if (!user) return Response.json({ error: "not signed in" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) ?? {};
  try {
    if (body.saved === false && typeof body.paperId === "string") await removeSave(user.id, body.paperId);
    else await addSaves(user.id, body.paperIds ?? (body.paperId ? [body.paperId] : []));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
