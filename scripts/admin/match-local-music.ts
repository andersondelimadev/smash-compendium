/**
 * Cruza os arquivos de música do usuário (pasta local) com a tabela Music, pelo título. SÓ LEITURA.
 * Relatório em docs/musicas-locais-cruzamento.md.
 *
 *   npx tsx --env-file=.env.local scripts/admin/match-local-music.ts ["E:\\pasta"]
 */
import { PrismaClient } from "@prisma/client";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, extname, basename, relative } from "node:path";

const ROOT = process.argv[2] ?? "E:\\Music\\Bandai Namco Studios, Sora Ltd_";
const db = new PrismaClient();

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
/** Os nomes de arquivo trocam . : ? / por "_" — a chave ignora toda pontuação. */
const key = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9぀-ヿ一-鿿]/g, "");
const noParen = (s: string) => s.replace(/\([^()]*\)/g, "").replace(/\[[^\]]*\]/g, "");

async function main() {
  const files = walk(ROOT).filter(f => /\.(flac|m4a|mp3|ogg|opus|wav)$/i.test(f)).map(f => ({
    path: f, ext: extname(f).toLowerCase(), size: statSync(f).size,
    title: basename(f, extname(f)).replace(/^\d+(-\d+)?[ .\-]+/, ""),
  }));
  const music = await db.music.findMany({ include: { franchise: { select: { name: true } } } });

  const index = (fn: (s: string) => string) => {
    const m = new Map<string, typeof files>();
    for (const f of files) { const k = fn(f.title); if (k) m.set(k, [...(m.get(k) ?? []), f]); }
    return m;
  };
  const exact = index(key), loose = index(s => key(noParen(s)));
  const used = new Set<string>();
  let one = 0, many = 0, approx = 0;
  const missing: typeof music = [];
  for (const m of music) {
    const e = exact.get(key(m.title));
    if (e) { e.length === 1 ? one++ : many++; e.forEach(f => used.add(f.path)); continue; }
    const l = loose.get(key(noParen(m.title)));
    if (l) { approx++; continue; }
    missing.push(m);
  }
  const unused = files.filter(f => !used.has(f.path));
  const gb = (l: { size: number }[]) => (l.reduce((a, f) => a + f.size, 0) / 1024 ** 3).toFixed(2);
  const summary = [
    `Arquivos de áudio: ${files.length} (${gb(files)} GB)`,
    `Faixas no banco: ${music.length}`,
    `  título igual, um arquivo: ${one}`,
    `  título igual, mais de um arquivo: ${many}`,
    `  só parecido (difere no parêntese; revisar): ${approx}`,
    `  sem arquivo: ${missing.length}`,
    `Arquivos que não casaram com título igual: ${unused.length}`,
    ...[".flac", ".m4a", ".mp3"].map(x => `${x}: ${files.filter(f => f.ext === x).length} (${gb(files.filter(f => f.ext === x))} GB)`),
  ];
  console.log(summary.join("\n"));
  writeFileSync("docs/musicas-locais-cruzamento.md", [
    "# Músicas locais × banco", "", ...summary.map(s => `- ${s.trim()}`), "",
    "## Faixas do banco sem arquivo", "", ...missing.map(m => `- [${m.franchise.name}] ${m.title}`).sort(), "",
    "## Arquivos sem título igual no banco", "", ...unused.map(f => `- ${relative(ROOT, f.path)}`).sort(), "",
  ].join("\n"), "utf8");
}
main().finally(() => db.$disconnect());
