"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Paper } from "@/lib/types";
import { topicMeta } from "@/lib/types";
import { toggleSave, useHydrated, useUserState } from "@/lib/client-store";
import { openLogin, useAuth } from "@/lib/auth";
import { AccountButton } from "./AuthUI";
import { CoverArt } from "./CoverArt";
import { ThemeToggle } from "./ThemeToggle";
import { FlameIcon } from "./icons";

export function Library() {
  const hydrated = useHydrated();
  const user = useUserState();
  const auth = useAuth();
  const [fetched, setFetched] = useState<Paper[] | null>(null);
  const ids = user.saved.join(",");
  // Keep only papers still saved, in saved order; no fetch needed when nothing is saved.
  const papers = !hydrated ? null : !ids ? [] : fetched && user.saved.map((id) => fetched.find((p) => p.id === id)).filter((p): p is Paper => !!p);

  useEffect(() => {
    if (!hydrated || !ids) return;
    fetch(`/api/papers?ids=${ids}`)
      .then((r) => r.json())
      .then((d) => setFetched(d.papers))
      .catch(() => setFetched([]));
  }, [hydrated, ids]);

  const needsLogin = auth.configured && auth.ready && !auth.user;

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6 text-fg">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-muted">
          ← Feed
        </Link>
        <span className="flex items-center gap-2">
          <ThemeToggle />
          <AccountButton />
        </span>
      </div>
      <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Your library</h1>
      <p className="mt-1 flex items-center gap-1 text-sm text-muted">
        <FlameIcon size={15} /> {user.streak.count}-day streak · {user.understood.length} understood ·{" "}
        {auth.user ? "synced to your account" : auth.configured ? "sign in to sync" : "saved on this device"}
      </p>

      {needsLogin ? (
        <div className="mt-10 rounded-2xl bg-card p-6 text-sm text-fg2">
          <p>Sign in to save papers and find them here on any device.</p>
          <button onClick={() => openLogin()} className="mt-4 rounded-full bg-fg px-5 py-2 font-semibold text-bg">
            Sign in with Google
          </button>
        </div>
      ) : papers === null ? (
        <p className="mt-10 text-faint">Loading…</p>
      ) : papers.length === 0 ? (
        <div className="mt-10 rounded-2xl bg-card p-6 text-sm text-fg2">Nothing saved yet. Double-tap a card or hit the bookmark to save it.</div>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {papers.map((p) => {
            const t = topicMeta(p.topic);
            return (
              <li key={p.id} className="overflow-hidden rounded-3xl bg-card ring-1 ring-line" style={{ "--topic": t.color } as React.CSSProperties}>
                <Link href={`/paper/${p.id}`} className="block">
                  <div className="relative h-24 overflow-hidden" style={{ background: "color-mix(in oklab, var(--topic) 14%, transparent)" }}>
                    <CoverArt topic={p.topic} seed={p.id} className="absolute inset-0 h-full w-full opacity-80" />
                    <span className="absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold text-black" style={{ background: t.color }}>
                      {t.label}
                    </span>
                  </div>
                  <div className="px-4 pt-3">
                    <div className="font-semibold leading-snug">{p.content.hook}</div>
                    <div className="mt-1 line-clamp-1 text-xs text-muted">
                      {p.title} · {p.year}
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between px-4 pb-3 pt-2 text-xs">
                  <span className={user.understood.includes(p.id) ? "text-ok" : "text-faint"}>
                    {user.understood.includes(p.id) ? "✓ understood" : `${p.content.readTimeMin} min read`}
                  </span>
                  <button onClick={() => toggleSave(p.id)} className="text-faint hover:text-fg">
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
