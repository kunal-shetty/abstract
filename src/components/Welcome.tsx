"use client";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { BookmarkIcon, FlameIcon } from "./icons";

function Logo({ size = 88, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <rect width="512" height="512" rx="112" fill="#09090f" />
      <rect x="136" y="96" width="240" height="320" rx="28" fill="none" stroke="#8b5cf6" strokeWidth="28" pathLength={1} className={animate ? "splash-page" : undefined} />
      {["M186 176h140", "M186 236h140", "M186 296h90"].map((d, i) => (
        <path key={d} d={d} pathLength={1} stroke="#f4f4f5" strokeWidth="26" strokeLinecap="round" className={animate ? "splash-line" : undefined} style={animate ? { animationDelay: `${0.35 + i * 0.14}s` } : undefined} />
      ))}
    </svg>
  );
}

// Shown once per full page load (not again when navigating back to the feed inside the app).
let splashShown = false;

/** Launch screen: logo and tagline for about a second and a half, then it fades into the app. */
export function Splash() {
  const [visible, setVisible] = useState(!splashShown);
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => {
      splashShown = true;
      setVisible(false);
    }, 1900);
    return () => clearTimeout(t);
  }, [visible]);
  if (!visible) return null;
  return (
    <div className="splash fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-bg text-fg" role="status" aria-label="PaperScroll is loading">
      <div className="splash-logo">
        <Logo animate />
      </div>
      <div className="splash-text text-center">
        <div className="text-3xl font-extrabold tracking-tight">PaperScroll</div>
        <div className="mt-1 text-sm text-muted">Scroll real research.</div>
      </div>
    </div>
  );
}

// ---------- intro: what the app is, before picking topics ----------

const VIOLET = "#8b5cf6";

