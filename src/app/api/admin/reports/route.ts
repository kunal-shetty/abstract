import { requireAdmin } from "@/lib/admin-auth";
import { getReports } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const reports = await getReports();
  return Response.json({ reports: reports.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
}
