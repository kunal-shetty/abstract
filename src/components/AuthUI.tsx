"use client";
import Link from "next/link";
import { avatarUrl, closeLogin, openLogin, signInWithGoogle, useAuth } from "@/lib/auth";
import { Sheet } from "./Sheets";

export function GoogleButton({ next, label = "Continue with Google" }: { next?: string; label?: string }) {
  return (
    <button
      onClick={() => signInWithGoogle(next)}
      className="flex w-full items-center justify-center gap-3 rounded-full bg-fg px-5 py-3 font-semibold text-bg"
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.5 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.6 24.5c0-1.6-.1-3.1-.4-4.6H24v9.1h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z" />
        <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
      </svg>
      {label}
    </button>
  );
}

/** Mounted once in the root layout: the sign-in sheet that any part of the app can open. */
export function AuthUI() {
  const { loginPrompt, error, configured } = useAuth();
  if (!loginPrompt) return null;
  return (
    <Sheet onClose={closeLogin} title="Sign in to PaperScroll">
      <p className="mb-5 text-sm text-fg2">{loginPrompt}</p>
      {configured ? (
        <>
          <GoogleButton />
          <p className="mt-3 text-center text-xs text-faint">New here? This also creates your account and profile.</p>
        </>
      ) : (
        <p className="rounded-xl bg-warnbg p-3 text-sm text-warn">
          Sign-in isn&apos;t set up on this server yet. Add <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to <code>.env.local</code> (see the README).
        </p>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Sheet>
  );
}

/** Avatar when signed in (links to the profile), "Sign in" otherwise. */
export function AccountButton() {
  const { user, profile, ready, configured } = useAuth();
  if (!configured || !ready) return null;
  if (!user)
    return (
      <button onClick={() => openLogin()} className="rounded-full bg-fg px-3 py-1.5 text-sm font-semibold text-bg">
        Sign in
      </button>
    );
  const src = avatarUrl(user);
  const initial = (profile?.name ?? user.email ?? "?").trim()[0]?.toUpperCase();
  return (
    <Link href="/profile" aria-label="Your profile" className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-card2 text-sm font-bold text-fg ring-2 ring-line">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initial}
    </Link>
  );
}
