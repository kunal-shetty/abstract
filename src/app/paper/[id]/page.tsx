import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPaper } from "@/lib/db";
import { PaperPage } from "@/components/PaperPage";
import { ThemeToggle } from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPaper((await params).id);
  if (!p || p.status !== "published") return {};
  const title = `${p.title} explained simply`;
  return {
    title,
    description: `${p.content.hook}. ${p.content.whyItMatters}`,
    openGraph: { title, description: p.content.whyItMatters, images: [`/api/share/${p.id}`], type: "article" },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Page({ params }: Props) {
  const p = await getPaper((await params).id);
  if (!p || p.status !== "published") notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${p.title} explained simply`,
    about: { "@type": "ScholarlyArticle", name: p.title, author: p.authors.map((name) => ({ "@type": "Person", name })), datePublished: String(p.year), url: p.pageUrl },
  };

  return (
    <main className="min-h-dvh bg-bg">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\u003c") }} />
      <nav className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-5 py-3 backdrop-blur">
        <Link href="/" className="font-extrabold tracking-tight">
          PaperScroll
        </Link>
        <span className="flex items-center gap-2">
          <ThemeToggle />
          <Link href={`/?p=${p.id}`} className="rounded-full bg-fg px-4 py-1.5 text-sm font-semibold text-bg">
            Open in feed
          </Link>
        </span>
      </nav>
      <PaperPage paper={p} />
    </main>
  );
}
