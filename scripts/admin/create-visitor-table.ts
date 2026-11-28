/**
 * Cria a tabela de visitantes (`SiteVisitor`). Só adiciona: não altera nem apaga nada. Pode rodar de novo.
 *
 *   npx tsx --env-file=.env.local scripts/admin/create-visitor-table.ts
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const SQL = [
  `CREATE TABLE IF NOT EXISTS "SiteVisitor" (
     "id"        TEXT PRIMARY KEY,
     "firstSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
     "lastSeen"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
     "visits"    INTEGER NOT NULL DEFAULT 1,
     "country"   TEXT,
     "region"    TEXT,
     "city"      TEXT,
     "site"      TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS "SiteVisitor_country_idx" ON "SiteVisitor" ("country")`,
  `CREATE INDEX IF NOT EXISTS "SiteVisitor_lastSeen_idx" ON "SiteVisitor" ("lastSeen")`,
  // Supabase expõe o schema público pela Data API: com RLS ligado e sem políticas, só o servidor (Prisma) acessa.
  `ALTER TABLE "SiteVisitor" ENABLE ROW LEVEL SECURITY`,
];

async function main() {
  for (const q of SQL) await db.$executeRawUnsafe(q);
  const [row] = await db.$queryRawUnsafe<{ n: number }[]>(`SELECT COUNT(*)::int AS n FROM "SiteVisitor"`);
  console.log(`Tabela SiteVisitor pronta. Linhas: ${row?.n}`);
}
main().finally(() => db.$disconnect());
