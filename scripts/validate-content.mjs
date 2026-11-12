// Checks every paper JSON against the PRD acceptance criteria.
// Usage: node scripts/validate-content.mjs [dir]   (exit code 1 on errors)
import { readdirSync, readFileSync } from "fs";
import path from "path";

const dir = process.argv[2] ?? path.join(process.cwd(), "content", "papers");
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const TOPICS = ["ai-ml", "systems", "networking-web", "security-crypto", "se-pl", "algorithms-theory", "hci-graphics"];
const SLIDES = ["Problem", "Key idea", "How it works", "Results", "Impact today"];
let errors = 0;
let abstractCards = 0;

for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const issues = [];
  const warn = [];
  let p;
  try {
    p = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
  } catch (e) {
    console.log(`✗ ${f}: invalid JSON (${e.message})`);
    errors++;
    continue;
  }
  const c = p.content ?? {};
  if (!TOPICS.includes(p.topic)) issues.push(`topic "${p.topic}" is not a CS topic`);
  if (!c.hook || c.hook.length > 70) issues.push(`hook ${c.hook?.length ?? 0} chars (max 70)`);
  if (!c.whyItMatters || words(c.whyItMatters) > 20) issues.push(`whyItMatters ${words(c.whyItMatters ?? "")} words (max 20)`);
  if (c.kind === "abstract") {
    // Abstract card: hook + the authors' abstract; no generated story to check yet.
    if (!p.abstract || words(p.abstract) < 40) issues.push("abstract card without an abstract");
    errors += issues.length;
    abstractCards++;
    if (issues.length) console.log(`✗ ${f}: ${issues.join("; ")}`);
    continue;
  }
  if (!Array.isArray(c.slides) || c.slides.length !== 5) issues.push(`needs exactly 5 slides`);
  (c.slides ?? []).forEach((s, i) => {
    if (s.title !== SLIDES[i]) issues.push(`slide ${i + 1} title "${s.title}" should be "${SLIDES[i]}"`);
    if (words(s.text) > 40) issues.push(`slide ${i + 1} has ${words(s.text)} words (max 40)`);
    if (!s.visual) issues.push(`slide ${i + 1} has no visual`);
  });
  const paras = (c.summary ?? []).flatMap((s) => s.paragraphs);
  const total = paras.reduce((n, p) => n + words(p.text), 0);
  if (total < 800 || total > 1500) warn.push(`summary ${total} words (target 800–1500)`);
  const unsourced = paras.filter((p) => !p.sources?.length).length;
  if (unsourced > 1) warn.push(`${unsourced} summary paragraphs without a source`);
  if (!c.diagram) issues.push("missing diagram");
  if ((c.figures ?? []).length > 3) issues.push("more than 3 figures");

  errors += issues.length;
  const mark = issues.length ? "✗" : warn.length ? "!" : "✓";
  console.log(`${mark} ${f}  (${total} words)${[...issues, ...warn].map((x) => "\n    - " + x).join("")}`);
}
if (abstractCards) console.log(`+ ${abstractCards} abstract cards (hook + authors' abstract) OK`);
process.exit(errors ? 1 : 0);
