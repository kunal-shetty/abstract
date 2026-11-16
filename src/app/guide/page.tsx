import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How to use Abstract",
  description: "A two-minute guide to swiping, saving and understanding research papers on Abstract.",
};

const gestures: [string, string][] = [
  ["Swipe up / down", "Move to the next or previous paper. Keyboard: ↑ ↓."],
  ["Swipe left / right, or tap the sides", "Step through the five story slides inside a paper. Keyboard: ← →."],
  ["Double-tap", "Save the paper to your Library. Keyboard: S."],
  ["Long-press", "Opens “Show less like this” so the feed learns what you don’t want."],
  ["Go deeper", "Opens the full plain-language summary. Keyboard: Enter."],
];

const steps: [string, string][] = [
  ["Read the hook", "One line that says why the paper matters, so you can decide in a second whether to keep going."],
  ["Swipe the five slides", "Each slide is about 40 words. Together they take roughly a minute and tell the whole story: the problem, the idea, how it works, the result and what changed."],
  ["Go deeper if you’re curious", "The full summary is 800–1,500 words in plain language, with a diagram. Every paragraph has a source chip that shows the exact passage in the original paper."],
  ["Mark it understood", "Understood papers count toward your streak and stop showing up again."],
];

const faqs: [string, string][] = [
  ["What are “abstract cards”?", "Some landmark papers only have the authors’ abstract so far, shown a few sentences at a time. The full story is generated and added over time."],
  ["Are the stories accurate?", "Stories are written from the paper text only and checked against it. If something looks wrong, use Report on the paper and it goes to a reviewer. Three reports hide a paper automatically."],
  ["How do I change my topics or level?", "Open your profile from the account button at the top right."],
  ["Do I need an account?", "Not to browse. Sign in with Google to sync saves and your streak across devices."],
  ["Does it work offline?", "Papers already loaded in the feed stay available offline once the app is installed."],
];

export default function Page() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 pb-16 pt-[calc(1.5rem+env(safe-area-inset-top))] text-fg">
      <Link href="/" className="text-sm text-muted">
        ← Back to feed
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">How to use Abstract</h1>
      <p className="mt-2 text-fg2">Real research papers, one minute at a time. Here’s everything you need.</p>

      <h2 className="mt-10 text-xl font-bold">A paper in four steps</h2>
      <ol className="mt-4 space-y-3">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3 rounded-2xl border border-line bg-card2 p-4">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fg text-sm font-bold text-bg">{i + 1}</span>
            <div>
              <div className="font-semibold">{t}</div>
              <p className="mt-0.5 text-sm text-muted">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-10 text-xl font-bold">Gestures</h2>
      <dl className="mt-4 divide-y divide-line rounded-2xl border border-line">
        {gestures.map(([g, d]) => (
          <div key={g} className="p-4">
            <dt className="font-semibold">{g}</dt>
            <dd className="mt-0.5 text-sm text-muted">{d}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 text-xl font-bold">Make it yours</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-fg2">
        <li>Pick at least three topics and your level when you first open the app. Change them any time in your profile.</li>
        <li>Share a paper as a 1080×1920 card with a link that opens straight to it.</li>
        <li>Switch between light and dark with the toggle at the top.</li>
        <li>Your streak grows each day you read. Saved papers live in the Library.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">Questions</h2>
      <div className="mt-4 space-y-3">
        {faqs.map(([q, a]) => (
          <details key={q} className="rounded-2xl border border-line p-4">
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-2 text-sm text-muted">{a}</p>
          </details>
        ))}
      </div>

      <Link href="/" className="mt-10 inline-block rounded-full bg-fg px-6 py-3 font-semibold text-bg">
        Start scrolling
      </Link>
    </main>
  );
}
