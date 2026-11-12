import { requireAdmin } from "@/lib/admin-auth";
import { getPaper, updatePaper, type PaperPatch } from "@/lib/db";

const STATUSES = ["draft", "published", "hidden"];
const TEXT_FIELDS = ["hook", "whyItMatters"] as const;

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  if (!(await getPaper(id))) return Response.json({ error: "not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));

  const patch: PaperPatch = {};
  if (STATUSES.includes(body.status)) patch.status = body.status;
  if (typeof body.reviewed === "boolean") patch.reviewed = body.reviewed;
  if (body.content && typeof body.content === "object") {
    const content: Record<string, unknown> = {};
    // Shape is validated loosely here; the admin UI enforces 5 slides.
    for (const f of TEXT_FIELDS) if (typeof body.content[f] === "string") content[f] = body.content[f];
    if (Array.isArray(body.content.slides)) content.slides = body.content.slides;
    if (Array.isArray(body.content.summary)) content.summary = body.content.summary;
    if (typeof body.content.diagram === "string") content.diagram = body.content.diagram;
    patch.content = content as PaperPatch["content"];
  }
  await updatePaper(id, patch);
  return Response.json({ paper: await getPaper(id) });
}
