// Push web/content/papers/*.json into Supabase (papers, paper_content, assets).
// Usage: npm run sync      (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local)
// Safe to re-run: rows are upserted by paper id. Admin edits made in the database to status,
// reviewed and text are kept unless you pass --overwrite.
import { readdirSync, readFileSync, existsSync } from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in web/.env.local");
  process.exit(1);
}
const overwrite = process.argv.includes("--overwrite");
const sb = createClient(url, key, { auth: { persistSession: false } });
const dir = path.join(process.cwd(), "content", "papers");
const papers = readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")));

const { data: existing, error: exErr } = await sb.from("papers").select("id");
if (exErr) {
  console.error("Could not read the papers table. Has supabase/schema.sql been run?\n ", exErr.message);
  process.exit(1);
}
const have = new Set(existing.map((r) => r.id));
// --stories: (re)write only pipeline-generated full stories, replacing the abstract-only rows
// they upgrade, and leave every other row in the database untouched.
const storiesOnly = process.argv.includes("--stories");
const todo = storiesOnly ? papers.filter((p) => p.content.kind === "story") : overwrite ? papers : papers.filter((p) => !have.has(p.id));
console.log(`${papers.length} local papers, ${have.size} already in Supabase, ${todo.length} to write${storiesOnly ? " (stories only)" : overwrite ? " (overwrite)" : ""}`);

const paperRow = (p) => ({
  id: p.id,
  arxiv_id: p.arxivId ?? null,
  doi: p.doi ?? null,
  title: p.title,
  authors: p.authors,
  year: p.year,
  venue: p.venue ?? null,
  categories: p.categories,
  topic: p.topic,
  license: p.license,
  pdf_url: p.pdfUrl ?? null,
  page_url: p.pageUrl,
  code_url: p.codeUrl ?? null,
  bucket: p.bucket,
  trend_score: p.trendScore,
  status: p.status,
  reviewed: p.reviewed,
});
const contentRow = (p) => {
  const c = p.content;
  return {
    paper_id: p.id,
    hook: c.hook.slice(0, 70),
    why_it_matters: c.whyItMatters,
    hero_stat: c.heroStat ?? null,
    slides: c.slides,
    summary: c.summary,
    diagram: c.diagram,
    difficulty: c.difficulty,
    read_time_min: c.readTimeMin,
    prerequisites: c.prerequisites,
    tags: c.tags,
    extras: { kind: c.kind, abstract: p.abstract, askedInInterviews: c.askedInInterviews, usedIn: c.usedIn, buildThis: c.buildThis },
    version: c.version,
    model: c.model ?? null,
  };
};

let failed = 0;
for (let i = 0; i < todo.length; i += 50) {
  const batch = todo.slice(i, i + 50);
  const a = await sb.from("papers").upsert(batch.map(paperRow), { onConflict: "id" });
  const b = a.error ? a : await sb.from("paper_content").upsert(batch.map(contentRow), { onConflict: "paper_id" });
  if (a.error || b.error) {
    failed += batch.length;
    console.error(`  batch ${i / 50 + 1} failed:`, (a.error ?? b.error).message);
    continue;
  }
  const figures = batch.flatMap((p) => p.content.figures.map((f) => ({ paper_id: p.id, type: "figure", url: f.url, caption: f.caption, explanation: f.explanation, source_page: f.sourcePage ?? null })));
  if (figures.length) {
    await sb.from("assets").delete().in("paper_id", batch.map((p) => p.id)).eq("type", "figure");
    const f = await sb.from("assets").insert(figures);
    if (f.error) console.error("  figures failed:", f.error.message);
  }
  console.log(`  wrote ${Math.min(i + 50, todo.length)}/${todo.length}`);
}
console.log(failed ? `Done with ${failed} failures.` : "Done.");
process.exit(failed ? 1 : 0);
