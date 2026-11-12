"use client";
import { useEffect, useRef, useState } from "react";
import type { Paper, SourceRef } from "@/lib/types";
import { topicMeta } from "@/lib/types";
import { isAbstractOnly } from "@/lib/abstract";
import { markUnderstood, track } from "@/lib/client-store";
import { Mermaid } from "./Mermaid";
import { Prereqs } from "./Prereqs";
import { CoverArt } from "./CoverArt";
import { SlideIcon, VisualView } from "./VisualView";

function pdfLink(p: Paper, s: SourceRef) {
  if (!p.pdfUrl) return p.pageUrl;
  return s.page ? `${p.pdfUrl}#page=${s.page}` : p.pdfUrl;
}

function SourceChip({ paper, source }: { paper: Paper; source: SourceRef }) {
  const [open, setOpen] = useState(false);
  const label = source.section ?? (source.page ? `p. ${source.page}` : "Source");
  return (
    <span className="inline-block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="mr-1.5 mt-1 rounded-md bg-card px-2 py-0.5 text-[11px] text-muted hover:bg-card2 hover:text-fg"
        aria-expanded={open}
      >
        ↗ {label}
      </button>
      {open && (
        <span className="mt-1 block rounded-lg border-l-2 border-warn/40 bg-warnbg p-3 text-xs text-fg2">
          {source.quote ? <q className="italic">{source.quote}</q> : <>This paragraph is based on {label} of the paper.</>}{" "}
          <a
            href={pdfLink(paper, source)}
            target="_blank"
            rel="noreferrer"
            onClick={() => track("open_pdf", paper.id)}
            className="ml-1 whitespace-nowrap font-medium text-warn underline underline-offset-2"
          >
            Check in the paper
          </a>
        </span>
      )}
    </span>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card px-3 py-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-faint">{label}</div>
      <div className="mt-1 truncate text-lg font-bold capitalize text-fg">{value}</div>
    </div>
  );
}

