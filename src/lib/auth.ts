"use client";
import { useSyncExternalStore } from "react";
import type { Level, Topic } from "./types";
import { getState, setState } from "./client-store";
import { remote } from "./remote";

// Browser side of sign-in. The server runs the Google OAuth flow (app/api/auth/google) and
// keeps the session in an httpOnly cookie, so this module never sees a token: it asks
// /api/me who is signed in and syncs saves, topics, level, streak and "understood" papers
// between the account and the local store.

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture: string | null;
}

export interface Profile {
  id: string;
  name: string | null;
  college: string | null;
  topics: Topic[];
  level: Level;
  streak: number;
  last_active_day: string | null;
  created_at: string;
}

interface AuthState {
  ready: boolean; // first /api/me check finished
  configured: boolean; // the server has Google sign-in set up
  user: AuthUser | null;
  profile: Profile | null;
  loginPrompt: string | null; // reason text while the sign-in sheet is open
  error: string | null;
}

let state: AuthState = { ready: false, configured: false, user: null, profile: null, loginPrompt: null, error: null };
const SERVER: AuthState = state;
const listeners = new Set<() => void>();
const set = (patch: Partial<AuthState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => SERVER,
  );
}

export const openLogin = (reason = "Sign in to save papers, keep your streak and sync across devices.") => set({ loginPrompt: reason, error: null });
export const closeLogin = () => set({ loginPrompt: null });
export const avatarUrl = (user: AuthUser | null) => user?.picture ?? null;

/** Full-page redirect to Google; the server brings the user back to `next` when done. */
export function signInWithGoogle(next = window.location.pathname + window.location.search) {
  // A real navigation, not a client-side route change: this is an API route that redirects to Google.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/api/auth/google?next=${encodeURIComponent(next)}`);
}

async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  const r = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? `Request failed (${r.status})`);
  return data as T;
}
const background = (p: Promise<unknown>, what: string) => p.catch((e) => console.warn(`${what} failed:`, (e as Error).message));

export async function signOut() {
  await api("/api/auth/logout", "POST").catch(() => {});
  set({ user: null, profile: null });
  // Saves and progress belong to the account; don't leave them on a shared device.
  setState((s) => ({ ...s, saved: [], understood: [], streak: { count: 0, lastDay: null } }));
}

export async function updateProfile(patch: Partial<Pick<Profile, "name" | "college" | "topics" | "level">>): Promise<string | null> {
  try {
    const { profile } = await api<{ profile: Profile }>("/api/me", "PATCH", patch);
    set({ profile });
    if (patch.topics || patch.level) {
      setState((s) => ({ ...s, topics: patch.topics ?? s.topics, level: patch.level ?? s.level, onboarded: s.onboarded || (patch.topics?.length ?? 0) >= 3 }));
    }
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/** Deletes the account and all of its data (profile, saves and history). */
export async function deleteAccount(): Promise<string | null> {
  try {
    await api("/api/me", "DELETE");
    set({ user: null, profile: null });
    setState((s) => ({ ...s, saved: [], understood: [], streak: { count: 0, lastDay: null } }));
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

// ---- session + sync ----

interface Me {
  configured: boolean;
  user: AuthUser | null;
  profile?: Profile | null;
  saved?: string[];
  understood?: string[];
}

const uniq = <T,>(xs: T[]) => [...new Set(xs)];

async function load() {
  try {
    const me = await api<Me>("/api/me", "GET");
    if (!me.user || !me.profile) {
      set({ ready: true, configured: me.configured, user: null, profile: null });
      return;
    }
    const p = me.profile;
    const local = getState();
    const remoteSaved = me.saved ?? [];

    // Saves made on this device before signing in go to the account too.
    const toPush = local.saved.filter((id) => !remoteSaved.includes(id));
    if (toPush.length) background(api("/api/me/saves", "POST", { paperIds: toPush }), "save sync");

    // Merge into the local store. The account's topics win if it has any.
    const remoteStreakNewer = (p.last_active_day ?? "") >= (local.streak.lastDay ?? "");
    setState((s) => ({
      ...s,
      saved: uniq([...remoteSaved, ...s.saved]),
      understood: uniq([...s.understood, ...(me.understood ?? [])]),
      topics: p.topics?.length ? p.topics : s.topics,
      level: p.topics?.length ? p.level : s.level,
      onboarded: s.onboarded || (p.topics?.length ?? 0) >= 3,
      streak: remoteStreakNewer && p.last_active_day ? { count: p.streak, lastDay: p.last_active_day } : s.streak,
    }));
    set({ ready: true, configured: true, user: me.user, profile: p, loginPrompt: null, error: null });
    // A brand-new account inherits the topics picked as a guest.
    if (!p.topics?.length && local.topics.length) remote.onPrefs();
  } catch (e) {
    set({ ready: true, error: (e as Error).message });
  }
}

let started = false;
function init() {
  if (started || typeof window === "undefined") return;
  started = true;

  // Saving needs an account once sign-in is set up. While the first check is still
  // running, don't nag for a login.
  remote.canSave = () => !state.ready || !state.configured || state.user !== null;
  remote.promptLogin = (reason) => openLogin(reason);
  remote.onSave = (paperId, saved) => {
    if (state.user) background(api("/api/me/saves", "POST", saved ? { paperIds: [paperId] } : { paperId, saved: false }), "save sync");
  };
  remote.onUnderstood = (paperId) => {
    if (!state.user) return;
    const { streak } = getState();
    background(api("/api/me/understood", "POST", { paperId }), "progress sync");
    background(api("/api/me", "PATCH", { streak: streak.count, last_active_day: streak.lastDay }), "streak sync");
  };
  remote.onPrefs = () => {
    if (!state.user) return;
    const { topics, level } = getState();
    if (topics.length) background(api("/api/me", "PATCH", { topics, level }), "preferences sync");
  };

  void load();
}

init();
