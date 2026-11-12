import type { Paper } from "./types";

/** True when the paper has a hook but no generated story/summary yet. */
export const isAbstractOnly = (p: Paper) => p.content.kind === "abstract" || p.content.slides.length === 0;

/** Split an abstract into a few card-sized pieces on sentence boundaries. Nothing is reworded. */
export function abstractChunks(text: string, maxWords = 44, maxChunks = 5): string[] {
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z(])/).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    const next = cur ? `${cur} ${s}` : s;
    if (cur && next.split(/\s+/).length > maxWords) {
      out.push(cur);
      cur = s;
    } else cur = next;
  }
  if (cur) out.push(cur);
  if (out.length > maxChunks) {
    // Keep the card count small: fold the tail into the last card's lead sentence.
    const kept = out.slice(0, maxChunks);
    kept[maxChunks - 1] = kept[maxChunks - 1].replace(/\s*$/, " …");
    return kept;
  }
  return out;
}
