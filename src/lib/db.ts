import "server-only";
import { promises as fs } from "fs";
import path from "path";
import type { Paper, Report } from "./types";
import { supabaseAdmin } from "./supabase-admin";

// Data access for the server. Two backends with the same behaviour:
//  - Supabase (when NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set): tables from supabase/schema.sql
//  - JSON files in web/content (local development without a database)
// Papers reach Supabase through `npm run sync` (scripts/sync-supabase.mjs).

const ROOT = path.join(process.cwd(), "content");
const PAPERS_DIR = path.join(ROOT, "papers");
const STATE_DIR = path.join(ROOT, ".state");
const OVERRIDES = path.join(STATE_DIR, "overrides.json");
const REPORTS = path.join(STATE_DIR, "reports.json");
const EVENTS = path.join(STATE_DIR, "events.jsonl");

export const AUTO_HIDE_REPORTS = 3;
export const usingSupabase = () => supabaseAdmin() !== null;

export type PaperPatch = Partial<Omit<Paper, "content">> & { content?: Partial<Paper["content"]> };
type Overrides = Record<string, PaperPatch>;

// ---- small in-memory cache so every feed request doesn't re-read 200+ papers ----
let cache: { at: number; papers: Paper[] } | null = null;
const TTL_MS = process.env.NODE_ENV === "production" ? 60_000 : 3_000;
const invalidate = () => {
  cache = null;
};

/** All papers including hidden/draft ones (admin view). */
export async function getAllPapers(): Promise<Paper[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.papers;
  const papers = usingSupabase() ? await sbAllPapers() : await fileAllPapers();
  cache = { at: Date.now(), papers };
  return papers;
}

export async function getPublishedPapers(): Promise<Paper[]> {
  return (await getAllPapers()).filter((p) => p.status === "published");
}

export async function getPaper(id: string): Promise<Paper | undefined> {
  return (await getAllPapers()).find((p) => p.id === id);
}

export async function updatePaper(id: string, patch: PaperPatch) {
  await (usingSupabase() ? sbUpdatePaper(id, patch) : fileUpdatePaper(id, patch));
  invalidate();
}

export async function getReports(): Promise<Report[]> {
  return usingSupabase() ? sbReports() : readJson<Report[]>(REPORTS, []);
}

export async function addReport(r: Omit<Report, "id" | "status" | "createdAt">) {
  if (usingSupabase()) {
    // The reports_auto_hide trigger hides the paper at 3 open reports.
    const { error } = await supabaseAdmin()!.from("reports").insert({ paper_id: r.paperId, field: r.field, note: r.note });
    if (error) throw new Error(error.message);
  } else {
    const reports = await readJson<Report[]>(REPORTS, []);
    reports.push({ ...r, id: crypto.randomUUID(), status: "open", createdAt: new Date().toISOString() });
    await writeJson(REPORTS, reports);
    const open = reports.filter((x) => x.paperId === r.paperId && x.status === "open").length;
    if (open >= AUTO_HIDE_REPORTS) await fileUpdatePaper(r.paperId, { status: "hidden" });
  }
  invalidate();
}

export async function setReportStatus(id: string, status: Report["status"]) {
  if (usingSupabase()) {
    const { error } = await supabaseAdmin()!.from("reports").update({ status }).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const reports = await readJson<Report[]>(REPORTS, []);
  const r = reports.find((x) => x.id === id);
  if (r) r.status = status;
  await writeJson(REPORTS, reports);
}

type Event = { event: string; paperId: string; dwellMs?: number; ts?: number };

export async function logEvents(events: Event[]) {
  if (usingSupabase()) {
    // Anonymous analytics rows; a signed-in user's own progress is written from the browser.
    const rows = events.map((e) => ({ paper_id: e.paperId, event: e.event, dwell_ms: e.dwellMs ? Math.round(e.dwellMs) : null }));
    const { error } = await supabaseAdmin()!.from("interactions").insert(rows);
    if (error) console.warn("event log failed:", error.message);
    return;
  }
  await fs.mkdir(STATE_DIR, { recursive: true });
  await fs.appendFile(EVENTS, events.map((e) => JSON.stringify(e)).join("\n") + "\n");
}

// ================= file backend =================

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, data: unknown) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}

function applyOverride(p: Paper, o?: PaperPatch): Paper {
  if (!o) return p;
  const { content, ...rest } = o;
  return { ...p, ...rest, content: { ...p.content, ...(content ?? {}) } };
}

