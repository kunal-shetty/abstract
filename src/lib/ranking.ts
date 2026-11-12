import type { Bucket, Level, Paper, Topic } from "./types";

// v1 rules-based feed (PRD "Feed ranking"):
// mix buckets by ratio, filter by topics and level, never repeat a seen paper,
// boost by trend score, and down-rank topics the user said "show less" to.

export const BUCKET_MIX: Record<Bucket, number> = { classic: 0.6, trending: 0.3, fresh: 0.1 };

export interface FeedPrefs {
  topics: Topic[];
  level: Level;
  seen: string[];
  lessLike: Topic[];
}

function score(p: Paper, prefs: FeedPrefs): number {
  let s = p.trendScore;
  // Papers with a full story come before abstract-only cards.
  if (p.content.kind !== "abstract" && p.content.slides.length > 0) s += 2;
  if (prefs.topics.length && prefs.topics.includes(p.topic)) s += 1;
  if (prefs.level === "beginner" && p.content.difficulty === "beginner") s += 0.3;
  if (prefs.lessLike.includes(p.topic)) s -= 0.8;
  return s;
}

export function rankFeed(papers: Paper[], prefs: FeedPrefs, limit = 20): Paper[] {
  const seen = new Set(prefs.seen);
  let pool = papers.filter((p) => !seen.has(p.id));
  // Fall back to everything (seen papers last) so the feed never runs dry.
  if (pool.length === 0) pool = [...papers];

  const byBucket: Record<Bucket, Paper[]> = { classic: [], trending: [], fresh: [] };
  for (const p of pool) byBucket[p.bucket].push(p);
  for (const b of Object.keys(byBucket) as Bucket[]) byBucket[b].sort((a, z) => score(z, prefs) - score(a, prefs));

  // Weighted round-robin: at each slot pick the bucket furthest behind its target share.
  const out: Paper[] = [];
  const taken: Record<Bucket, number> = { classic: 0, trending: 0, fresh: 0 };
  while (out.length < limit) {
    const avail = (Object.keys(byBucket) as Bucket[]).filter((b) => byBucket[b].length);
    if (!avail.length) break;
    const n = out.length + 1;
    avail.sort((a, b) => taken[a] - BUCKET_MIX[a] * n - (taken[b] - BUCKET_MIX[b] * n));
    const b = avail[0];
    out.push(byBucket[b].shift()!);
    taken[b]++;
  }
  return out;
}
