"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Paper, Report, Status } from "@/lib/types";
import { topicMeta } from "@/lib/types";

type AdminPaper = Paper & { openReports: number };
const TOKEN_KEY = "paperscroll:admin";

function saveToken(t: string) {
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export function Admin() {
  const [token, setToken] = useState("");
  const [input, setInput] = useState("");
  const [papers, setPapers] = useState<AdminPaper[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [tab, setTab] = useState<"papers" | "reports">("papers");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    try {
      // sessionStorage is only readable after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setToken(sessionStorage.getItem(TOKEN_KEY) ?? "");
    } catch {}
  }, []);

  const api = useCallback(
    async (path: string, init?: RequestInit) => {
      const r = await fetch(path, { ...init, headers: { "content-type": "application/json", "x-admin-token": token } });
      if (r.status === 401) {
        setToken("");
        saveToken("");
        throw new Error("Wrong token");
      }
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? r.statusText);
      return r.json();
    },
    [token],
  );

  const refresh = useCallback(async () => {
    try {
      const [p, r] = await Promise.all([api("/api/admin/papers"), api("/api/admin/reports")]);
      setPapers(p.papers);
      setReports(r.reports);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api]);

  useEffect(() => {
    // Fetch admin data once a token is available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (token) refresh();
  }, [token, refresh]);

  const patch = async (id: string, body: object) => {
    try {
      await api(`/api/admin/papers/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const setReport = async (id: string, status: Report["status"]) => {
    try {
      await api(`/api/admin/reports/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const signIn = () => {
    saveToken(input);
    setToken(input);
  };

  if (!token)
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-3 px-6">
        <h1 className="text-2xl font-bold">Admin</h1>
        <p className="text-sm text-muted">Enter ADMIN_TOKEN from .env.local</p>
        <input
          type="password"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && signIn()}
          className="rounded-xl bg-card2 px-4 py-2.5 outline-none"
        />
        <button onClick={signIn} className="rounded-full bg-fg py-2.5 font-semibold text-bg">
          Sign in
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </main>
    );

  const openReports = reports.filter((r) => r.status === "open");
  const byId = new Map(papers.map((p) => [p.id, p]));
  const sorted = [...papers].sort((a, b) => b.openReports - a.openReports || a.title.localeCompare(b.title));

  return (
    <main className="mx-auto max-w-5xl px-5 py-6 text-fg">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Content admin</h1>
        <Link href="/" className="text-sm text-muted">
          View feed →
        </Link>
      </div>
      <div className="mt-4 flex gap-2 text-sm">
        <button onClick={() => setTab("papers")} className={`rounded-full px-4 py-1.5 ${tab === "papers" ? "bg-fg text-bg" : "bg-card2"}`}>
          Papers ({papers.length})
        </button>
        <button onClick={() => setTab("reports")} className={`rounded-full px-4 py-1.5 ${tab === "reports" ? "bg-fg text-bg" : "bg-card2"}`}>
          Report queue ({openReports.length})
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {tab === "papers" && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-faint">
              <tr>
                <th className="py-2">Paper</th>
                <th>Bucket</th>
                <th>Status</th>
                <th>Reviewed</th>
                <th>Reports</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <PaperRow key={p.id} p={p} editing={editing === p.id} onEdit={() => setEditing(editing === p.id ? null : p.id)} patch={patch} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reports" && (
        <ul className="mt-5 space-y-3">
          {reports.length === 0 && <p className="text-sm text-faint">No reports yet.</p>}
          {reports.map((r) => (
            <li key={r.id} className={`rounded-2xl p-4 ring-1 ring-line ${r.status === "open" ? "bg-card" : "opacity-50"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-semibold">{byId.get(r.paperId)?.title ?? r.paperId}</span>
                  <span className="ml-2 rounded bg-card2 px-1.5 py-0.5 text-xs">{r.field}</span>
                  <span className="ml-2 text-xs text-faint">{new Date(r.createdAt).toLocaleString()}</span>
                  {byId.get(r.paperId)?.status === "hidden" && <span className="ml-2 text-xs text-warn">paper hidden</span>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">{r.status}</span>
                  {r.status === "open" && (
                    <>
                      <button onClick={() => setReport(r.id, "resolved")} className="rounded-full bg-card2 px-3 py-1 text-xs hover:bg-fg/20">
                        Resolve
                      </button>
                      <button onClick={() => setReport(r.id, "dismissed")} className="rounded-full bg-card2 px-3 py-1 text-xs hover:bg-fg/20">
                        Dismiss
                      </button>
                    </>
                  )}
                </div>
              </div>
              {r.note && <p className="mt-2 text-sm text-fg2">{r.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function PaperRow({ p, editing, onEdit, patch }: { p: AdminPaper; editing: boolean; onEdit: () => void; patch: (id: string, b: object) => Promise<void> }) {
  return (
    <>
      <tr className="border-t border-line align-top">
        <td className="py-3 pr-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: topicMeta(p.topic).color }} />
            <Link href={`/paper/${p.id}`} target="_blank" className="font-medium hover:underline">
              {p.title}
            </Link>
          </div>
          <div className="mt-0.5 text-xs text-faint">
            {p.year} · v{p.content.version} · {p.content.model ?? "unknown model"}
          </div>
        </td>
        <td className="py-3 capitalize text-muted">{p.bucket}</td>
        <td className="py-3">
          <select value={p.status} onChange={(e) => patch(p.id, { status: e.target.value as Status })} className="rounded-lg bg-card2 px-2 py-1 text-xs">
            {["published", "draft", "hidden"].map((s) => (
              <option key={s} value={s} className="bg-sheet">
                {s}
              </option>
            ))}
          </select>
        </td>
        <td className="py-3">
          <input type="checkbox" checked={p.reviewed} onChange={(e) => patch(p.id, { reviewed: e.target.checked })} />
        </td>
        <td className={`py-3 ${p.openReports ? "font-semibold text-warn" : "text-faint"}`}>{p.openReports}</td>
        <td className="py-3">
          <button onClick={onEdit} className="rounded-full bg-card2 px-3 py-1 text-xs">
            {editing ? "Close" : "Edit"}
          </button>
        </td>
      </tr>
      {editing && (
        <tr>
          <td colSpan={6} className="pb-6">
            <Editor p={p} patch={patch} />
          </td>
        </tr>
      )}
    </>
  );
}

function Editor({ p, patch }: { p: AdminPaper; patch: (id: string, b: object) => Promise<void> }) {
  const [hook, setHook] = useState(p.content.hook);
  const [why, setWhy] = useState(p.content.whyItMatters);
  const [json, setJson] = useState(() => JSON.stringify({ slides: p.content.slides, summary: p.content.summary, diagram: p.content.diagram }, null, 2));
  const [jsonErr, setJsonErr] = useState("");

  const words = why.trim().split(/\s+/).length;
  const save = () => {
    try {
      const extra = JSON.parse(json);
      if (!Array.isArray(extra.slides) || extra.slides.length !== 5) throw new Error("Need exactly 5 slides");
      setJsonErr("");
      patch(p.id, { content: { hook, whyItMatters: why, ...extra } });
    } catch (e) {
      setJsonErr((e as Error).message);
    }
  };

  return (
      <div className="space-y-3 rounded-2xl bg-card p-4">
        <label className="block text-xs text-muted">
          Hook ({hook.length}/70)
          <input
            value={hook}
            onChange={(e) => setHook(e.target.value)}
            className={`mt-1 w-full rounded-lg bg-chip px-3 py-2 text-sm text-fg ${hook.length > 70 ? "ring-1 ring-danger" : ""}`}
          />
        </label>
        <label className="block text-xs text-muted">
          Why it matters ({words}/20 words)
          <input
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            className={`mt-1 w-full rounded-lg bg-chip px-3 py-2 text-sm text-fg ${words > 20 ? "ring-1 ring-danger" : ""}`}
          />
        </label>
        <label className="block text-xs text-muted">
          Slides, summary and diagram (JSON)
          <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={14} className="mt-1 w-full rounded-lg bg-chip p-3 font-mono text-xs text-fg" />
        </label>
        {jsonErr && <p className="text-xs text-danger">{jsonErr}</p>}
        <button onClick={save} className="rounded-full bg-fg px-5 py-2 text-sm font-semibold text-bg">
          Save changes
        </button>
      </div>
  );
}