async function fileAllPapers(): Promise<Paper[]> {
  let files: string[] = [];
  try {
    files = (await fs.readdir(PAPERS_DIR)).filter((f) => f.endsWith(".json"));
  } catch {}
  const overrides = await readJson<Overrides>(OVERRIDES, {});
  const papers = await Promise.all(
    files.map(async (f) => {
      const p = await readJson<Paper | null>(path.join(PAPERS_DIR, f), null);
      return p ? applyOverride(p, overrides[p.id]) : null;
    }),
  );
  return papers.filter((p): p is Paper => !!p);
}

async function fileUpdatePaper(id: string, patch: PaperPatch) {
  const overrides = await readJson<Overrides>(OVERRIDES, {});
  const prev = overrides[id] ?? {};
  overrides[id] = { ...prev, ...patch, content: { ...(prev.content ?? {}), ...(patch.content ?? {}) } };
  await writeJson(OVERRIDES, overrides);
}

// ================= Supabase backend =================
// Row <-> Paper mapping is shared with scripts/sync-supabase.mjs (keep the two in step).

/* eslint-disable @typescript-eslint/no-explicit-any */
function rowToPaper(r: any): Paper | null {
  const c = Array.isArray(r.paper_content) ? r.paper_content[0] : r.paper_content;
  if (!c) return null;
  const x = c.extras ?? {};
  return {
    id: r.id,
    arxivId: r.arxiv_id ?? undefined,
    doi: r.doi ?? undefined,
    title: r.title,
    authors: r.authors,
    year: r.year,
    venue: r.venue ?? undefined,
    categories: r.categories,
    topic: r.topic,
    license: r.license,
    pdfUrl: r.pdf_url ?? undefined,
    pageUrl: r.page_url,
    codeUrl: r.code_url ?? undefined,
    bucket: r.bucket,
    trendScore: r.trend_score,
    status: r.status,
    reviewed: r.reviewed,
    abstract: x.abstract,
    content: {
      kind: x.kind,
      hook: c.hook,
      whyItMatters: c.why_it_matters,
      heroStat: c.hero_stat ?? undefined,
      slides: c.slides ?? [],
      summary: c.summary ?? [],
      diagram: c.diagram ?? "",
      figures: (r.assets ?? [])
        .filter((a: any) => a.type === "figure")
        .map((a: any) => ({ url: a.url, caption: a.caption ?? "", explanation: a.explanation ?? "", sourcePage: a.source_page ?? undefined })),
      difficulty: c.difficulty,
      readTimeMin: c.read_time_min,
      prerequisites: c.prerequisites ?? [],
      tags: c.tags ?? [],
      askedInInterviews: x.askedInInterviews,
      usedIn: x.usedIn,
      buildThis: x.buildThis,
      version: c.version,
      model: c.model ?? undefined,
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function sbAllPapers(): Promise<Paper[]> {
  const sb = supabaseAdmin()!;
  const out: Paper[] = [];
  // PostgREST caps a response at 1000 rows; page through to be safe as the catalog grows.
  for (let from = 0; ; from += 500) {
    const { data, error } = await sb
      .from("papers")
      .select("*, paper_content(*), assets(*)")
      .order("id")
      .range(from, from + 499);
    if (error) throw new Error(`Supabase papers query failed: ${error.message}`);
    out.push(...(data ?? []).map(rowToPaper).filter((p): p is Paper => !!p));
    if (!data || data.length < 500) break;
  }
  return out;
}

async function sbUpdatePaper(id: string, patch: PaperPatch) {
  const sb = supabaseAdmin()!;
  const row: Record<string, unknown> = {};
  if (patch.status) row.status = patch.status;
  if (typeof patch.reviewed === "boolean") row.reviewed = patch.reviewed;
  if (Object.keys(row).length) {
    const { error } = await sb.from("papers").update(row).eq("id", id);
    if (error) throw new Error(error.message);
  }
  const c = patch.content;
  if (c) {
    const content: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (c.hook !== undefined) content.hook = c.hook;
    if (c.whyItMatters !== undefined) content.why_it_matters = c.whyItMatters;
    if (c.slides !== undefined) content.slides = c.slides;
    if (c.summary !== undefined) content.summary = c.summary;
    if (c.diagram !== undefined) content.diagram = c.diagram;
    const { error } = await sb.from("paper_content").update(content).eq("paper_id", id);
    if (error) throw new Error(error.message);
  }
}

async function sbReports(): Promise<Report[]> {
  const { data, error } = await supabaseAdmin()!.from("reports").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({ id: r.id, paperId: r.paper_id, field: r.field, note: r.note ?? "", status: r.status, createdAt: r.created_at }));
}
