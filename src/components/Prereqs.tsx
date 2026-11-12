"use client";
import { useState } from "react";
import type { Prerequisite } from "@/lib/types";

export function Prereqs({ items, compact = false }: { items: Prerequisite[]; compact?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const active = items.find((i) => i.name === open);
  return (
    <div onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="flex flex-wrap gap-1.5">
        {items.map((p) => (
          <button
            key={p.name}
            onClick={() => setOpen(open === p.name ? null : p.name)}
            className={`rounded-full border px-2.5 py-1 text-xs transition ${
              open === p.name ? "border-fg bg-fg text-bg" : "border-line bg-chip text-fg hover:border-fg/50"
            } ${compact ? "backdrop-blur" : ""}`}
          >
            {compact ? "Needs: " : ""}
            {p.name}
          </button>
        ))}
      </div>
      {active && (
        <div className="mt-2 rounded-xl bg-sheet p-3 text-sm leading-relaxed text-fg ring-1 ring-line">
          <span className="font-semibold text-fg">{active.name}: </span>
          {active.explainer}
        </div>
      )}
    </div>
  );
}
