"use client";
import { useEffect, useRef, useState } from "react";
import type { Level, Paper, Topic } from "@/lib/types";
import { TOPICS, topicMeta } from "@/lib/types";
import { setPrefs, showLess, track } from "@/lib/client-store";
import { CloseIcon } from "./icons";
import { ThemeToggle } from "./ThemeToggle";
import { openLogin, useAuth } from "@/lib/auth";
import { Intro } from "./Welcome";

export function Sheet({ onClose, children, title, full = false }: { onClose: () => void; children: React.ReactNode; title?: string; full?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // A sheet opened by a long-press appears under the finger; lifting it would count as a tap
  // on the backdrop and close the sheet straight away. Ignore backdrop taps for a moment.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = Date.now();
  }, []);
  const onBackdrop = () => {
    if (Date.now() - openedAt.current > 400) onClose();
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onBackdrop}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`animate-rise relative w-full overflow-y-auto bg-sheet text-fg ring-1 ring-line ${
          full ? "h-[100dvh] sm:h-[92dvh] sm:max-w-3xl sm:rounded-3xl" : "max-h-[85dvh] rounded-t-3xl p-6 sm:max-w-md sm:rounded-3xl"
        }`}
      >
        <div className={`flex items-center justify-between ${full ? "sticky top-0 z-10 bg-sheet/90 px-5 py-3 backdrop-blur" : "mb-4"}`}>
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-card2" aria-label="Close">
            <CloseIcon size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ShareSheet({ paper, onClose }: { paper: Paper; onClose: () => void }) {
  const url = `${window.location.origin}/paper/${paper.id}`;
  const img = `/api/share/${paper.id}`;
  const text = `${paper.content.hook} — ${paper.title}`;
  const [msg, setMsg] = useState("");

  // Fetch the image as soon as the sheet opens. The share menu must open directly from the
  // tap (iOS refuses it after waiting on a download), so the file has to be ready by then.
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch(img)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("image failed"))))
      .then((blob) => !cancelled && setFile(new File([blob], `${paper.id}-abstract.png`, { type: "image/png" })))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [img, paper.id]);

  const shareSupported = typeof navigator.share === "function" && typeof navigator.canShare === "function";
  const canShareImage = !!file && shareSupported && navigator.canShare({ files: [file] });
  // Show the image buttons while the image loads on a device that can share files.
  const preparing = !file && !failed && shareSupported;

  // Opens the phone's share menu with the image attached. A website can't open a specific
  // app's composer itself, so the person picks the app (and "Story" for Instagram) there.
  const shareImage = async (via: "instagram" | "whatsapp") => {
    if (!file) return;
    try {
      if (via === "instagram") {
        // Image only: with text attached, Instagram offers a feed post instead of a story.
        // The link goes to the clipboard so it can be pasted into a link sticker.
        navigator.clipboard?.writeText(url).then(
          () => setMsg("Link copied. Paste it into a link sticker on your story."),
          () => {},
        );
        await navigator.share({ files: [file] });
      } else {
        await navigator.share({ files: [file], text: `${text}\n${url}` });
      }
      track("share", paper.id, { via });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("Couldn't open the share menu. Download the image and share it from your gallery.");
    }
  };

  const waLink = `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
  const btn = "rounded-full px-4 py-2.5 text-center disabled:opacity-50";

  return (
    <Sheet onClose={onClose} title="Share this paper">
      <div className="flex gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt="Story image preview" className="aspect-[9/16] w-32 shrink-0 rounded-xl bg-sheet object-cover ring-1 ring-line" />
        <div className="flex flex-1 flex-col gap-2 text-sm">
          {canShareImage || preparing ? (
            <>
              <button disabled={!file} onClick={() => shareImage("instagram")} className={`${btn} bg-fg font-semibold text-bg`}>
                {file ? "Instagram story" : "Preparing image…"}
              </button>
              <button disabled={!file} onClick={() => shareImage("whatsapp")} className={`${btn} bg-okbg text-ok`}>
                WhatsApp with image
              </button>
            </>
          ) : (
            // Desktop browsers can't hand an image to another app: send the link (WhatsApp shows the image as its preview).
            <a href={waLink} target="_blank" rel="noreferrer" onClick={() => track("share", paper.id, { via: "whatsapp-link" })} className={`${btn} bg-okbg text-ok`}>
              WhatsApp
            </a>
          )}
          <a href={img} download={`${paper.id}-abstract.png`} onClick={() => track("share", paper.id, { via: "download" })} className={`${btn} bg-card2`}>
            Download image
          </a>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              setMsg("Link copied");
              track("share", paper.id, { via: "copy" });
            }}
            className={`${btn} bg-card2`}
          >
            Copy link
          </button>
        </div>
      </div>
      {canShareImage && (
        <p className="mt-4 text-xs leading-relaxed text-muted">
          For a story, pick <span className="font-semibold text-fg2">Instagram → Story</span> (or &quot;Your story&quot;) in the share menu, not Feed.
        </p>
      )}
      {msg && <p className="mt-3 text-xs text-muted">{msg}</p>}
    </Sheet>
  );
}

const FIELDS = [
  ["hook", "Headline / hook"],
  ["slides", "Story slides"],
  ["summary", "Full summary"],
  ["diagram", "Diagram"],
  ["numbers", "A number or result"],
  ["other", "Something else"],
] as const;

export function ReportDialog({ paper, onClose }: { paper: Paper; onClose: () => void }) {
  const [field, setField] = useState<string>("summary");
  const [note, setNote] = useState("");
  const [state, setSt] = useState<"idle" | "sending" | "done" | "error">("idle");

  const submit = async () => {
    setSt("sending");
    const r = await fetch("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ paperId: paper.id, field, note }),
    }).catch(() => null);
    setSt(r?.ok ? "done" : "error");
  };

  return (
    <Sheet onClose={onClose} title="Report wrong or unclear info">
      {state === "done" ? (
        <div className="space-y-4">
          <p className="text-sm text-fg2">Thanks. Our team will check this against the paper.</p>
          <button onClick={onClose} className="w-full rounded-full bg-fg py-2.5 font-semibold text-bg">
            Done
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-muted">{paper.title}</p>
          <div className="grid grid-cols-2 gap-2">
            {FIELDS.map(([id, label]) => (
              <button
                key={id}
                onClick={() => setField(id)}
                className={`rounded-xl px-3 py-2 text-left text-sm ${field === id ? "bg-fg text-bg" : "bg-card"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="What's wrong? If you can, say what the paper actually says."
            className="w-full rounded-xl bg-card p-3 text-sm outline-none ring-fg/20 focus:ring-2"
          />
          {state === "error" && <p className="text-xs text-danger">Couldn&apos;t send. Check your connection and try again.</p>}
          <button disabled={state === "sending"} onClick={submit} className="w-full rounded-full bg-fg py-2.5 font-semibold text-bg disabled:opacity-50">
            {state === "sending" ? "Sending…" : "Send report"}
          </button>
        </div>
      )}
    </Sheet>
  );
}

