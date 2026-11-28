"use client";

import { useEffect, useState } from "react";

const ID_KEY = "smash-visitor-id";
const AT_KEY = "smash-visit-at";
const WINDOW_MS = 30 * 60 * 1000;

function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // navegadores antigos / http: UUID v4 com getRandomValues
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Registra a visita (no máximo uma vez a cada 30 minutos por navegador) e devolve o total. */
async function fetchTotal(): Promise<number | null> {
  let id = "";
  let recent = false;
  try {
    id = localStorage.getItem(ID_KEY) ?? "";
    if (!id) { id = newId(); localStorage.setItem(ID_KEY, id); }
    recent = Date.now() - Number(localStorage.getItem(AT_KEY) ?? 0) < WINDOW_MS;
  } catch { /* sem armazenamento (modo privado restrito): só mostra o total */ }

  const count = !!id && !recent && !location.pathname.startsWith("/admin");
  const res = await fetch("/api/visit", count
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }
    : undefined);
  if (!res.ok) return null;
  const data = (await res.json()) as { total: number | null };
  if (count) { try { localStorage.setItem(AT_KEY, String(Date.now())); } catch { /* ignora */ } }
  return typeof data.total === "number" ? data.total : null;
}

// Um pedido só por carregamento do site, dividido entre o destaque da home e o rodapé.
let pending: Promise<number | null> | null = null;

function useVisitorTotal() {
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    pending ??= fetchTotal().catch(() => null); // sem contador, sem problema
    pending.then(t => { if (alive) setTotal(t); });
    return () => { alive = false; };
  }, []);
  return total;
}

/** Destaque no topo da home, ao lado dos números do acervo. */
export function VisitorStat() {
  const total = useVisitorTotal();
  return (
    // no celular ele quebra para a linha de baixo: a divisória só aparece quando fica ao lado dos outros
    <div className="sm:border-l sm:border-cyan-500/30 sm:pl-8">
      <div className="flex items-center gap-2 font-black text-2xl text-cyan-300" aria-live="polite">
        <span className="h-2 w-2 rounded-full bg-cyan-400 motion-safe:animate-pulse" aria-hidden />
        <span className="min-w-[2ch] tabular-nums">{total === null ? "–" : total.toLocaleString("pt-BR")}</span>
      </div>
      <div className="text-xs uppercase tracking-wider text-cyan-500">{total === 1 ? "Visitor" : "Visitors"}</div>
    </div>
  );
}

/** Total de visitantes no rodapé de todas as páginas. */
export default function VisitorCounter() {
  const total = useVisitorTotal();
  if (total === null) return null;
  return (
    <p className="mb-2 text-cyan-600">
      <span className="font-bold text-cyan-300">{total.toLocaleString("pt-BR")}</span>{" "}
      {total === 1 ? "visitante" : "visitantes"}
    </p>
  );
}
