// Content format shared by the web app and the Python pipeline (pipeline/ writes these JSON files).

export type Topic =
  | "ai-ml"
  | "systems"
  | "networking-web"
  | "security-crypto"
  | "se-pl"
  | "algorithms-theory"
  | "hci-graphics";

export type Bucket = "classic" | "trending" | "fresh";
export type Level = "beginner" | "intermediate";
export type Status = "draft" | "published" | "hidden";

/** Where a summary paragraph comes from in the original paper. */
export interface SourceRef {
  section?: string; // e.g. "§3.2 Attention"
  paraId?: string; // paragraph id from the parser, e.g. "p-3-2-4"
  quote?: string; // exact passage from the paper (pipeline output)
  page?: number;
}

export type Visual =
  | { kind: "mermaid"; code: string }
  | { kind: "bars"; unit?: string; note?: string; lowerIsBetter?: boolean; data: { label: string; value: number; highlight?: boolean }[] }
  | { kind: "stat"; value: string; label: string }
  | { kind: "steps"; items: string[] };

export interface Slide {
  title: "Problem" | "Key idea" | "How it works" | "Results" | "Impact today";
  text: string; // <= 40 words
  visual: Visual;
}

export interface SummaryParagraph {
  text: string;
  sources: SourceRef[];
}

export interface SummarySection {
  heading: string; // Background, Method, Key equations, Experiments, Limitations, Follow-up work
  paragraphs: SummaryParagraph[];
}

export interface Figure {
  url: string;
  caption: string;
  explanation: string;
  sourcePage?: number;
}

export interface Prerequisite {
  name: string;
  explainer: string; // ~30-second explainer
}

export interface Paper {
  id: string; // slug
  arxivId?: string;
  doi?: string;
  title: string;
  authors: string[];
  year: number;
  venue?: string;
  categories: string[];
  topic: Topic;
  license: string; // e.g. "arXiv non-exclusive", "CC BY 4.0", "unknown"
  pdfUrl?: string;
  pageUrl: string;
  codeUrl?: string;
  bucket: Bucket;
  trendScore: number;
  status: Status;
  reviewed: boolean; // human read-through done
  abstract?: string; // the authors' own abstract (arXiv metadata, CC0)
  content: {
    // "abstract": hook written, but story and summary not generated yet. The card shows the
    // authors' abstract instead; slides, summary and diagram are empty until the pipeline runs.
    kind?: "story" | "abstract";
    hook: string; // <= 70 chars
    whyItMatters: string; // <= 20 words
    heroStat?: { value: string; label: string };
    slides: Slide[]; // exactly 5
    summary: SummarySection[];
    diagram: string; // mermaid
    figures: Figure[];
    difficulty: Level;
    readTimeMin: number;
    prerequisites: Prerequisite[];
    tags: string[];
    askedInInterviews?: boolean;
    usedIn?: string[];
    buildThis?: { idea: string; repo?: string };
    version: number;
    model?: string; // which model/prompt produced it
  };
}

export interface Report {
  id: string;
  paperId: string;
  field: string;
  note: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
}

export const TOPICS: { id: Topic; label: string; color: string }[] = [
  { id: "ai-ml", label: "AI & ML", color: "#8b5cf6" },
  { id: "systems", label: "Systems & Distributed", color: "#0ea5e9" },
  { id: "networking-web", label: "Networking & Web", color: "#10b981" },
  { id: "security-crypto", label: "Security & Crypto", color: "#f59e0b" },
  { id: "se-pl", label: "Software Eng & PL", color: "#ef4444" },
  { id: "algorithms-theory", label: "Algorithms & Theory", color: "#ec4899" },
  { id: "hci-graphics", label: "HCI & Graphics", color: "#14b8a6" },
];

export const topicMeta = (t: Topic) => TOPICS.find((x) => x.id === t) ?? TOPICS[0];
