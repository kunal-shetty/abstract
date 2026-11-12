import { ImageResponse } from "next/og";
import { getPaper } from "@/lib/db";
import { topicMeta } from "@/lib/types";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// GET /api/share/:id → 1080×1920 story image with headline, visual and app link.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await getPaper(id);
  if (!p || p.status !== "published") return new Response("not found", { status: 404 });
  const t = topicMeta(p.topic);
  const host = SITE.replace(/^https?:\/\//, "");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 96,
          color: "white",
          background: `linear-gradient(160deg, #0b0b12 0%, #0b0b12 45%, ${t.color} 140%)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 28, height: 28, borderRadius: 999, background: t.color }} />
          <div style={{ fontSize: 40, opacity: 0.85 }}>{t.label}</div>
          <div style={{ fontSize: 40, opacity: 0.5 }}>{`· ${p.year}`}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 56 }}>
          <div style={{ fontSize: 108, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{p.content.hook}</div>
          {p.content.heroStat && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                padding: "48px 56px",
                borderRadius: 48,
                background: "rgba(255,255,255,0.08)",
                border: `3px solid ${t.color}`,
              }}
            >
              <div style={{ fontSize: 120, fontWeight: 800, color: t.color }}>{p.content.heroStat.value}</div>
              <div style={{ fontSize: 44, opacity: 0.85 }}>{p.content.heroStat.label}</div>
            </div>
          )}
          <div style={{ fontSize: 50, lineHeight: 1.3, opacity: 0.9 }}>{p.content.whyItMatters}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 38, opacity: 0.7 }}>
            {p.title.length > 80 ? p.title.slice(0, 77) + "…" : p.title}
          </div>
          <div style={{ fontSize: 34, opacity: 0.5 }}>
            {p.authors.slice(0, 3).join(", ") + (p.authors.length > 3 ? " et al." : "")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 40 }}>
            <div style={{ fontSize: 60, fontWeight: 800 }}>PaperScroll</div>
            <div style={{ fontSize: 36, opacity: 0.8 }}>{`${host}/paper/${p.id}`}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
