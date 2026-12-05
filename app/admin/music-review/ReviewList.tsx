"use client";
import { useState } from "react";
import type { ReviewRow } from "@/lib/music-review";

const fmt = (s: number | null) => (s == null ? "?" : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`);

export default function ReviewList({ rows }: { rows: ReviewRow[] }) {
  const [left, setLeft] = useState(rows);
  const [busy, setBusy] = useState<string | null>(null);
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");

  async function act(r: ReviewRow, action: "approve" | "reject") {
    setBusy(r.musicId); setErr("");
    const res = await fetch("/api/admin/music-review", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ musicId: r.musicId, action, videoId: custom[r.musicId] || undefined }),
    });
    setBusy(null);
    if (!res.ok) { setErr(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Erro"); return; }
    setLeft((l) => l.filter((x) => x.musicId !== r.musicId));
  }

  return (
    <div className="space-y-3">
      {err && <p className="text-sm text-red-400">{err}</p>}
      {left.slice(0, 25).map((r) => (
        <div key={r.musicId} className="flex gap-4 border border-white/10 bg-slate-900/60 p-3">
          <a href={`https://youtu.be/${r.video.id}`} target="_blank" rel="noreferrer" className="shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${r.video.id}/mqdefault.jpg`} alt="" className="h-24 w-40 object-cover" />
          </a>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-white">{r.title}</p>
            <p className="truncate text-sm text-slate-400">{r.video.title} · <span className="text-slate-500">{r.video.channel}</span></p>
            <p className="font-mono text-xs text-slate-500">vídeo {fmt(r.seconds)}{r.diff != null ? ` · diferença ${Math.round(r.diff)} s` : ""} · {r.why}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button disabled={busy === r.musicId} onClick={() => act(r, "approve")} className="bg-emerald-600 px-3 py-1 text-sm font-bold text-white disabled:opacity-50">Aprovar</button>
              <button disabled={busy === r.musicId} onClick={() => act(r, "reject")} className="bg-slate-700 px-3 py-1 text-sm text-white disabled:opacity-50">Recusar</button>
              <input value={custom[r.musicId] ?? ""} onChange={(e) => setCustom({ ...custom, [r.musicId]: e.target.value })}
                placeholder="ou cole outro link e aprove" className="min-w-0 flex-1 border border-white/10 bg-slate-950 px-2 py-1 text-sm text-white" />
            </div>
          </div>
        </div>
      ))}
      {left.length > 25 && <p className="text-sm text-slate-500">Mais {left.length - 25} depois destes.</p>}
      {left.length === 0 && <p className="text-emerald-400">Tudo revisado.</p>}
    </div>
  );
}
