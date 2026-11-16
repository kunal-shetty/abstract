"use client";
import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { Paper } from "@/lib/types";
import { topicMeta } from "@/lib/types";
import { abstractChunks, isAbstractOnly } from "@/lib/abstract";
import { track } from "@/lib/client-store";
import { SlideIcon, VisualView } from "./VisualView";
import { CoverArt } from "./CoverArt";
import { Prereqs } from "./Prereqs";
import { BookmarkIcon, FlagIcon, ShareIcon, BookIcon } from "./icons";

export interface PaperCardHandle {
  slide: (dir: 1 | -1) => void;
}

interface Props {
  paper: Paper;
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  onReport: () => void;
  onReadMore: () => void;
  onLongPress: () => void;
}

export const PaperCard = forwardRef<PaperCardHandle, Props>(function PaperCard(
  { paper, saved, onToggleSave, onShare, onReport, onReadMore, onLongPress },
  ref,
) {
  const c = paper.content;
  const t = topicMeta(paper.topic);
  const abstractOnly = isAbstractOnly(paper);
  const chunks = useMemo(() => (abstractOnly ? abstractChunks(paper.abstract ?? "") : []), [abstractOnly, paper.abstract]);
  const middle = abstractOnly ? chunks.length : c.slides.length;
  const PANELS = 1 + middle + 1; // hook + story + "go deeper"

  const scroller = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState(0);
  const [heart, setHeart] = useState(0);
  const storyTracked = useRef(false);

  const goTo = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(PANELS - 1, i)) * el.clientWidth, behavior: "smooth" });
  };
  useImperativeHandle(ref, () => ({ slide: (dir) => goTo(panel + dir) }), [panel, PANELS]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== panel) setPanel(i);
    if (i >= 1 && !storyTracked.current) {
      storyTracked.current = true;
      track("open_story", paper.id);
    }
  };

  // ---- gestures: tap → next slide, double-tap → save, long-press → menu ----
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> | null; long: boolean } | null>(null);
  const multiTouch = useRef(false);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    // A second finger means a pinch or a stray touch, never a tap or long-press.
    if (!e.isPrimary) {
      cancelPress();
      press.current = null;
      multiTouch.current = true;
      return;
    }
    multiTouch.current = false;
    if ((e.target as HTMLElement).closest("button,a")) return;
    const p = { x: e.clientX, y: e.clientY, timer: null as ReturnType<typeof setTimeout> | null, long: false };
    p.timer = setTimeout(() => {
      if (multiTouch.current || press.current !== p) return;
      p.long = true;
      navigator.vibrate?.(15);
      onLongPress();
    }, 550);
    press.current = p;
  };
  const cancelPress = () => {
    if (press.current?.timer) clearTimeout(press.current.timer);
  };
  // The browser took over the gesture (scrolling): forget the press entirely.
  const onPointerCancel = () => {
    cancelPress();
    press.current = null;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) {
      cancelPress();
      press.current = null;
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = press.current;
    cancelPress();
    press.current = null;
    if (!p || p.long || multiTouch.current || !e.isPrimary) return;
    const now = Date.now();
    if (now - lastTap.current < 280) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = 0;
      if (!saved) onToggleSave();
      setHeart((h) => h + 1);
      return;
    }
    lastTap.current = now;
    const x = e.clientX;
    tapTimer.current = setTimeout(() => {
      const w = scroller.current?.clientWidth ?? window.innerWidth;
      const rect = scroller.current?.getBoundingClientRect();
      const rel = rect ? x - rect.left : x;
      // Story-style: tap the left third to go back, anywhere else to go forward.
      goTo(rel < w / 3 && panel > 0 ? panel - 1 : panel + 1);
    }, 280);
  };

  const panelCls = "flex h-full w-full shrink-0 snap-start flex-col px-6 pb-28 pr-20 pt-[calc(6rem+env(safe-area-inset-top))]";
  const kicker = "ink flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em]";

  return (
    <div className="topic-glow relative h-full w-full select-none overflow-hidden" style={{ "--topic": t.color } as React.CSSProperties}>
      {/* progress segments */}
      <div className="absolute inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-20 flex justify-center gap-1 px-16">
        {Array.from({ length: PANELS }).map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition ${i <= panel ? "bg-fg/90" : "bg-fg/20"}`} />
        ))}
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
        className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain"
      >
        {/* 1. Hook card */}
        <section className={`${panelCls} relative justify-end overflow-hidden`}>
          <CoverArt
            topic={paper.topic}
            seed={paper.id}
            className="pointer-events-none absolute inset-x-0 top-0 h-[42%] w-full opacity-55 [mask-image:linear-gradient(to_bottom,black_20%,transparent_92%)]"
          />
          <div className="relative">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full px-2.5 py-1 font-semibold text-black" style={{ background: t.color }}>
                {t.label}
              </span>
              <span className="rounded-full bg-card2 px-2.5 py-1 capitalize">{c.difficulty}</span>
              <span className="text-muted">{c.readTimeMin} min</span>
              {c.askedInInterviews && <span className="rounded-full bg-okbg px-2.5 py-1 text-ok">Asked in interviews</span>}
            </div>
            <h2 className="text-[1.65rem] font-extrabold leading-[1.1] tracking-tight text-fg [@media(min-height:820px)]:text-[2rem] sm:text-5xl">{c.hook}</h2>
            {c.heroStat && (
              <div className="topic-border mt-4 flex items-center gap-4 rounded-3xl border bg-chip px-4 py-3 backdrop-blur">
                <div className="ink shrink-0 text-3xl font-extrabold tracking-tight">{c.heroStat.value}</div>
                <div className="text-sm leading-snug text-fg2">{c.heroStat.label}</div>
              </div>
            )}
            <p className="mt-4 text-[0.95rem] leading-snug text-fg">
              <span className="font-semibold text-fg">Why it matters: </span>
              {c.whyItMatters}
            </p>
            {c.prerequisites.length > 0 && (
              <div className="mt-3 [@media(max-height:820px)]:hidden">
                <Prereqs items={c.prerequisites.slice(0, 3)} compact />
              </div>
            )}
            <p className="mt-4 line-clamp-2 text-xs text-muted">
              {paper.title} · {paper.authors[0]}
              {paper.authors.length > 1 && " et al."} · {paper.year}
            </p>
            <p className="mt-3 text-xs font-medium text-faint">
              {abstractOnly ? "Tap or swipe ← for the abstract in pieces" : "Tap or swipe ← for the 60-second story"}
            </p>
          </div>
        </section>

        {/* 2a. Five story slides */}
        {!abstractOnly &&
          c.slides.map((s, i) => (
            <section key={i} className={`${panelCls} justify-center gap-6`}>
              <div>
                <div className={kicker}>
                  <SlideIcon title={s.title} />
                  {i + 1} / {c.slides.length} · {s.title}
                </div>
                <p className="mt-3 text-xl font-medium leading-snug text-fg sm:text-2xl">{s.text}</p>
              </div>
              <div className="max-h-[45vh] overflow-hidden">{Math.abs(panel - (i + 1)) <= 1 && <VisualView visual={s.visual} />}</div>
            </section>
          ))}

        {/* 2b. No generated story yet: the authors' abstract, a few sentences at a time */}
        {abstractOnly &&
          chunks.map((text, i) => (
            <section key={i} className={`${panelCls} justify-center gap-5`}>
              <div className={kicker}>
                <SlideIcon title="Abstract" />
                Abstract · {i + 1} / {chunks.length}
              </div>
              <p className="topic-border border-l-4 pl-4 text-xl font-medium leading-snug text-fg sm:text-2xl">{text}</p>
              <p className="text-xs text-faint">In the authors&apos; own words</p>
            </section>
          ))}

        {/* 3. Go deeper */}
        <section className={`${panelCls} items-start justify-center gap-5`}>
          <div className={kicker}>Go deeper</div>
          {abstractOnly ? (
            <>
              <h3 className="text-3xl font-bold text-fg">That&apos;s the abstract. The full story for this paper is on its way.</h3>
              <p className="text-fg2">Save it to get the 60-second story and explained summary when they land, or read the original now.</p>
              <button onClick={onReadMore} className="rounded-full bg-fg px-6 py-3 font-semibold text-bg">
                Paper details
              </button>
            </>
          ) : (
            <>
              <h3 className="text-3xl font-bold text-fg">Got the gist. Want the whole paper, explained?</h3>
              <p className="text-fg2">
                Section-by-section summary, the key equations in plain words, and a link from every paragraph back to the paper.
              </p>
              <button onClick={onReadMore} className="rounded-full bg-fg px-6 py-3 font-semibold text-bg">
                Read full summary · {c.readTimeMin} min
              </button>
            </>
          )}
          {paper.pdfUrl && (
            <a href={paper.pdfUrl} target="_blank" rel="noreferrer" onClick={() => track("open_pdf", paper.id)} className="text-sm text-muted underline underline-offset-4">
              or open the original PDF
            </a>
          )}
          {!abstractOnly && <p className="text-[11px] text-faint">AI-generated summary. Check the original.</p>}
        </section>
      </div>

      {/* action rail */}
      <div className="absolute bottom-28 right-3 z-20 flex flex-col items-center gap-5">
        <RailButton label={saved ? "Saved" : "Save"} onClick={onToggleSave} active={saved}>
          <BookmarkIcon filled={saved} />
        </RailButton>
        <RailButton label="Read" onClick={onReadMore}>
          <BookIcon />
        </RailButton>
        <RailButton label="Share" onClick={onShare}>
          <ShareIcon />
        </RailButton>
        <RailButton label="Report" onClick={onReport}>
          <FlagIcon />
        </RailButton>
      </div>

      {heart > 0 && saved && (
        <div key={heart} className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="animate-pop text-fg drop-shadow-2xl">
            <BookmarkIcon filled size={110} />
          </div>
        </div>
      )}
    </div>
  );
});

function RailButton({ children, label, onClick, active }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 text-[11px] text-fg" aria-label={label}>
      <span className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur ${active ? "bg-fg text-bg" : "bg-chip"}`}>
        {children}
      </span>
      {label}
    </button>
  );
}
