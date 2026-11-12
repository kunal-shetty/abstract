import { requireAdmin } from "@/lib/admin-auth";
import { setReportStatus } from "@/lib/db";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await params;
  const { status } = await req.json().catch(() => ({}));
  if (!["open", "resolved", "dismissed"].includes(status)) return Response.json({ error: "bad status" }, { status: 400 });
  await setReportStatus(id, status);
  return Response.json({ ok: true });
}
