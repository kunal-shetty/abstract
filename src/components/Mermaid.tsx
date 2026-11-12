"use client";
import { useEffect, useId, useState } from "react";
import { useTheme, type Theme } from "@/lib/theme";

let ready: Promise<typeof import("mermaid").default> | null = null;
let configured: Theme | null = null;

const VARS: Record<Theme, Record<string, string>> = {
  dark: { primaryColor: "#1f1f2e", primaryTextColor: "#f4f4f5", primaryBorderColor: "#52525b", lineColor: "#a1a1aa", edgeLabelBackground: "#18181b" },
  light: { primaryColor: "#ffffff", primaryTextColor: "#17171c", primaryBorderColor: "#a1a1aa", lineColor: "#6b6b76", edgeLabelBackground: "#f7f6f2" },
};

async function getMermaid(theme: Theme) {
  ready ??= import("mermaid").then((m) => m.default);
  const mermaid = await ready;
  if (configured !== theme) {
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === "dark" ? "dark" : "neutral",
      securityLevel: "strict",
      fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
      themeVariables: { fontSize: "14px", ...VARS[theme] },
    });
    configured = theme;
  }
  return mermaid;
}

export function Mermaid({ code, className = "" }: { code: string; className?: string }) {
  const theme = useTheme();
  const id = "m" + useId().replace(/[^a-zA-Z0-9]/g, "") + theme;
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMermaid(theme)
      .then((m) => m.render(id, code))
      .then(({ svg }) => !cancelled && setSvg(svg))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [code, id, theme]);

  if (failed)
    return <pre className={`overflow-auto rounded-lg bg-card p-3 text-xs text-muted ${className}`}>{code}</pre>;
  if (!svg) return <div className={`h-40 animate-pulse rounded-xl bg-card ${className}`} />;
  return (
    <div
      className={`mermaid-wrap flex justify-center [&_svg]:h-auto [&_svg]:max-h-full [&_svg]:max-w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
