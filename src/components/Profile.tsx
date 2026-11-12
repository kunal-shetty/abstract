"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Level, Topic } from "@/lib/types";
import { TOPICS } from "@/lib/types";
import { avatarUrl, deleteAccount, signOut, updateProfile, useAuth, type Profile as ProfileRow } from "@/lib/auth";
import { useUserState } from "@/lib/client-store";
import { GoogleButton } from "./AuthUI";
import { ThemeToggle } from "./ThemeToggle";
import { FlameIcon } from "./icons";

export function Profile() {
  const { ready, user, profile, configured, error } = useAuth();
  const params = useSearchParams();
  const welcome = params.get("welcome") === "1";
  const signInError = params.get("error");

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 py-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-muted">
          ← Feed
        </Link>
        <ThemeToggle />
      </div>

      {signInError && !user && (
        <div role="alert" className="mt-8 rounded-2xl bg-warnbg p-4 text-sm text-warn">
          Couldn&apos;t sign you in: {signInError}
        </div>
      )}

      {!ready ? (
        <p className="mt-10 text-muted">Loading…</p>
      ) : !configured ? (
        <div className="mt-10 rounded-2xl bg-warnbg p-5 text-sm text-warn">
          Sign-in isn&apos;t set up on this server yet. Add <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to <code>web/.env.local</code>, then restart
          the server.
        </div>
      ) : !user ? (
        <div className="mt-16 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">Your profile</h1>
          <p className="mx-auto mt-2 max-w-xs text-muted">Sign in to save papers, keep your streak and pick up on any device.</p>
          <div className="mx-auto mt-6 max-w-xs">
            <GoogleButton next="/profile" />
          </div>
        </div>
      ) : !profile ? (
        <p className="mt-10 text-muted">{error ? `Couldn't load your profile: ${error}` : "Setting up your profile…"}</p>
      ) : (
        <ProfileForm key={profile.id} profile={profile} email={user.email ?? ""} avatar={avatarUrl(user)} welcome={welcome} />
      )}
    </main>
  );
}

function ProfileForm({ profile, email, avatar, welcome }: { profile: ProfileRow; email: string; avatar: string | null; welcome: boolean }) {
  const router = useRouter();
  const local = useUserState();
  const [name, setName] = useState(profile.name ?? "");
  const [college, setCollege] = useState(profile.college ?? "");
  const [topics, setTopics] = useState<Topic[]>(profile.topics?.length ? profile.topics : local.topics);
  const [level, setLevel] = useState<Level>(profile.level ?? "beginner");
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; msg?: string }>({ kind: "idle" });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggle = (t: Topic) => setTopics((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));
  const valid = name.trim().length > 0 && topics.length >= 3;

  const save = async () => {
    setStatus({ kind: "saving" });
    const err = await updateProfile({ name: name.trim(), college: college.trim() || null, topics, level });
    if (err) return setStatus({ kind: "error", msg: err });
    setStatus({ kind: "saved" });
    if (welcome) router.replace("/");
  };

  const input = "mt-1 w-full rounded-xl bg-card px-4 py-2.5 text-fg outline-none ring-line focus:ring-2";
  return (
    <>
      <header className="mt-8 flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-card2 text-2xl font-bold ring-2 ring-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : (name || email)[0]?.toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold tracking-tight">{welcome ? `Welcome, ${name.split(" ")[0] || "there"}` : name || "Your profile"}</h1>
          <p className="truncate text-sm text-muted">{email}</p>
        </div>
      </header>
      {welcome && <p className="mt-3 text-sm text-fg2">Your account is ready. Check these details and you&apos;re set.</p>}

      <div className="mt-6 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Day streak", value: local.streak.count, icon: true },
          { label: "Understood", value: local.understood.length },
          { label: "Saved", value: local.saved.length },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl bg-card py-4">
            <div className="flex items-center justify-center gap-1 text-2xl font-extrabold">
              {s.icon && <FlameIcon size={20} />}
              {s.value}
            </div>
            <div className="text-xs text-muted">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 space-y-5">
        <label className="block text-sm font-medium text-fg2">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={input} />
        </label>
        <label className="block text-sm font-medium text-fg2">
          College <span className="font-normal text-faint">(optional)</span>
          <input value={college} onChange={(e) => setCollege(e.target.value)} maxLength={120} placeholder="e.g. VJTI Mumbai" className={input} />
        </label>

        <div>
          <div className="text-sm font-medium text-fg2">
            Topics <span className="font-normal text-faint">(pick at least 3)</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {TOPICS.map((t) => {
              const on = topics.includes(t.id);
              return (
                <button
                  key={t.id}
                  onClick={() => toggle(t.id)}
                  aria-pressed={on}
                  className="rounded-full border px-4 py-2 text-sm transition"
                  style={on ? { background: t.color, borderColor: t.color, color: "black" } : { borderColor: "var(--line)" }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-fg2">Level</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["beginner", "intermediate"] as const).map((l) => (
              <button key={l} onClick={() => setLevel(l)} aria-pressed={level === l} className={`rounded-2xl px-4 py-3 text-sm font-semibold capitalize ${level === l ? "bg-fg text-bg" : "bg-card"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <button disabled={!valid || status.kind === "saving"} onClick={save} className="w-full rounded-full bg-fg py-3 font-semibold text-bg disabled:opacity-40">
          {status.kind === "saving" ? "Saving…" : welcome ? "Save and start scrolling" : "Save profile"}
        </button>
        {status.kind === "saved" && <p className="text-center text-sm text-ok">Profile saved.</p>}
        {status.kind === "error" && <p className="text-center text-sm text-danger">Couldn&apos;t save: {status.msg}</p>}
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-6 text-sm">
        <Link href="/library" className="rounded-full bg-card2 px-4 py-2">
          Library
        </Link>
        <button
          onClick={async () => {
            await signOut();
            router.replace("/");
          }}
          className="rounded-full bg-card2 px-4 py-2"
        >
          Sign out
        </button>
        {confirmDelete ? (
          <span className="flex items-center gap-2">
            <span className="text-danger">Delete account and all data?</span>
            <button
              onClick={async () => {
                const err = await deleteAccount();
                if (err) setStatus({ kind: "error", msg: err });
                else router.replace("/");
              }}
              className="rounded-full bg-danger px-4 py-2 font-semibold text-white"
            >
              Yes, delete
            </button>
            <button onClick={() => setConfirmDelete(false)} className="text-muted">
              Cancel
            </button>
          </span>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="ml-auto text-faint underline">
            Delete account
          </button>
        )}
      </div>
    </>
  );
}
