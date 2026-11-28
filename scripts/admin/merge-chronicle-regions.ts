/**
 * Junta no Chronicles a entrada "JP EXCLUSIVE" / "PAL EXCLUSIVE" com a entrada internacional do MESMO jogo no
 * MESMO console. Padrão: SIMULAÇÃO (não altera nada) + relatório em docs/chronicles-juncao-simulacao.md.
 * Com --apply: grava backup JSON em scratch/ e junta (uma transação por par).
 *
 * Como reconhece o mesmo jogo (precisa de pelo menos um sinal, e o candidato tem de ser único):
 *   - título japonês igual (ignorando "(任天堂)", espaços e pontuação);
 *   - tradução do título japonês (titleJpEn) igual ao título americano ou europeu.
 * Pares com lançamento separado por mais de 8 anos, ou com mais de um candidato, NÃO são juntados: vão para revisão.
 *
 * Fica a entrada internacional; ela recebe título/data/wiki/capa japoneses (ou data e título europeus),
 * herda as ligações com colecionáveis e lutadores, e a entrada "EXCLUSIVE" é apagada.
 *
 *   npx tsx --env-file=.env.local scripts/admin/merge-chronicle-regions.ts [--apply]
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";

const APPLY = process.argv.includes("--apply");
const MAX_YEARS = 8;
const db = new PrismaClient();

const empty = (s: string | null | undefined) => !s || !s.trim() || ["—", "–", "-"].includes(s.trim());
const jpKey = (s: string | null) => (s ?? "").normalize("NFKC").replace(/[(（][^()（）]*[)）]/g, "").replace(/[\s・:：!！?？\-‐–—~〜'’."“”&＆、。,]/g, "").toLowerCase();
const enKey = (s: string | null) => (s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/&/g, "and").replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
const year = (...d: (string | null)[]) => { const ys = d.map(x => x?.match(/(19|20)\d\d/)?.[0]).filter(Boolean).map(Number); return ys.length ? Math.min(...ys) : null; };

/** Semelhança 0..1 (distância de edição) — só para sugerir revisão manual. */
function similar(a: string, b: string) {
  if (!a || !b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]!; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return 1 - row[b.length]! / Math.max(a.length, b.length);
}

