/**
 * Gera uma PRÉVIA curta (até 10 s, e nunca mais que metade da faixa) de cada música que tem arquivo local
 * com o mesmo título. Só a prévia vai para o site; os arquivos originais são apenas lidos.
 *
 *   saída: public/audio/previews/<id>.mp3   (fora do git)
 *          lib/music-previews.json          (ids com prévia; vai para o git)
 *
 *   npx tsx --env-file=.env.local scripts/admin/generate-music-previews.ts [--force] ["E:\\pasta"]
 * Depois: reconstruir e reiniciar o site (o `next start` só enxerga arquivos novos de public/ ao reiniciar).
 */
import { PrismaClient } from "@prisma/client";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const FORCE = process.argv.includes("--force");
const ROOT = process.argv.slice(2).find(a => a !== "--force") ?? "E:\\Music\\Bandai Namco Studios, Sora Ltd_";
const OUT = "public/audio/previews";
const SECONDS = 10;
const db = new PrismaClient();

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
/** Os nomes de arquivo trocam . : ? / por "_" — a chave ignora toda pontuação. */
const key = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9぀-ヿ一-鿿]/g, "");

async function preview(src: string, dest: string) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]);
  const total = Number(stdout.trim());
  if (!(total > 0)) throw new Error("duração desconhecida");
  const len = Math.min(SECONDS, total / 2);           // faixas curtas (fanfarras) nunca saem inteiras
  const start = total > 40 ? 15 : 0;                  // pula a introdução
  const tmp = `${dest}.part.mp3`;
  await run("ffmpeg", ["-v", "error", "-y", "-ss", String(start), "-t", len.toFixed(2), "-i", src,
    "-map", "0:a:0", "-map_metadata", "-1", "-ac", "2", "-ar", "44100", "-b:a", "96k",
    "-af", `afade=t=in:d=0.3,afade=t=out:st=${Math.max(0, len - 1).toFixed(2)}:d=1`, tmp]);
  renameSync(tmp, dest);
}

async function main() {
  const index = new Map<string, string[]>();
  for (const f of walk(ROOT).filter(f => /\.(flac|m4a|mp3|ogg|opus|wav)$/i.test(f))) {
    const k = key(basename(f, extname(f)).replace(/^\d+(-\d+)?[ .\-]+/, ""));
    if (k) index.set(k, [...(index.get(k) ?? []), f]);
  }
  const music = await db.music.findMany({ select: { id: true, title: true, franchise: { select: { name: true } } }, orderBy: { id: "asc" } });
  mkdirSync(OUT, { recursive: true });

  const jobs = music.flatMap(m => {
    const found = index.get(key(m.title));
    if (!found) return [];
    // com mais de um arquivo: o do volume da mesma franquia; depois, sem perdas
    const score = (f: string) => (key(basename(dirname(f))).includes(key(m.franchise.name)) ? 2 : 0) + (f.toLowerCase().endsWith(".flac") ? 1 : 0);
    return [{ m, src: [...found].sort((a, b) => score(b) - score(a) || a.localeCompare(b))[0]! }];
  });

  const ok: string[] = [];
  let made = 0, next = 0;
  const failed: string[] = [];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < jobs.length) {
      const { m, src } = jobs[next++]!;
      const dest = join(OUT, `${m.id}.mp3`);
      try {
        if (FORCE || !existsSync(dest)) { await preview(src, dest); made++; if (made % 100 === 0) console.log(`  ${made} prévias...`); }
        ok.push(m.id);
      } catch (e) { failed.push(`${m.title}: ${(e as Error).message.split("\n")[0]}`); }
    }
  }));

  writeFileSync("lib/music-previews.json", JSON.stringify(ok.sort()) + "\n", "utf8");
  const bytes = ok.reduce((a, id) => a + statSync(join(OUT, `${id}.mp3`)).size, 0);
  console.log(`Faixas: ${music.length}; com arquivo: ${jobs.length}; prévias prontas: ${ok.length} (novas: ${made}); falhas: ${failed.length}; tamanho: ${(bytes / 1024 ** 2).toFixed(0)} MB`);
  for (const f of failed.slice(0, 20)) console.log("  ! " + f);
}
main().finally(() => db.$disconnect());
