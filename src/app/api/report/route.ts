import { addReport, getPaper } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const paperId = String(body?.paperId ?? "");
  const field = String(body?.field ?? "other").slice(0, 40);
  const note = String(body?.note ?? "").slice(0, 1000);
  if (!paperId || !(await getPaper(paperId))) return Response.json({ error: "unknown paper" }, { status: 400 });
  await addReport({ paperId, field, note });
  return Response.json({ ok: true });
}