async function main() {
  const all = await db.chronicleEntry.findMany({ include: { collectibleLinks: true, fighterLinks: true } });
  type E = (typeof all)[number];
  const isEx = (e: E) => e.titleNtsc === "JP EXCLUSIVE" || e.titleNtsc === "PAL EXCLUSIVE";
  const intl = all.filter(e => !isEx(e) && e.consoleName !== "SMASH");
  const ex = all.filter(e => isEx(e) && e.consoleName !== "SMASH");

  const pairs: { keep: E; drop: E; why: string }[] = [];
  const review: { drop: E; cands: E[]; why: string }[] = [];
  const matches = new Map<string, { drop: E; why: string }[]>(); // por entrada internacional

  for (const x of ex) {
    const found = intl.filter(i => i.consoleName === x.consoleName).map(i => {
      const sig: string[] = [];
      if (jpKey(x.titleJp) && jpKey(x.titleJp) === jpKey(i.titleJp)) sig.push("título japonês igual");
      const t = enKey(x.titleJpEn);
      if (t && (t === enKey(i.titleNtsc) || t === enKey(i.titlePal))) sig.push("nome em inglês igual");
      return { i, sig };
    }).filter(c => c.sig.length);
    // com mais de um candidato, o que tiver os dois sinais ganha
    const best = found.length > 1 ? found.filter(c => c.sig.length === Math.max(...found.map(f => f.sig.length))) : found;
    if (best.length === 1) {
      const { i, sig } = best[0]!;
      const a = year(i.releaseDateNtsc, i.releaseDatePal), b = year(x.releaseDateJp, x.releaseDatePal);
      if (a && b && Math.abs(a - b) > MAX_YEARS) review.push({ drop: x, cands: [i], why: `datas muito distantes (${b} × ${a})` });
      else matches.set(i.id, [...(matches.get(i.id) ?? []), { drop: x, why: sig.join(" + ") }]);
    } else if (best.length > 1) {
      review.push({ drop: x, cands: best.map(c => c.i), why: "mais de um candidato" });
    } else {
      const t = enKey(x.titleJpEn);
      const close = t.length >= 5 ? intl.filter(i => i.consoleName === x.consoleName)
        .map(i => ({ i, s: similar(t, enKey(i.titleNtsc)) })).filter(c => c.s >= 0.72).sort((p, q) => q.s - p.s).slice(0, 3) : [];
      if (close.length) review.push({ drop: x, cands: close.map(c => c.i), why: "nome parecido" });
    }
  }
  // Casos em que o nome bate mas o jogo é outro (conferidos à mão): não juntar.
  // Os "Pokémon Stadium" japoneses estão um número à frente; "Super Mario USA" não é o Doki Doki Panic.
  const NEVER = new Set(["Pokémon Stadium", "Pokémon Stadium 2", "Yume Kōjō: Doki Doki Panic"]);
  for (const [keepId, list] of matches) {
    const keep = intl.find(i => i.id === keepId)!;
    if (NEVER.has(keep.titleNtsc)) {
      for (const m of list) review.push({ drop: m.drop, cands: [keep], why: "nome igual, mas pode ser outro jogo" });
      continue;
    }
    for (const region of ["JP EXCLUSIVE", "PAL EXCLUSIVE"]) {
      const same = list.filter(m => m.drop.titleNtsc === region);
      if (same.length === 1) pairs.push({ keep, ...same[0]! });
      else for (const m of same) review.push({ drop: m.drop, cands: [keep], why: "duas entradas exclusivas apontam para o mesmo jogo" });
    }
  }

  const name = (e: E) => isEx(e) ? `${e.titleJp ?? e.titleJpEn ?? "?"}${e.titleJpEn ? ` (${e.titleJpEn})` : ""}` : e.titleNtsc;
  const dates = (e: E) => [e.releaseDateNtsc && `US ${e.releaseDateNtsc}`, e.releaseDateJp && `JP ${e.releaseDateJp}`, e.releaseDatePal && `EU ${e.releaseDatePal}`].filter(Boolean).join(", ") || "sem data";
  const md = [`# Chronicles — junção US + JP (${new Date().toISOString().slice(0, 10)})`, "",
    `${pairs.length} pares serão juntados · ${review.length} precisam de revisão (não são tocados) · ${ex.length - pairs.length - review.length} exclusivos sem nenhum parecido (ficam como estão).`, ""];
  const consoles = [...new Set([...pairs.map(p => p.keep.consoleName), ...review.map(r => r.drop.consoleName)])].sort();
  md.push("## Pares que serão juntados", "");
  for (const c of consoles) {
    const l = pairs.filter(p => p.keep.consoleName === c).sort((a, b) => a.keep.titleNtsc.localeCompare(b.keep.titleNtsc));
    if (!l.length) continue;
    md.push(`### ${c} (${l.length})`, "", "| Fica (US/EU) | Entra (exclusivo) | Datas depois de juntar | Motivo |", "|---|---|---|---|");
    for (const p of l) md.push(`| ${p.keep.titleNtsc} | ${name(p.drop)} | ${dates({ ...p.keep, releaseDateJp: p.keep.releaseDateJp ?? p.drop.releaseDateJp, releaseDatePal: p.keep.releaseDatePal ?? p.drop.releaseDatePal })} | ${p.why} |`);
    md.push("");
  }
  md.push("## Para revisar à mão (nada muda nestes)", "");
  for (const r of review.sort((a, b) => a.drop.consoleName.localeCompare(b.drop.consoleName))) {
    md.push(`- [${r.drop.consoleName}] **${name(r.drop)}** ${dates(r.drop)} — ${r.why}: ${r.cands.map(c => `${c.titleNtsc} (${dates(c)})`).join(" · ")}`);
  }
  writeFileSync("docs/chronicles-juncao-simulacao.md", md.join("\n") + "\n", "utf8");

  console.log(`Pares: ${pairs.length} (JP ${pairs.filter(p => p.drop.titleNtsc === "JP EXCLUSIVE").length}, PAL ${pairs.filter(p => p.drop.titleNtsc === "PAL EXCLUSIVE").length}); revisão: ${review.length}; exclusivos: ${ex.length}`);
  const byWhy: Record<string, number> = {}; for (const p of pairs) byWhy[p.why] = (byWhy[p.why] ?? 0) + 1;
  console.log(JSON.stringify(byWhy));
  const byC: Record<string, number> = {}; for (const p of pairs) byC[p.keep.consoleName] = (byC[p.keep.consoleName] ?? 0) + 1;
  console.log(JSON.stringify(byC));
  if (!APPLY) { console.log("Simulação: nada foi alterado."); return; }

  mkdirSync("scratch", { recursive: true });
  const file = `scratch/backup-chronicles-juncao-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify(pairs.map(p => ({ keep: p.keep, drop: p.drop })), null, 2), "utf8");
  console.log(`Backup gravado em ${file}`);
  let ok = 0, fail = 0;
  for (const { keep, drop } of pairs) {
    try {
      await db.$transaction(async tx => {
        const cur = await tx.chronicleEntry.findUniqueOrThrow({ where: { id: keep.id } }); // pode já ter recebido o outro par
        const fill = (a: string | null, ...b: (string | null)[]) => (!empty(a) ? a : b.find(v => !empty(v)) ?? a);
        const jp = drop.titleNtsc === "JP EXCLUSIVE";
        await tx.chronicleEntry.update({
          where: { id: keep.id },
          data: jp ? {
            // o título da entrada japonesa é o limpo; o da internacional às vezes traz "(任天堂)"
            titleJp: !empty(drop.titleJp) ? drop.titleJp : cur.titleJp,
            titleJpEn: fill(cur.titleJpEn, drop.titleJpEn), titleJpPt: fill(cur.titleJpPt, drop.titleJpPt),
            releaseDateJp: fill(cur.releaseDateJp, drop.releaseDateJp),
            wikiUrlJp: fill(cur.wikiUrlJp, drop.wikiUrlJp, drop.wikiUrl),
            boxArtUrlJp: fill(cur.boxArtUrlJp, drop.boxArtUrlJp, drop.boxArtUrl),
            boxArtUrl: fill(cur.boxArtUrl, drop.boxArtUrl),
          } : {
            titlePal: fill(cur.titlePal, drop.titlePal, drop.titleJpEn),
            releaseDatePal: fill(cur.releaseDatePal, drop.releaseDatePal),
            boxArtUrl: fill(cur.boxArtUrl, drop.boxArtUrl), wikiUrl: fill(cur.wikiUrl, drop.wikiUrl),
          },
        });
        if (drop.collectibleLinks.length) await tx.collectibleChronicleLink.createMany({ data: drop.collectibleLinks.map(l => ({ collectibleId: l.collectibleId, chronicleEntryId: keep.id })), skipDuplicates: true });
        if (drop.fighterLinks.length) await tx.fighterChronicleLink.createMany({ data: drop.fighterLinks.map(l => ({ fighterId: l.fighterId, chronicleEntryId: keep.id, isDebut: l.isDebut, displayOrder: l.displayOrder })), skipDuplicates: true });
        await tx.chronicleEntry.delete({ where: { id: drop.id } });
      });
      ok++;
    } catch (e) { fail++; console.log(`  ! não juntou ${keep.titleNtsc}: ${(e as Error).message.split("\n").pop()}`); }
  }
  console.log(`Juntados: ${ok}. Falhas: ${fail}.`);
}
main().finally(() => db.$disconnect());
