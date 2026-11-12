import { getPublishedPapers } from "@/lib/db";
import { rankFeed } from "@/lib/ranking";
import type { Level, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : typeof v === "string" && v ? v.split(",") : []);

async function feed(q: { topics?: unknown; level?: unknown; seen?: unknown; less?: unknown; limit?: unknown }) {
  const papers = await getPublishedPapers();
  const ranked = rankFeed(
    papers,
    {
      topics: list(q.topics) as Topic[],
      level: q.level === "intermediate" ? "intermediate" : ("beginner" as Level),
      seen: list(q.seen),
      lessLike: list(q.less) as Topic[],
    },
    Math.min(Number(q.limit) || 20, 50),
  );
  return Response.json({ papers: ranked, total: papers.length });
}

// POST /api/feed  { topics, level, seen, less, limit }: the app uses this, because the list of
// already-seen papers gets too long for a query string.
export async function POST(req: Request) {
  return feed((await req.json().catch(() => ({}))) ?? {});
}

// GET /api/feed?topics=ai-ml,systems&level=beginner&limit=20: handy for testing.
export async function GET(req: Request) {
  return feed(Object.fromEntries(new URL(req.url).searchParams));
}
