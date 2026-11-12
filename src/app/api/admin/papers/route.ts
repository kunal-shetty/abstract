import { requireAdmin } from "@/lib/admin-auth";
import { getAllPapers, getReports } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const [papers, reports] = await Promise.all([getAllPapers(), getReports()]);
  const open = (id: string) => reports.filter((r) => r.paperId === id && r.status === "open").length;
  return Response.json({ papers: papers.map((p) => ({ ...p, openReports: open(p.id) })) });
}
