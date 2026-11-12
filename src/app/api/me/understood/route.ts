import { addUnderstood } from "@/lib/account";
import { getSession, sameOrigin } from "@/lib/session";

// POST /api/me/understood  { paperId } : the user finished the summary of this paper.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "forbidden" }, { status: 403 });
  const user = await getSession();
  if (!user) return Response.json({ error: "not signed in" }, { status: 401 });
  const { paperId } = (await req.json().catch(() => ({}))) ?? {};
  if (typeof paperId !== "string") return Response.json({ error: "paperId required" }, { status: 400 });
  try {
    await addUnderstood(user.id, paperId);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
