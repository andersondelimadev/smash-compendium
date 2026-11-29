/**
 * Acha no YouTube o vídeo de cada música sem vídeo funcionando, comparando TÍTULO e DURAÇÃO
 * (a duração vem do arquivo local). Não baixa áudio nem vídeo: só usa a API oficial.
 * NÃO altera o banco. Relatório: docs/musicas-youtube-simulacao.md; resultado: scratch/youtube-matches.json.
 *
 *   npx tsx --env-file=.env.local scripts/admin/match-youtube-music.ts [--searches=60]
 *
 * Cota diária da API: 10.000 unidades. Uma busca custa 100; ler 50 itens de playlist ou 50 vídeos custa 1.
 * Por isso: primeiro junta playlists inteiras (barato) e só busca faixa a faixa o que sobrar.
 * As respostas ficam em scratch/youtube-cache.json: rodar de novo continua de onde parou.
 */
import { PrismaClient } from "@prisma/client";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { promisify } from "node:util";

const KEY = process.env.YOUTUBE_API_KEY;
const ROOT = "E:\\Music\\Bandai Namco Studios, Sora Ltd_";
const MAX_SEARCHES = Number(process.argv.find(a => a.startsWith("--searches="))?.split("=")[1] ?? 60);
const TOLERANCE = 3; // segundos de diferença aceitos
const CACHE = "scratch/youtube-cache.json";
const run = promisify(execFile);
const db = new PrismaClient();

mkdirSync("scratch", { recursive: true });
const cache: Record<string, any> = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const save = () => writeFileSync(CACHE, JSON.stringify(cache), "utf8");
let units = 0, quotaOver = false;

async function api(path: "search" | "playlistItems" | "videos", params: Record<string, string>): Promise<any | null> {
  const id = `${path}?${new URLSearchParams(params)}`; // sem a chave
  if (cache[id]) return cache[id];
  if (quotaOver) return null;
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${id}&key=${KEY}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    const reason = ((await res.json().catch(() => null)) as any)?.error?.errors?.[0]?.reason ?? "?";
    if (/quota|rateLimit/i.test(reason)) { quotaOver = true; console.log("Cota diária da API esgotada: rode de novo amanhã."); }
    else console.log(`  API ${path}: ${res.status} ${reason}`);
    return null;
  }
  units += path === "search" ? 100 : 1;
  return (cache[id] = await res.json());
}

const key = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9぀-ヿ一-鿿]/g, "");
const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
/** Tira do título do vídeo o que é só rótulo ("Super Smash Bros. Ultimate OST", "[HQ]"...). */
const core = (t: string) => key(decode(t)
  .replace(/(super\s+)?smash\s+(bros\.?|brothers)(\s+ultimate)?(\s+(music|ost|soundtrack))*(\s+extended)?/gi, " ")
  .replace(/\b(ssbu|smash ultimate)(\s+(music|ost|soundtrack))*/gi, " ")
  .replace(/[\[【(](hq|hd|ost|extended|official|high quality)[\]】)]/gi, " ")
  .replace(/\b(ost|soundtrack)\s*$/i, " "));

type Video = { id: string; title: string; channel: string };
const videos = new Map<string, Video>();
const add = (id: string | undefined, title: string, channel: string) => {
  if (id && !/^(private|deleted) video$/i.test(title)) videos.set(id, { id, title: decode(title), channel });
};

async function fromPlaylists() {
  const lists = new Set<string>();
  for (const q of ["Super Smash Bros Ultimate OST", "Super Smash Bros Ultimate full soundtrack", "Super Smash Bros Ultimate music playlist"]) {
    const r = await api("search", { part: "snippet", q, type: "playlist", maxResults: "50" });
    for (const i of r?.items ?? []) if (/smash|ssbu/i.test(i.snippet.title)) lists.add(i.id.playlistId);
  }
  for (const playlistId of lists) {
    let pageToken = "";
    for (let page = 0; page < 30; page++) {
      const r = await api("playlistItems", { part: "snippet", playlistId, maxResults: "50", ...(pageToken ? { pageToken } : {}) });
      for (const i of r?.items ?? []) add(i.snippet.resourceId?.videoId, i.snippet.title, i.snippet.videoOwnerChannelTitle ?? "");
      if (!(pageToken = r?.nextPageToken ?? "")) break;
    }
  }
  save();
  console.log(`Playlists lidas: ${lists.size}; vídeos juntados: ${videos.size}; unidades usadas: ${units}`);
}

