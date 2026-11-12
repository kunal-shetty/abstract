"use client";
import { useSyncExternalStore } from "react";
import type { Level, Topic } from "./types";
import { remote } from "./remote";

// Per-device user state, kept in localStorage so the app is instant and works offline.
// When someone is signed in, lib/auth.ts mirrors it to Supabase through the `remote` hooks.

export interface UserState {
  onboarded: boolean;
  topics: Topic[];
  level: Level;
  saved: string[];
  seen: string[];
  lessLike: Topic[];
  understood: string[];
  streak: { count: number; lastDay: string | null };
}

const KEY = "paperscroll:v1";
const DEFAULT: UserState = {
  onboarded: false,
  topics: [],
  level: "beginner",
  saved: [],
  seen: [],
  lessLike: [],
  understood: [],
  streak: { count: 0, lastDay: null },
};

let state: UserState = DEFAULT;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...DEFAULT, ...JSON.parse(raw) };
  } catch {}
}

export function getState(): UserState {
  load();
  return state;
}

export function setState(fn: (s: UserState) => UserState) {
  load();
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useUserState(): UserState {
  return useSyncExternalStore(subscribe, getState, () => DEFAULT);
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

const today = () => new Date().toISOString().slice(0, 10);

/** Returns the new saved state. Saving needs an account when sign-in is configured (PRD). */
export function toggleSave(id: string): boolean {
  if (!remote.canSave()) {
    remote.promptLogin("Sign in to save papers and keep them on every device.");
    return false;
  }
  let nowSaved = false;
  setState((s) => {
    nowSaved = !s.saved.includes(id);
    return { ...s, saved: nowSaved ? [id, ...s.saved] : s.saved.filter((x) => x !== id) };
  });
  track("save", id, { saved: nowSaved });
  remote.onSave(id, nowSaved);
  return nowSaved;
}

export function markSeen(id: string) {
  if (getState().seen.includes(id)) return;
  setState((s) => ({ ...s, seen: [...s.seen, id].slice(-500) }));
}

/** "Understood" = opened the story and finished the summary (PRD north star). */
export function markUnderstood(id: string) {
  if (getState().understood.includes(id)) return;
  setState((s) => {
    const d = today();
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const streak =
      s.streak.lastDay === d
        ? s.streak
        : { count: s.streak.lastDay === y ? s.streak.count + 1 : 1, lastDay: d };
    return { ...s, understood: [...s.understood, id], streak };
  });
  track("read_summary", id);
  remote.onUnderstood(id);
}

export function setPrefs(topics: Topic[], level: Level) {
  setState((s) => ({ ...s, onboarded: true, topics, level }));
  remote.onPrefs();
}

export function showLess(topic: Topic, paperId: string) {
  setState((s) => ({ ...s, lessLike: s.lessLike.includes(topic) ? s.lessLike : [...s.lessLike, topic] }));
  track("skip", paperId, { reason: "show_less" });
}

// ---- analytics: batched to /api/events (swap for PostHog in production) ----
type Ev = { event: string; paperId: string; ts: number; dwellMs?: number; meta?: Record<string, unknown> };
let queue: Ev[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

export function track(event: string, paperId: string, meta?: Record<string, unknown>, dwellMs?: number) {
  queue.push({ event, paperId, ts: Date.now(), dwellMs, meta });
  if (!timer) timer = setTimeout(flush, 3000);
}

function flush() {
  timer = null;
  if (!queue.length) return;
  const body = JSON.stringify(queue);
  queue = [];
  try {
    if (!navigator.sendBeacon?.("/api/events", body)) {
      fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {}
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
}
