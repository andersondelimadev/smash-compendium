/**
 * Contador de visitantes. Um "visitante" é um navegador (id aleatório guardado nele); uma "visita" nova conta
 * quando passam 30 minutos desde a anterior. O IP não é gravado: só país, estado e cidade informados pela
 * Vercel ou pela Cloudflare nos cabeçalhos.
 */
import { db } from "@/lib/db";

export const VISIT_WINDOW_MS = 30 * 60 * 1000;
export const VISITOR_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BOT_RE = /bot|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|monitor|uptime|curl|wget|python|axios|node-fetch/i;

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT_RE.test(userAgent);
}

/** Desenvolvimento local não entra na contagem. */
export function isLocalHost(host: string): boolean {
  return /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(host);
}

const clean = (v: string | null) => {
  const t = v?.trim();
  return t ? t.slice(0, 80) : null;
};

/** Cabeçalhos HTTP chegam como latin1; nomes com acento em UTF-8 precisam ser relidos. */
const fromLatin1 = (v: string | null) => {
  if (!v || !/[À-ÿ]/.test(v)) return v;
  const utf8 = Buffer.from(v, "latin1").toString("utf8");
  return utf8.includes("�") ? v : utf8;
};

const decode = (v: string | null) => {
  if (!v) return v;
  try { return decodeURIComponent(v); } catch { return v; }
};

export function geoFromHeaders(h: Headers): { country: string | null; region: string | null; city: string | null } {
  // Cada hospedagem só é confiável para os próprios cabeçalhos (os outros podem ser forjados pelo visitante).
  const vercel = !!process.env.VERCEL;
  const country = clean(h.get(vercel ? "x-vercel-ip-country" : "cf-ipcountry"))?.toUpperCase() ?? null;
  return {
    country: country && /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null,
    region: clean(vercel ? h.get("x-vercel-ip-country-region") : fromLatin1(h.get("cf-region"))),
    city: clean(vercel ? decode(h.get("x-vercel-ip-city")) : fromLatin1(h.get("cf-ipcity"))),
  };
}

export async function recordVisit(id: string, geo: ReturnType<typeof geoFromHeaders>, site: string) {
  const now = new Date();
  const found = await db.siteVisitor.findUnique({ where: { id }, select: { lastSeen: true } });
  if (!found) {
    await db.siteVisitor.createMany({
      data: [{ id, site, firstSeen: now, lastSeen: now, ...geo }],
      skipDuplicates: true, // duas abas abrindo ao mesmo tempo
    });
    total = null; // visitante novo: reconta na próxima leitura
    return;
  }
  if (now.getTime() - found.lastSeen.getTime() < VISIT_WINDOW_MS) return;
  await db.siteVisitor.update({
    where: { id },
    data: {
      lastSeen: now,
      visits: { increment: 1 },
      // só troca a localização quando veio preenchida
      ...(geo.country ? { country: geo.country, region: geo.region, city: geo.city } : {}),
    },
  });
}

// Total em memória por 1 minuto, para não consultar o banco a cada página aberta (cota do Supabase).
let total: { value: number; at: number } | null = null;

export async function getVisitorTotal(): Promise<number> {
  if (total && Date.now() - total.at < 60_000) return total.value;
  const value = await db.siteVisitor.count();
  total = { value, at: Date.now() };
  return value;
}
