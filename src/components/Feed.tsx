"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Paper } from "@/lib/types";
import { getState, markSeen, toggleSave, track, useHydrated, useUserState } from "@/lib/client-store";
import { PaperCard, type PaperCardHandle } from "./PaperCard";
import { LessMenu, Onboarding, ReportDialog, ShareSheet, Sheet } from "./Sheets";
import { SummaryView } from "./SummaryView";
import { FlameIcon } from "./icons";
import { ThemeToggle } from "./ThemeToggle";
import { AccountButton } from "./AuthUI";

type Modal = { kind: "summary" | "share" | "report" | "less"; paper: Paper } | null;

const LAST_FEED = "paperscroll:lastfeed";

async function fetchFeed(exclude: string[]): Promise<Paper[]> {
  const s = getState();
  const body = { topics: s.topics, level: s.level, seen: [...new Set([...s.seen, ...exclude])], less: s.lessLike, limit: 10 };
  try {
    const r = await fetch("/api/feed", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error("feed failed");
    const papers = (await r.json()).papers as Paper[];
    if (!exclude.length) {
      try {
        localStorage.setItem(LAST_FEED, JSON.stringify(papers));
      } catch {}
    }
    return papers;
  } catch (e) {
    // Offline: show the last feed we loaded on this device.
    if (!exclude.length) {
      const cached = localStorage.getItem(LAST_FEED);
      if (cached) return JSON.parse(cached) as Paper[];
    }
    throw e;
  }
}

export function Feed({ initialPaperId }: { initialPaperId?: string }) {
  const hydrated = useHydrated();
  const user = useUserState();
  const [papers, setPapers] = useState<Paper[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [exhausted, setExhausted] = useState(false);
  const [active, setActive] = useState(0);
  const [modal, setModal] = useState<Modal>(null);
  const container = useRef<HTMLDivElement>(null);
  const cards = useRef<(PaperCardHandle | null)[]>([]);
  const loadingMore = useRef(false);
  const dwell = useRef<{ id: string; since: number } | null>(null);

  const load = useCallback(async () => {
    try {
      let list = await fetchFeed([]);
      // Deep link (/paper/:id → "Open in feed"): put that paper first.
      if (initialPaperId) {
        const r = await fetch(`/api/papers?ids=${initialPaperId}`).then((x) => x.json()).catch(() => ({ papers: [] }));
        const first = r.papers?.[0] as Paper | undefined;
        if (first) list = [first, ...list.filter((p) => p.id !== first.id)];
      }
      setPapers(list);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [initialPaperId]);

  useEffect(() => {
    // Initial data fetch once local prefs are readable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (hydrated && user.onboarded && status === "loading" && !papers.length) load();
  }, [hydrated, user.onboarded, status, papers.length, load]);

  const loadMore = useCallback(async () => {
    if (loadingMore.current || exhausted) return;
    loadingMore.current = true;
    try {
      const have = papers.map((p) => p.id);
      const more = (await fetchFeed(have)).filter((p) => !have.includes(p.id));
      if (!more.length) setExhausted(true);
      else setPapers((x) => [...x, ...more]);
    } catch {
    } finally {
      loadingMore.current = false;
    }
  }, [papers, exhausted]);

  // Track which card is on screen: view + dwell events, mark seen, prefetch.
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.index);
          const p = papers[i];
          if (!p) continue;
          setActive(i);
          if (dwell.current && dwell.current.id !== p.id) {
            track("view", dwell.current.id, undefined, Date.now() - dwell.current.since);
          }
          dwell.current = { id: p.id, since: Date.now() };
          markSeen(p.id);
          if (i >= papers.length - 3) loadMore();
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-index]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [papers, loadMore]);

  // When the screen height changes (the phone's address bar sliding in or out, rotation),
  // every card resizes but the scroll offset doesn't, which leaves two half-cards on screen.
  // Put the current card back at the top whenever the feed's height changes.
  const activeRef = useRef(0);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    let last = root.clientHeight;
    const ro = new ResizeObserver(() => {
      const h = root.clientHeight;
      if (h === last) return;
      last = h;
      root.scrollTo({ top: activeRef.current * h, behavior: "instant" });
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, [status]);

  // Keyboard: ↑/↓ change paper, ←/→ move through slides, S save, Enter read.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal || (e.target as HTMLElement).closest("input,textarea")) return;
      const root = container.current;
      if (!root) return;
      const p = papers[active];
      if (e.key === "ArrowDown" || e.key === "j") root.scrollBy({ top: root.clientHeight, behavior: "smooth" });
      else if (e.key === "ArrowUp" || e.key === "k") root.scrollBy({ top: -root.clientHeight, behavior: "smooth" });
      else if (e.key === "ArrowRight") cards.current[active]?.slide(1);
      else if (e.key === "ArrowLeft") cards.current[active]?.slide(-1);
      else if (e.key === "s" && p) toggleSave(p.id);
      else if (e.key === "Enter" && p) setModal({ kind: "summary", paper: p });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [papers, active, modal]);

  if (!hydrated) return <div className="h-[100dvh] bg-bg" />;
  if (!user.onboarded) return <Onboarding onDone={() => setStatus("loading")} />;

  const removePaper = (id: string) => setPapers((x) => x.filter((p) => p.id !== id));

  return (
    <div className="fixed inset-0 mx-auto max-w-xl bg-bg text-fg [touch-action:pan-x_pan-y] sm:border-x sm:border-line">
      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-md">
        <span className="pointer-events-auto text-lg font-extrabold tracking-tight">Abstract</span>
        <nav className="pointer-events-auto flex items-center gap-2 text-sm">
          <span className="flex items-center gap-1 rounded-full bg-chip px-3 py-1.5 backdrop-blur" title="Daily streak · papers understood">
            <FlameIcon size={16} /> {user.streak.count}
            <span className="hidden text-muted sm:inline">· {user.understood.length} read</span>
          </span>
          <Link href="/library" className="rounded-full bg-chip px-3 py-1.5 backdrop-blur">
            Library {user.saved.length ? `(${user.saved.length})` : ""}
          </Link>
          <Link href="/guide" aria-label="How to use Abstract" className="flex h-8 w-8 items-center justify-center rounded-full bg-chip font-semibold backdrop-blur">
            ?
          </Link>
          <ThemeToggle />
          <AccountButton />
        </nav>
      </header>

      {status === "error" && (
        <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
          <p className="text-fg2">Couldn&apos;t load the feed. You might be offline.</p>
          <button
            onClick={() => {
              setStatus("loading");
              load();
            }}
            className="rounded-full bg-fg px-5 py-2 font-semibold text-bg">
            Try again
          </button>
        </div>
      )}
      {status === "loading" && <div className="flex h-full items-center justify-center text-faint">Loading papers…</div>}

      {status === "ready" && (
        <div ref={container} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain">
          {papers.map((p, i) => (
            <div key={p.id} data-index={i} className="h-full snap-start snap-always">
              {/* Render cards near the viewport only; keep 5 ahead preloaded. */}
              {Math.abs(i - active) <= 5 ? (
                <PaperCard
                  ref={(h) => {
                    cards.current[i] = h;
                  }}
                  paper={p}
                  saved={user.saved.includes(p.id)}
                  onToggleSave={() => toggleSave(p.id)}
                  onShare={() => setModal({ kind: "share", paper: p })}
                  onReport={() => setModal({ kind: "report", paper: p })}
                  onReadMore={() => setModal({ kind: "summary", paper: p })}
                  onLongPress={() => setModal({ kind: "less", paper: p })}
                />
              ) : null}
            </div>
          ))}
          <div className="flex h-full snap-start flex-col items-center justify-center gap-4 px-8 text-center">
            {exhausted || papers.length === 0 ? (
              <>
                <h2 className="text-2xl font-bold">You&apos;re all caught up</h2>
                <p className="text-muted">New papers are added every day. Revisit your saved ones meanwhile.</p>
                <Link href="/library" className="rounded-full bg-fg px-5 py-2 font-semibold text-bg">
                  Open library
                </Link>
              </>
            ) : (
              <p className="text-faint">Loading more…</p>
            )}
          </div>
        </div>
      )}

      {modal?.kind === "summary" && (
        <Sheet full title="Full summary" onClose={() => setModal(null)}>
          <SummaryView paper={modal.paper} onReport={() => setModal({ kind: "report", paper: modal.paper })} />
        </Sheet>
      )}
      {modal?.kind === "share" && <ShareSheet paper={modal.paper} onClose={() => setModal(null)} />}
      {modal?.kind === "report" && <ReportDialog paper={modal.paper} onClose={() => setModal(null)} />}
      {modal?.kind === "less" && (
        <LessMenu
          paper={modal.paper}
          onClose={() => setModal(null)}
          onDone={() => {
            removePaper(modal.paper.id);
            setModal(null);
          }}
        />
      )}
    </div>
  );
}