export function LessMenu({ paper, onClose, onDone }: { paper: Paper; onClose: () => void; onDone: () => void }) {
  const t = topicMeta(paper.topic);
  return (
    <Sheet onClose={onClose} title="Not for you?">
      <div className="space-y-2">
        <button
          onClick={() => {
            showLess(paper.topic, paper.id);
            onDone();
          }}
          className="w-full rounded-xl bg-card px-4 py-3 text-left text-sm hover:bg-card2"
        >
          Show less like this <span className="text-muted">({t.label})</span>
        </button>
        <button onClick={onClose} className="w-full rounded-xl px-4 py-3 text-left text-sm text-muted hover:bg-card">
          Cancel
        </button>
      </div>
    </Sheet>
  );
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [level, setLevel] = useState<Level>("beginner");
  const toggle = (t: Topic) => setTopics((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));
  const ok = topics.length >= 3;
  const auth = useAuth();
  // Step 1 explains the app; step 2 picks topics and level.
  const [step, setStep] = useState<"intro" | "topics">("intro");

  if (step === "intro") return <Intro onDone={() => setStep("topics")} />;

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-bg text-fg">
      <div className="animate-rise mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <button onClick={() => setStep("intro")} className="text-sm text-muted hover:text-fg">
            ← Back
          </button>
          <ThemeToggle />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">What are you curious about?</h1>
        <p className="mt-2 text-muted">Pick at least 3 topics and we&apos;ll shape your feed around them. You can change these later.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {TOPICS.map((t) => {
            const on = topics.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => toggle(t.id)}
                className="rounded-full border px-4 py-2 text-sm transition"
                style={on ? { background: t.color, borderColor: t.color, color: "black" } : { borderColor: "var(--line)" }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <h2 className="mt-8 text-sm font-semibold text-fg2">Your level</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["beginner", "intermediate"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLevel(l)}
              className={`rounded-2xl px-4 py-3 text-left text-sm ${level === l ? "bg-fg text-bg" : "bg-card"}`}
            >
              <div className="font-semibold capitalize">{l}</div>
              <div className={level === l ? "opacity-70" : "text-muted"}>
                {l === "beginner" ? "2nd-year, never read a paper" : "Know ML / systems basics"}
              </div>
            </button>
          ))}
        </div>
        <button
          disabled={!ok}
          onClick={() => {
            setPrefs(topics, level);
            onDone();
          }}
          className="mt-8 rounded-full bg-fg py-3 font-semibold text-bg transition disabled:opacity-30"
        >
          {ok ? "Start scrolling" : `Pick ${3 - topics.length} more`}
        </button>
        {auth.configured && !auth.user && (
          <button onClick={() => openLogin("Sign in to pick up your topics, saves and streak.")} className="mt-4 text-sm text-muted underline underline-offset-4">
            Already have an account? Sign in with Google
          </button>
        )}
      </div>
    </div>
  );
}
