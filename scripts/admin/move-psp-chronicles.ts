/**
 * Move para "PlayStation Portable" os jogos de PSP que estavam como "PlayStation 1". Grava backup em scratch/.
 *
 *   npx tsx --env-file=.env.local scripts/admin/move-psp-chronicles.ts
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";

const db = new PrismaClient();
const GAMES = ["Mega Man Maverick Hunter X", "Castlevania: The Dracula X Chronicles"];

async function main() {
  const rows = await db.chronicleEntry.findMany({ where: { consoleName: "PlayStation 1", titleNtsc: { in: GAMES } } });
  if (!rows.length) { console.log("Nada a mover."); return; }
  mkdirSync("scratch", { recursive: true });
  const file = `scratch/backup-psp-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(rows, null, 2), "utf8");
  const r = await db.chronicleEntry.updateMany({ where: { id: { in: rows.map(x => x.id) } }, data: { consoleName: "PlayStation Portable" } });
  console.log(`Movidos: ${r.count} (${rows.map(x => x.titleNtsc).join("; ")}). Backup: ${file}`);
  const count = async (c: string) => db.chronicleEntry.count({ where: { consoleName: c } });
  console.log(`PlayStation 1: ${await count("PlayStation 1")} | PlayStation Portable: ${await count("PlayStation Portable")}`);
}
main().finally(() => db.$disconnect());
