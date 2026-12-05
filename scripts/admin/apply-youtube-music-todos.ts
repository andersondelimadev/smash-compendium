/**
 * Grava todos os candidatos do canal Ashen Wolf da lista de revisão (decisão do usuário).
 * Padrão: SIMULAÇÃO. Com --apply: backup JSON em scratch/ e atualização numa única transação.
 *
 *   npx tsx --env-file=.env.local scripts/admin/apply-youtube-music.ts [--apply]
 */
import { PrismaClient } from "@prisma/client";
import { readFileSync, writeFileSync } from "node:fs";

const APPLY = process.argv.includes("--apply");
const db = new PrismaClient();
type Row = { musicId: string; title: string; oldId: string | null; video: { id: string; title: string; channel: string } };

async function main() {
  const { review } = JSON.parse(readFileSync("scratch/youtube-matches.json", "utf8")) as { review: (Row & { why: string; diff: number | null })[] };
  // pedido do usuário: aprovar todos os candidatos do canal Ashen Wolf
  const sure = review; // pedido do usuário: aprovar todos os candidatos (corrige aos poucos depois)
  const current = new Map((await db.music.findMany({ where: { id: { in: sure.map(r => r.musicId) } }, select: { id: true, youtubeId: true } })).map(m => [m.id, m.youtubeId]));
  // só troca o que continua como estava na simulação (não passa por cima de edição feita no admin)
  const rows = sure.filter(r => current.has(r.musicId) && current.get(r.musicId) === r.oldId);
  console.log(`Certos: ${sure.length}; a gravar: ${rows.length}; mudaram desde a simulação: ${sure.length - rows.length}`);
  if (!APPLY) { console.log("Simulação: nada foi alterado."); return; }
  if (!rows.length) { console.log("Nada novo para gravar."); return; }

  const file = `scratch/backup-youtube-musicas-todos-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(rows.map(r => ({ id: r.musicId, title: r.title, antes: r.oldId, depois: r.video.id })), null, 2), "utf8");
  console.log(`Backup gravado em ${file}`);
  await db.$transaction(rows.map(r => db.music.update({ where: { id: r.musicId }, data: { youtubeId: r.video.id } })));
  const saved = await db.music.findMany({ where: { id: { in: rows.map(r => r.musicId) } }, select: { id: true, youtubeId: true } });
  const want = new Map(rows.map(r => [r.musicId, r.video.id]));
  console.log(`Gravados e conferidos: ${saved.filter(m => want.get(m.id) === m.youtubeId).length} de ${rows.length}`);
}
main().finally(() => db.$disconnect());
