import { getPublishedPapers } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/papers?ids=a,b — used by the library page.
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const papers = await getPublishedPapers();
  const byId = new Map(papers.map((p) => [p.id, p]));
  return Response.json({ papers: ids.map((id) => byId.get(id)).filter(Boolean) });
}
