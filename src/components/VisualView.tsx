"use client";
import type { Visual } from "@/lib/types";
import { Mermaid } from "./Mermaid";

/** Slide visuals. An ancestor must set the --topic CSS variable. */
export function VisualView({ visual }: { visual: Visual }) {
  switch (visual.kind) {
    case "mermaid":
      return <Mermaid code={visual.code} className="max-h-[38vh]" />;

    case "stat":
      return (
        <div className="fade-up relative overflow-hidden rounded-3xl border bg-card px-6 py-9 text-center topic-border">
          <div
            aria-hidden
            className="absolute inset-0 opacity-25"
            style={{ background: "radial-gradient(60% 80% at 50% 0%, var(--topic), transparent 70%)" }}
          />
          <div className="ink relative text-[2.6rem] font-extrabold leading-none tracking-tight sm:text-6xl">{visual.value}</div>
          <div className="relative mt-3 text-sm text-fg2">{visual.label}</div>
        </div>
      );

    case "steps":
      // A connected flow: each step is a node on a line, the last one is the destination.
      return (
        <ol className="relative ml-1">
          <span aria-hidden className="absolute bottom-5 left-[13px] top-5 w-0.5 rounded" style={{ background: "color-mix(in oklab, var(--topic) 45%, transparent)" }} />
          {visual.items.map((s, i) => {
            const last = i === visual.items.length - 1;
            return (
              <li key={i} className="fade-up relative flex items-center gap-3 py-1.5" style={{ animationDelay: `${i * 90}ms` }}>
                <span
                  className="z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-4 ring-bg"
                  style={last ? { background: "var(--topic)", color: "#000" } : { background: "var(--bg)", border: "2px solid var(--topic)" }}
                >
                  {last ? "★" : i + 1}
                </span>
                <span className={`flex-1 rounded-2xl px-4 py-2.5 text-sm ${last ? "bg-card2 font-semibold text-fg" : "bg-card text-fg"}`}>{s}</span>
              </li>
            );
          })}
        </ol>
      );

    case "bars": {
      const max = Math.max(...visual.data.map((d) => d.value));
      // Start bars from a baseline below the smallest value so differences are visible,
      // but print every exact value and say where the axis starts.
      const min = Math.min(...visual.data.map((d) => d.value));
      const base = Math.max(0, min - (max - min) * 1.5);
      return (
        <figure className="rounded-3xl bg-card p-4">
          {visual.unit && <figcaption className="mb-3 text-[11px] font-medium uppercase tracking-wide text-muted">{visual.unit}</figcaption>}
          <div className="space-y-3">
            {visual.data.map((d, i) => {
              const pct = max === base ? 100 : 12 + ((d.value - base) / (max - base)) * 88;
              return (
                <div key={d.label}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className={d.highlight ? "font-semibold text-fg" : "text-fg2"}>{d.label}</span>
                    <span className={`font-mono tabular-nums ${d.highlight ? "ink text-base font-bold" : "text-fg2"}`}>{d.value}</span>
                  </div>
                  <div className="h-3.5 overflow-hidden rounded-full bg-card2">
                    <div
                      className="bar-grow h-full rounded-full"
                      style={{ width: `${pct}%`, background: d.highlight ? "var(--topic)" : "var(--faint)", animationDelay: `${i * 120}ms` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {base > 0 && <p className="mt-3 text-[11px] text-faint">Axis starts at {+base.toFixed(2)} to show the gap.</p>}
        </figure>
      );
    }
  }
}

const ICONS: Record<string, string> = {
  Problem: "M12 9v4M12 17h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  "Key idea": "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z",
  "How it works": "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.8H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  Results: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  "Impact today": "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z",
  Abstract: "M4 6h16M4 12h16M4 18h10",
};

export function SlideIcon({ title, size = 16 }: { title: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[title] ?? ICONS.Abstract} />
    </svg>
  );
}