async function durations(ids: string[]) {
  const out = new Map<string, { seconds: number; ok: boolean }>();
  const read = (r: any) => {
    for (const v of r?.items ?? []) {
      const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(v.contentDetails.duration) ?? [];
      out.set(v.id, { seconds: +(m[1] ?? 0) * 86400 + +(m[2] ?? 0) * 3600 + +(m[3] ?? 0) * 60 + +(m[4] ?? 0), ok: v.status.embeddable && v.status.privacyStatus !== "private" });
    }
  };
  // o que já foi perguntado em execuções anteriores não é pedido de novo (vale mesmo com a cota esgotada)
  for (const [k, r] of Object.entries(cache)) if (k.startsWith("videos?")) read(r);
  const missing = [...new Set(ids)].filter(id => !out.has(id)).sort();
  for (let i = 0; i < missing.length; i += 50) read(await api("videos", { part: "contentDetails,status", id: missing.slice(i, i + 50).join(",") }));
  return out;
}

const alive = async (id: string) => {
  // só conta como morto o que o YouTube diz não existir ou não poder incorporar (limite de acessos não conta)
  try { return ![400, 401, 403, 404].includes((await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`, { signal: AbortSignal.timeout(15000) })).status); }
  catch { return true; } // sem resposta: não considera morto
};
const pool = async <T>(items: T[], n: number, fn: (x: T) => Promise<void>) => {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]!); }));
};
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

async function main() {
  if (!KEY) throw new Error("YOUTUBE_API_KEY não definida");
  const music = await db.music.findMany({ select: { id: true, title: true, youtubeId: true }, orderBy: { title: "asc" } });

  const targets: typeof music = [];
  await pool(music, 8, async m => { if (!m.youtubeId || !(await alive(m.youtubeId))) targets.push(m); });
  targets.sort((a, b) => a.title.localeCompare(b.title));
  console.log(`Faixas: ${music.length}; sem vídeo funcionando: ${targets.length}`);

  // durações dos arquivos locais (todas as versões de mesmo título)
  const files = new Map<string, string[]>();
  for (const f of walk(ROOT).filter(f => /\.(flac|m4a|mp3|ogg|opus|wav)$/i.test(f))) {
    const k = key(basename(f, extname(f)).replace(/^\d+(-\d+)?[ .\-]+/, ""));
    files.set(k, [...(files.get(k) ?? []), f]);
  }
  const local = new Map<string, number[]>();
  await pool(targets, 8, async m => {
    const l: number[] = [];
    for (const f of files.get(key(m.title)) ?? []) {
      const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]);
      if (+stdout > 0) l.push(+stdout);
    }
    local.set(m.id, l);
  });

  await fromPlaylists();

  const exactIndex = () => {
    const map = new Map<string, Video[]>();
    for (const v of videos.values()) { const k = core(v.title); map.set(k, [...(map.get(k) ?? []), v]); }
    return map;
  };
  // busca faixa a faixa o que as playlists não trouxeram (primeiro as que dá para conferir pela duração)
  let index = exactIndex(), searches = 0;
  const lacking = targets.filter(m => !index.has(key(m.title))).sort((a, b) => Number(!local.get(a.id)?.length) - Number(!local.get(b.id)?.length));
  for (const m of lacking) {
    const q = { part: "snippet", q: `${m.title} Super Smash Bros Ultimate`, type: "video", videoEmbeddable: "true", maxResults: "10" };
    const cached = cache[`search?${new URLSearchParams(q)}`];
    if (!cached && (searches >= MAX_SEARCHES || quotaOver)) continue;
    const r = await api("search", q);
    if (!cached && r) searches++;
    for (const i of r?.items ?? []) add(i.id.videoId, i.snippet.title, i.snippet.channelTitle);
  }
  save();
  index = exactIndex();
  // faixas que ainda nunca foram pesquisadas uma a uma (0 = busca concluída)
  const pending = lacking.filter(m => !cache[`search?${new URLSearchParams({ part: "snippet", q: `${m.title} Super Smash Bros Ultimate`, type: "video", videoEmbeddable: "true", maxResults: "10" })}`]).length;

  const candidates = targets.map(m => {
    const k = key(m.title);
    const exact = index.get(k) ?? [];
    const partial = exact.length || k.length < 10 ? [] : [...videos.values()].filter(v => core(v.title).includes(k)).slice(0, 8);
    return { m, exact, partial };
  });
  const info = await durations(candidates.flatMap(c => [...c.exact, ...c.partial].map(v => v.id)));
  save();

  type Row = { musicId: string; title: string; oldId: string | null; video: Video; seconds: number; diff: number | null; why: string };
  const sure: Row[] = [], review: Row[] = [], none: string[] = [];
  for (const { m, exact, partial } of candidates) {
    const l = local.get(m.id) ?? [];
    const rows = [...exact.map(v => ({ v, e: true })), ...partial.map(v => ({ v, e: false }))].flatMap(({ v, e }) => {
      const d = info.get(v.id);
      if (!d?.ok) return [];
      const diff = l.length ? Math.min(...l.map(x => Math.abs(x - d.seconds))) : null;
      return [{ e, row: { musicId: m.id, title: m.title, oldId: m.youtubeId, video: v, seconds: d.seconds, diff, why: "" } as Row }];
    }).sort((a, b) => Number(b.e) - Number(a.e) || (a.row.diff ?? 1e9) - (b.row.diff ?? 1e9));
    const good = rows.find(r => r.e && r.row.diff !== null && r.row.diff <= TOLERANCE);
    if (good) { sure.push({ ...good.row, why: "título e duração" }); continue; }
    // um vídeo de uma hora é a versão em repetição: não serve
    const best = rows.filter(r => r.row.seconds <= Math.max(600, 3 * Math.max(0, ...l))).sort((a, b) => (a.row.diff ?? 1e9) - (b.row.diff ?? 1e9) || Number(b.e) - Number(a.e))[0];
    if (best && (best.e || (best.row.diff !== null && best.row.diff <= TOLERANCE)))
      review.push({ ...best.row, why: !l.length ? "sem arquivo local para conferir a duração" : best.e ? "título igual, duração diferente" : "duração igual, título parecido" });
    else none.push(m.title);
  }

  writeFileSync("scratch/youtube-matches.json", JSON.stringify({ pending, sure, review }, null, 1), "utf8");
  const line = (r: Row) => `| ${r.title} | [${r.video.title.replace(/\|/g, "/")}](https://youtu.be/${r.video.id}) | ${r.video.channel} | ${clock(r.seconds)} | ${r.diff === null ? "-" : `${r.diff.toFixed(0)} s`} |`;
  const table = ["| Faixa | Vídeo | Canal | Duração | Diferença |", "|---|---|---|---|---|"];
  const searched = new Set(Object.keys(cache).filter(k => k.startsWith("search?") && k.includes("type=video"))).size;
  writeFileSync("docs/musicas-youtube-simulacao.md", [
    `# Músicas no YouTube — simulação (${new Date().toISOString().slice(0, 10)})`, "",
    `Sem vídeo funcionando: ${targets.length} · certos (título e duração): ${sure.length} · para revisar: ${review.length} · sem candidato: ${none.length}`, "",
    `## Certos (${sure.length})`, "", ...table, ...sure.map(line), "",
    `## Para revisar (${review.length})`, "", "| Motivo | Faixa | Vídeo | Canal | Duração | Diferença |", "|---|---|---|---|---|---|",
    ...review.map(r => `| ${r.why} ${line(r)}`), "",
    `## Sem candidato (${none.length})`, "", ...none.map(t => `- ${t}`), "",
  ].join("\n"), "utf8");

  const channels: Record<string, number> = {};
  for (const r of sure) channels[r.video.channel] = (channels[r.video.channel] ?? 0) + 1;
  console.log(`Certos: ${sure.length}; revisar: ${review.length}; sem candidato: ${none.length}`);
  console.log(`Buscas por faixa nesta execução: ${searches} (acumuladas: ${searched}); unidades usadas agora: ${units}`);
  console.log(`Faixas ainda sem busca individual: ${pending}`);
  console.log("Canais com mais acertos:", Object.entries(channels).sort((a, b) => b[1] - a[1]).slice(0, 6));
}
main().finally(() => db.$disconnect());
