import { logEvents } from "@/lib/db";

const EVENTS = new Set(["view", "open_story", "read_summary", "save", "skip", "share", "quiz", "open_pdf"]);

export async function POST(req: Request) {
  const raw = await req.json().catch(() => []);
  const events = (Array.isArray(raw) ? raw : [])
    .filter((e) => e && EVENTS.has(e.event) && typeof e.paperId === "string")
    .slice(0, 100);
  if (events.length) await logEvents(events);
  return new Response(null, { status: 204 });
}