function ArtFeed() {
  // A stack of paper cards, the top one sliding up like a swipe.
  return (
    <div className="relative h-56 w-44">
      {[2, 1, 0].map((i) => (
        <div
          key={i}
          className={`absolute inset-x-0 rounded-3xl border border-line bg-sheet p-4 shadow-lg ${i === 0 ? "intro-swipe" : ""}`}
          style={{ top: i * 14, bottom: -i * 14, transform: `scale(${1 - i * 0.06})`, opacity: 1 - i * 0.25, zIndex: 3 - i }}
        >
          <span className="rounded-full px-2 py-0.5 text-[9px] font-bold text-black" style={{ background: [VIOLET, "#0ea5e9", "#f59e0b"][i] }}>
            {["AI & ML", "Systems", "Security"][i]}
          </span>
          <div className="mt-3 space-y-1.5">
            <div className="h-3 w-full rounded bg-fg/80" />
            <div className="h-3 w-4/5 rounded bg-fg/80" />
            <div className="h-3 w-3/5 rounded bg-fg/80" />
          </div>
          <div className="mt-4 h-12 rounded-2xl" style={{ background: `color-mix(in oklab, ${[VIOLET, "#0ea5e9", "#f59e0b"][i]} 25%, transparent)` }} />
          <div className="mt-3 space-y-1">
            <div className="h-1.5 w-full rounded bg-card2" />
            <div className="h-1.5 w-2/3 rounded bg-card2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ArtLadder() {
  const steps = [
    ["Hook", "10 sec"],
    ["Story slides", "60 sec"],
    ["Full summary", "5 min"],
    ["Original paper", "the source"],
  ];
  return (
    <div className="w-72 space-y-2">
      {steps.map(([name, time], i) => (
        <div key={name} className="fade-up flex items-center gap-3" style={{ animationDelay: `${i * 140}ms`, paddingLeft: i * 10 }}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-black" style={{ background: VIOLET, opacity: 1 - i * 0.17 }}>
            {i + 1}
          </span>
          <div className="flex flex-1 items-center justify-between gap-3 whitespace-nowrap rounded-2xl bg-card px-4 py-2.5 text-sm">
            <span className="font-semibold text-fg">{name}</span>
            <span className="text-xs text-muted">{time}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ArtSource() {
  return (
    <div className="w-64 rounded-3xl border border-line bg-sheet p-5 shadow-lg">
      <div className="space-y-1.5">
        <div className="h-2 w-full rounded bg-fg/70" />
        <div className="h-2 w-full rounded bg-fg/70" />
        <div className="h-2 w-3/4 rounded bg-fg/70" />
      </div>
      <span className="mt-3 inline-block rounded-md bg-card2 px-2 py-0.5 text-[11px] text-muted">↗ §3.2 Attention</span>
      <div className="fade-up mt-2 rounded-lg border-l-2 border-warn/40 bg-warnbg p-3 text-[11px] italic text-fg2" style={{ animationDelay: "350ms" }}>
        “…the exact passage from the paper this is based on…”
        <span className="mt-1 block font-medium not-italic text-warn underline">Check in the paper</span>
      </div>
    </div>
  );
}

function ArtHabit() {
  return (
    <div className="w-64">
      <div className="flex items-center justify-center gap-2 text-5xl font-extrabold text-fg">
        <span style={{ color: "#f59e0b" }}>
          <FlameIcon size={48} />
        </span>
        7
      </div>
      <div className="mt-1 text-center text-sm text-muted">day streak</div>
      <div className="mt-5 flex justify-center gap-2">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <div key={i} className="fade-up flex flex-col items-center gap-1" style={{ animationDelay: `${i * 70}ms` }}>
            <span className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-black" style={{ background: "#f59e0b" }}>
              ✓
            </span>
            <span className="text-[10px] text-faint">{d}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-card px-4 py-2.5 text-sm text-fg2">
        <BookmarkIcon size={16} filled /> Saved papers sync to your account
      </div>
    </div>
  );
}

const PAGES = [
  {
    art: <ArtFeed />,
    title: "Research papers, as easy as reels",
    body: "PaperScroll is a feed of real computer science papers: the ones behind ChatGPT, Kubernetes and Google. Swipe up for the next paper, sideways for its story.",
  },
  {
    art: <ArtLadder />,
    title: "Go as deep as you like",
    body: "Every paper starts with a 10-second hook. Keep going for a 60-second story, a full plain-language summary, or the original PDF.",
  },
  {
    art: <ArtSource />,
    title: "Every claim links back to the paper",
    body: "Summaries are AI-generated and say so. Each paragraph shows where it comes from, so you can check it yourself. Spot a mistake? Report it in one tap.",
  },
  {
    art: <ArtHabit />,
    title: "Five minutes a day adds up",
    body: "Finish a paper to grow your streak, double-tap to save it for later, and sign in with Google to keep your progress on every device. It's free.",
  },
];

/** Swipeable intro shown to new users. `onDone` moves on to picking topics. */
export function Intro({ onDone }: { onDone: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;

  const go = (i: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: Math.max(0, Math.min(PAGES.length - 1, i)) * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") {
        if (page === PAGES.length - 1) onDone();
        else go(page + 1);
      } else if (e.key === "ArrowLeft") go(page - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, onDone]);

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bg text-fg">
      <div className="mx-auto flex w-full max-w-md items-center justify-between px-6 pt-5">
        <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <Logo size={28} /> PaperScroll
        </span>
        <span className="flex items-center gap-2">
          <ThemeToggle />
          {!last && (
            <button onClick={onDone} className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-fg">
              Skip
            </button>
          )}
        </span>
      </div>

      <div
        ref={scroller}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
      >
        {PAGES.map((p, i) => (
          <section key={p.title} className="flex w-full shrink-0 snap-start flex-col items-center justify-center px-8 text-center" aria-hidden={i !== page}>
            {/* Remount the art when its page becomes active so the entrance animation replays. */}
            <div className="flex h-64 items-center justify-center" key={i === page ? "on" : "off"}>
              {p.art}
            </div>
            <h1 className="mt-8 max-w-sm text-[1.7rem] font-extrabold leading-tight tracking-tight">{p.title}</h1>
            <p className="mt-3 max-w-sm text-fg2">{p.body}</p>
          </section>
        ))}
      </div>

      <div className="mx-auto w-full max-w-md px-6 pb-8">
        <div className="mb-5 flex justify-center gap-2" role="tablist" aria-label="Intro pages">
          {PAGES.map((p, i) => (
            <button
              key={p.title}
              role="tab"
              aria-selected={i === page}
              aria-label={`Page ${i + 1} of ${PAGES.length}`}
              onClick={() => go(i)}
              className={`h-2 rounded-full transition-all ${i === page ? "w-6 bg-fg" : "w-2 bg-fg/25"}`}
            />
          ))}
        </div>
        <button onClick={() => (last ? onDone() : go(page + 1))} className="w-full rounded-full bg-fg py-3.5 font-semibold text-bg">
          {last ? "Pick your topics" : "Next"}
        </button>
      </div>
    </div>
  );
}