export function SummaryView({ paper, onReport }: { paper: Paper; onReport?: () => void }) {
  const c = paper.content;
  const t = topicMeta(paper.topic);
  const abstractOnly = isAbstractOnly(paper);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    track("open_story", paper.id, { via: "summary" });
    const el = end.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        markUnderstood(paper.id);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [paper.id]);

  return (
    <article className="mx-auto max-w-2xl px-5 pb-24 text-fg2" style={{ "--topic": t.color } as React.CSSProperties}>
      {/* Hero */}
      <header className="relative -mx-5 overflow-hidden px-5 pb-6 pt-8">
        <CoverArt
          topic={paper.topic}
          seed={paper.id}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25 [mask-image:linear-gradient(to_left,black,transparent_75%)]"
        />
        <div className="relative">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full px-2.5 py-1 font-semibold text-black" style={{ background: t.color }}>
              {t.label}
            </span>
            {c.askedInInterviews && <span className="rounded-full bg-okbg px-2.5 py-1 text-ok">Asked in interviews</span>}
            {c.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded-full bg-card px-2.5 py-1 text-muted">
                #{tag}
              </span>
            ))}
          </div>
          <p className="ink text-lg font-bold leading-snug">{c.hook}</p>
          <h1 className="mt-2 text-2xl font-bold leading-tight text-fg sm:text-3xl">{paper.title}</h1>
          <p className="mt-2 text-sm text-muted">
            {paper.authors.slice(0, 4).join(", ")}
            {paper.authors.length > 4 && " et al."} · {paper.venue ?? paper.year}
          </p>
        </div>
      </header>

      {/* At a glance */}
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Published" value={String(paper.year)} />
        <Tile label="Level" value={c.difficulty} />
        <Tile label="Read time" value={`${c.readTimeMin} min`} />
      </div>
      {c.heroStat && (
        <div className="topic-border mt-2 flex items-center gap-4 rounded-2xl border bg-card px-4 py-3">
          <div className="ink shrink-0 text-2xl font-extrabold">{c.heroStat.value}</div>
          <div className="text-sm">{c.heroStat.label}</div>
        </div>
      )}
      <p className="mt-4 text-fg">
        <span className="font-semibold">Why it matters: </span>
        {c.whyItMatters}
      </p>

      {abstractOnly ? (
        <>
          <div className="mt-5 rounded-xl bg-card px-4 py-3 text-xs text-muted">
            The 60-second story and explained summary for this paper haven&apos;t been generated yet. Below is the authors&apos; own abstract.
          </div>
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold text-fg">Abstract</h2>
            <p className="topic-border border-l-4 pl-4 leading-relaxed">{paper.abstract}</p>
          </section>
        </>
      ) : (
        <>
          <div className="mt-5 rounded-xl border border-warn/40 bg-warnbg px-4 py-3 text-xs text-warn">
            AI-generated summary{paper.reviewed ? ", reviewed by our team" : ""}. Check the original before you rely on it. Tap any{" "}
            <span className="rounded bg-card2 px-1">↗ source</span> to see where a paragraph comes from.
          </div>

          {/* The story, as cards */}
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold text-fg">The story in 5 cards</h2>
            <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-5 pb-2">
              {c.slides.map((s, i) => (
                <section key={i} className="flex w-[82%] shrink-0 snap-center flex-col rounded-3xl bg-card p-5 ring-1 ring-line sm:w-[62%]">
                  <div className="ink flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]">
                    <SlideIcon title={s.title} />
                    {i + 1} · {s.title}
                  </div>
                  <p className="mb-4 mt-2 text-fg">{s.text}</p>
                  <VisualView visual={s.visual} />
                </section>
              ))}
            </div>
          </section>

          {c.prerequisites.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-faint">Needs</h2>
              <Prereqs items={c.prerequisites} />
            </div>
          )}

          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold text-fg">How it works</h2>
            <div className="rounded-2xl border border-line bg-card p-4">
              <Mermaid code={c.diagram} />
            </div>
            <p className="mt-2 text-xs text-faint">Diagram generated from the method section.</p>
          </section>

          {c.figures.length > 0 && (
            <section className="mt-8 space-y-6">
              <h2 className="text-lg font-semibold text-fg">Figures from the paper</h2>
              {c.figures.map((f) => (
                <figure key={f.url}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={f.caption} className="w-full rounded-xl bg-white" loading="lazy" />
                  <figcaption className="mt-2 text-sm">
                    <span>{f.explanation}</span>
                    <span className="block text-xs text-faint">{f.caption}</span>
                  </figcaption>
                </figure>
              ))}
            </section>
          )}

          {c.summary.map((s, n) => (
            <section key={s.heading} className="mt-9">
              <h2 className="mb-3 flex items-center gap-3 text-lg font-semibold text-fg">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-black" style={{ background: t.color }}>
                  {n + 1}
                </span>
                {s.heading}
              </h2>
              <div className="topic-border space-y-4 border-l-2 pl-4">
                {s.paragraphs.map((para, i) => (
                  <div key={i}>
                    <p className="leading-relaxed">{para.text}</p>
                    <div>
                      {para.sources.length ? (
                        para.sources.map((src, j) => <SourceChip key={j} paper={paper} source={src} />)
                      ) : (
                        <span className="mt-1 inline-block text-[11px] text-faint">Context beyond this paper</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      {(c.usedIn?.length || c.buildThis) && (
        <section className="mt-10 grid gap-3 sm:grid-cols-2">
          {c.usedIn?.length ? (
            <div className="rounded-2xl bg-card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-faint">Used in</h3>
              <div className="mt-2 flex flex-wrap gap-1.5 text-sm">
                {c.usedIn.map((u) => (
                  <span key={u} className="rounded-full bg-card2 px-3 py-1 text-fg">
                    {u}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {c.buildThis && (
            <div className="topic-border rounded-2xl border bg-card p-4">
              <h3 className="ink text-xs font-semibold uppercase tracking-wider">Build this</h3>
              <p className="mt-2 text-sm text-fg">{c.buildThis.idea}</p>
              {c.buildThis.repo && (
                <a href={c.buildThis.repo} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-link underline">
                  Starter repo
                </a>
              )}
            </div>
          )}
        </section>
      )}

      <section ref={end} className="mt-10 rounded-2xl border border-line p-5">
        <h2 className="font-semibold text-fg">Read the original</h2>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {paper.pdfUrl && (
            <a href={paper.pdfUrl} target="_blank" rel="noreferrer" onClick={() => track("open_pdf", paper.id)} className="rounded-full bg-fg px-4 py-2 font-medium text-bg">
              Open PDF
            </a>
          )}
          <a href={paper.pageUrl} target="_blank" rel="noreferrer" className="rounded-full bg-card2 px-4 py-2 text-fg">
            {paper.arxivId ? "arXiv page" : "Paper page"}
          </a>
          {paper.codeUrl && (
            <a href={paper.codeUrl} target="_blank" rel="noreferrer" className="rounded-full bg-card2 px-4 py-2 text-fg">
              Code
            </a>
          )}
          {onReport && (
            <button onClick={onReport} className="rounded-full bg-card2 px-4 py-2">
              Report an issue
            </button>
          )}
        </div>
        <p className="mt-4 text-xs text-faint">
          {paper.arxivId && "Thank you to arXiv for use of its open access interoperability. "}
          {abstractOnly ? "Abstract from arXiv metadata; " : "Summary written from the paper; "}all credit to the authors. License: {paper.license}.
        </p>
      </section>
    </article>
  );
}
