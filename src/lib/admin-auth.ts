import "server-only";

/** Admin API guard: requires the x-admin-token header to match ADMIN_TOKEN. */
export function requireAdmin(req: Request): Response | null {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) return Response.json({ error: "ADMIN_TOKEN is not configured" }, { status: 503 });
  if (req.headers.get("x-admin-token") !== expected) return Response.json({ error: "unauthorized" }, { status: 401 });
  return null;
}
