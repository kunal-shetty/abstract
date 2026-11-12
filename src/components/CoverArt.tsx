import type { Topic } from "@/lib/types";

// Procedural cover art: one motif per topic, varied by a seed (the paper id), drawn in the
// topic colour. Pure SVG, so it works in both themes and costs nothing to generate.

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const C = "var(--topic)";
const r2 = (n: number) => Math.round(n * 10) / 10; // stable strings for SSR hydration

function neural(r: () => number) {
  const layers = [3 + Math.floor(r() * 2), 4 + Math.floor(r() * 3), 4 + Math.floor(r() * 3), 2 + Math.floor(r() * 2)];
  const pts = layers.map((n, i) => Array.from({ length: n }, (_, j) => ({ x: 62 + i * 92, y: r2(150 + (j - (n - 1) / 2) * (190 / Math.max(n, 4))) })));
  return (
    <>
      {pts.slice(0, -1).flatMap((layer, i) =>
        layer.flatMap((a, j) => pts[i + 1].map((b, k) => <line key={`${i}-${j}-${k}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={C} strokeOpacity={r2(0.1 + r() * 0.25)} strokeWidth="1.2" />)),
      )}
      {pts.flatMap((layer, i) =>
        layer.map((p, j) => <circle key={`n${i}-${j}`} cx={p.x} cy={p.y} r="8" fill={C} className="pulse-node" style={{ animationDelay: `${r2(r() * 3)}s` }} />),
      )}
    </>
  );
}

function ring(r: () => number) {
  const n = 5 + Math.floor(r() * 3);
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: r2(200 + Math.cos(a) * 105), y: r2(150 + Math.sin(a) * 105) };
  });
  const down = Math.floor(r() * n);
  return (
    <>
      <circle cx="200" cy="150" r="105" fill="none" stroke={C} strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="3 7" />
      {pts.map((p, i) => i !== down && <line key={i} x1="200" y1="150" x2={p.x} y2={p.y} stroke={C} strokeOpacity="0.55" strokeWidth="1.6" className="flow-line" />)}
      {pts.map((p, i) => (
        <rect key={`s${i}`} x={p.x - 15} y={p.y - 11} width="30" height="22" rx="5" fill={i === down ? "none" : C} fillOpacity="0.85" stroke={C} strokeWidth="1.5" strokeDasharray={i === down ? "3 3" : undefined} />
      ))}
      <circle cx="200" cy="150" r="20" fill={C} className="pulse-node" />
    </>
  );
}

function web(r: () => number) {
  const pts = Array.from({ length: 15 }, (_, i) => ({ x: r2(40 + r() * 320), y: r2(40 + r() * 220), s: i === 0 ? 17 : r2(4 + r() * 6) }));
  pts[0] = { x: 200, y: 150, s: 17 };
  return (
    <>
      {pts.slice(1).map((p, i) => {
        const hub = r() < 0.6 ? pts[0] : pts[1 + Math.floor(r() * (pts.length - 1))];
        return <line key={i} x1={p.x} y1={p.y} x2={hub.x} y2={hub.y} stroke={C} strokeOpacity="0.3" strokeWidth="1.3" />;
      })}
      {pts.map((p, i) => (
        <circle key={`w${i}`} cx={p.x} cy={p.y} r={p.s} fill={C} fillOpacity={i === 0 ? 1 : 0.7} className={i === 0 ? "pulse-node" : undefined} />
      ))}
    </>
  );
}

function chain(r: () => number) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const x = 30 + i * 90;
        const y = r2(105 + (r() - 0.5) * 50);
        return (
          <g key={i}>
            {i < 3 && <line x1={x + 70} y1={y + 45} x2={x + 90} y2={150} stroke={C} strokeWidth="2" className="flow-line" />}
            <rect x={x} y={y} width="70" height="90" rx="10" fill={C} fillOpacity={i === 3 ? 0.9 : 0.14} stroke={C} strokeWidth="1.6" />
            {[0, 1, 2, 3].map((k) => (
              <rect key={k} x={x + 10} y={y + 14 + k * 17} width={r2(22 + r() * 28)} height="6" rx="3" fill={i === 3 ? "var(--bg)" : C} fillOpacity={i === 3 ? 0.8 : 0.6} />
            ))}
          </g>
        );
      })}
    </>
  );
}

function code(r: () => number) {
  let indent = 0;
  return (
    <>
      {Array.from({ length: 11 }, (_, i) => {
        indent = Math.max(0, Math.min(3, indent + (r() < 0.4 ? 1 : r() < 0.5 ? -1 : 0)));
        const accent = r() < 0.3;
        return (
          <g key={i}>
            <rect x="34" y={32 + i * 22} width="10" height="8" rx="4" fill={C} fillOpacity="0.25" />
            <rect x={58 + indent * 26} y={32 + i * 22} width={r2(50 + r() * 170)} height="8" rx="4" fill={C} fillOpacity={accent ? 0.95 : 0.3} className={accent ? "pulse-node" : undefined} style={{ animationDelay: `${r2(r() * 3)}s` }} />
          </g>
        );
      })}
    </>
  );
}

function tree(r: () => number) {
  const nodes: { x: number; y: number; px?: number; py?: number; on: boolean }[] = [];
  const path = [r() < 0.5, r() < 0.5, r() < 0.5];
  const walk = (x: number, y: number, spread: number, depth: number, on: boolean, px?: number, py?: number) => {
    nodes.push({ x, y, px, py, on });
    if (depth === 3) return;
    walk(x - spread, y + 62, spread / 2, depth + 1, on && path[depth], x, y);
    walk(x + spread, y + 62, spread / 2, depth + 1, on && !path[depth], x, y);
  };
  walk(200, 45, 92, 0, true);
  return (
    <>
      {nodes.map((n, i) => n.px !== undefined && <line key={i} x1={n.px} y1={n.py} x2={n.x} y2={n.y} stroke={C} strokeOpacity={n.on ? 0.9 : 0.25} strokeWidth={n.on ? 2.2 : 1.3} />)}
      {nodes.map((n, i) => (
        <circle key={`t${i}`} cx={n.x} cy={n.y} r="10" fill={n.on ? C : "var(--bg)"} stroke={C} strokeOpacity={n.on ? 1 : 0.5} strokeWidth="1.6" className={n.on ? "pulse-node" : undefined} style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </>
  );
}

function shapes(r: () => number) {
  return (
    <>
      {Array.from({ length: 48 }, (_, i) => (
        <circle key={i} cx={40 + (i % 8) * 46} cy={40 + Math.floor(i / 8) * 44} r="2" fill={C} fillOpacity="0.3" />
      ))}
      <circle cx={r2(130 + r() * 40)} cy={r2(130 + r() * 30)} r="62" fill={C} fillOpacity="0.8" />
      <rect x={r2(190 + r() * 40)} y={r2(70 + r() * 40)} width="110" height="110" rx="18" fill="none" stroke={C} strokeWidth="3" />
      <path d={`M${r2(150 + r() * 30)} 250 L${r2(260 + r() * 30)} 250 L${r2(215 + r() * 20)} 165 Z`} fill={C} fillOpacity="0.35" stroke={C} strokeWidth="2" className="pulse-node" />
    </>
  );
}

const MOTIFS: Record<Topic, (r: () => number) => React.ReactNode> = {
  "ai-ml": neural,
  systems: ring,
  "networking-web": web,
  "security-crypto": chain,
  "se-pl": code,
  "algorithms-theory": tree,
  "hci-graphics": shapes,
};

export function CoverArt({ topic, seed, className = "" }: { topic: Topic; seed: string; className?: string }) {
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden className={className}>
      <g className="drift">{MOTIFS[topic](rng(seed))}</g>
    </svg>
  );
}
