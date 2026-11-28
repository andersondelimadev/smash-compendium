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

/** Total de visitantes no rodapé. Registra a visita no máximo uma vez a cada 30 minutos por navegador. */
export default function VisitorCounter() {
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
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
      if (!res.ok) return;
      const data = (await res.json()) as { total: number | null };
      if (typeof data.total === "number") setTotal(data.total);
      if (count) { try { localStorage.setItem(AT_KEY, String(Date.now())); } catch { /* ignora */ } }
    };
    load().catch(() => { /* sem contador, sem problema */ });
  }, []);

  if (total === null) return null;
  return (
    <p className="mb-2 text-cyan-600">
      <span className="font-bold text-cyan-300">{total.toLocaleString("pt-BR")}</span>{" "}
      {total === 1 ? "visitante" : "visitantes"}
    </p>
  );
}
