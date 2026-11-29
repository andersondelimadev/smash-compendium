/**
 * Segunda rodada da limpeza do Chronicles, com pares conferidos UM A UM (o reconhecimento automático por
 * título não pega nomes traduzidos). Padrão: SIMULAÇÃO + relatório em docs/chronicles-juncao-manual.md.
 * Com --apply: grava backup JSON em scratch/ e altera (uma transação por grupo).
 *
 *   A) saiu fora do Japão e já tem a entrada internacional: junta nela (a etiqueta JP EXCLUSIVE some)
 *   B) só saiu no Japão, mas está duplicado com o nome romanizado: fica a entrada JP EXCLUSIVE
 *   C) saiu fora do Japão e não tem entrada internacional: ganha o nome em inglês (data americana fica vazia)
 *   D) duas entradas internacionais do mesmo jogo: junta numa só
 *
 *   npx tsx --env-file=.env.local scripts/admin/merge-chronicle-manual.ts [--apply]
 */
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";

const APPLY = process.argv.includes("--apply");
const db = new PrismaClient();

/** [fim do id da entrada JP EXCLUSIVE, título da entrada internacional] */
type Pair = [string, string];
const A: Record<string, Pair[]> = {
  "Game Boy": [
    ["21k4mr", "Kirby's Dream Land"], ["d0mort", "Super Mario Land 2: 6 Golden Coins"], ["7pazhc", "The Legend of Zelda: Link's Awakening"],
    ["z5asnc", "Wario Land: Super Mario Land 3"], ["u8z2lc", "Mario's Picross"], ["uiuqbw", "Donkey Kong Land"], ["y0o80s", "Pokémon Red Version"],
    ["659s5z", "Pokémon Blue Version"], ["6jzz2v", "Tetris Attack"], ["5pqvgd", "Donkey Kong Land 2"], ["dkxcgg", "Game & Watch Gallery"],
    ["b6zjwp", "Game & Watch Gallery 2"], ["9aww8k", "Game & Watch Gallery 3"], ["2rfbxl", "Pokémon Yellow Version"], ["xj89ly", "Tetris DX"],
    ["ukuopq", "The Legend of Zelda: Link's Awakening DX"], ["39lpfo", "Pokémon Trading Card Game"], ["78anuy", "Mario Golf"],
    ["ow0ti3", "Pokémon Gold Version"], ["evv4ai", "Pokémon Silver Version"], ["i0aglq", "Wario Land 3"], ["78g4sr", "Kirby Tilt 'n' Tumble"],
    ["8w96te", "Hamtaro: Ham-Hams Unite!"], ["j7sxom", "Pokémon Puzzle Challenge"], ["g21jpf", "Mario Tennis"],
    ["4jc0f3", "The Legend of Zelda: Oracle of Seasons"], ["01zbj8", "The Legend of Zelda: Oracle of Ages"],
  ],
  "Game Boy Advance": [
    ["mc9kph", "F-Zero: Maximum Velocity"], ["44x24c", "Mario Kart: Super Circuit"], ["8rq5n4", "Golden Sun"], ["3xuluv", "Wario Land 4"],
    ["xzus6i", "Super Mario World: Super Mario Advance 2"], ["f6u23i", "Hamtaro: Ham-Ham Heartbreak"], ["49fa9t", "Hamtaro: Ham-Ham Games"],
    ["8zdc9w", "Golden Sun: The Lost Age"], ["0pjcrz", "Yoshi's Island: Super Mario Advance 3"], ["kby4yx", "Kirby: Nightmare in Dream Land"],
    ["0fym0q", "Pokémon Ruby Version"], ["htvlu6", "Pokémon Sapphire Version"], ["kt0tlq", "WarioWare, Inc.: Mega Microgame$"],
    ["775ehv", "Fire Emblem"], ["x78qiu", "Super Mario Advance 4: Super Mario Bros. 3"], ["685g8b", "Donkey Kong Country"],
    ["y0k48k", "Pokémon FireRed Version"], ["malxq3", "Pokémon LeafGreen Version"], ["8ucqws", "Classic NES Series: Donkey Kong"],
    ["wri5of", "Classic NES Series: Ice Climber"], ["s60fum", "Classic NES Series: Excitebike"], ["esu2vs", "Classic NES Series: The Legend of Zelda"],
    ["xqpaie", "Classic NES Series: Super Mario Bros."], ["62k434", "Classic NES Series: Dr. Mario"],
    ["zhtwr8", "Classic NES Series: Zelda II: The Adventure of Link"], ["vggnux", "Classic NES Series: Metroid"], ["hp7n76", "Mario Golf: Advance Tour"],
    ["kaf723", "Donkey Kong Country 2"], ["frhsbs", "Donkey Kong Country 3"], ["p5znpl", "Mario Pinball Land"],
    ["iscrcj", "The Legend of Zelda: The Minish Cap"], ["iw4lfy", "DK: King of Swing"], ["e3qlg1", "Mario Tennis: Power Tour"],
    ["x18it7", "Dr. Mario & Puzzle League"],
  ],
  "Nintendo DS": [
    ["ev5rym", "WarioWare: Touched!"], ["j7qb2s", "Yoshi Touch & Go"], ["15nmlf", "Kirby: Canvas Curse"],
    ["k1zeja", "Brain Age: Train Your Brain in Minutes a Day!"], ["giaaxu", "Brain Age 2: More Training in Minutes a Day!"],
    ["b4lvge", "Advance Wars: Dual Strike"], ["t6ridv", "Big Brain Academy"], ["hu68b6", "Animal Crossing: Wild World"],
    ["uf4zuf", "New Super Mario Bros."], ["jitldq", "Mario Hoops 3-on-3"], ["an1a9f", "Freshly-Picked Tingle's Rosy Rupeeland"],
    ["ad5c92", "Pokémon Pearl Version"], ["bda1su", "Pokémon Diamond Version"], ["d076lx", "Custom Robo Arena"], ["ujss5y", "Kirby Squeak Squad"],
    ["zg1r08", "Master of Illusion"], ["9kfydh", "Wario: Master of Disguise"], ["0xf7m5", "Sujin Taisen: Number Battles"],
    ["fl741e", "Make 10: A Journey of Numbers"],
  ],
  "Nintendo 64": [
    ["cscqt7", "Super Mario 64"], ["ms31xg", "Diddy Kong Racing"], ["7tss4g", "Yoshi's Story"], ["blthx8", "F-Zero X"],
    // os "Pokémon Stadium" japoneses estão um número à frente
    ["sgwwsq", "Pokémon Stadium"], ["49qm4c", "Pokémon Stadium 2"], ["gbiizq", "Hey You, Pikachu!"], ["cmyhm4", "Mario Golf"], ["22d3cd", "Paper Mario"],
  ],
  "Nintendo Entertainment System": [
    ["cdsf07", "Balloon Fight"], ["a3wj32", "Stack-Up"], ["qdu5r4", "Gyromite"], ["pzxoob", "Punch-Out!!"], ["4cbqts", "NES Open Tournament Golf"],
    ["0kt2rc", "Yoshi"], ["fj15ou", "Super Mario Bros. 2"], ["j3gevr", "Yoshi's Cookie"], ["fv7qh4", "Tetris 2"], ["ebiisr", "Wario's Woods"],
  ],
  "Super Nintendo Entertainment System": [
    ["7fqymm", "SimCity"], ["dld0zu", "Stunt Race FX"], ["qwxesh", "Kirby's Dream Course"], ["ob9hzn", "Donkey Kong Country 2: Diddy's Kong Quest"],
    ["gd95m7", "Super Mario RPG: Legend of the Seven Stars"], ["7aq3pe", "Kirby Super Star"],
    ["1ec708", "Donkey Kong Country 3: Dixie Kong's Double Trouble"], ["08h69b", "Kirby's Dream Land 3"],
  ],
  "Nintendo GameCube": [
    ["4ieekd", "Luigi's Mansion"], ["hswxpd", "Animal Crossing"], ["jfi66k", "Cubivore: Survival of the Fittest"], ["pazn0u", "Super Mario Sunshine"],
    ["6ms7sq", "Star Fox Adventures"], ["ocussx", "Eternal Darkness: Sanity's Requiem"], ["ftz9s8", "Kirby Air Ride"], ["kcjxto", "Pokémon Channel"],
    ["om4tbs", "Mario Golf: Toadstool Tour"], ["ixlqyw", "WarioWare, Inc.: Mega Party Game$"], ["dvr5oi", "Mario Party 5"], ["966pji", "Donkey Konga"],
    ["r0ebkk", "Donkey Konga 2"], ["eoe3ec", "Custom Robo"], ["hrvrqu", "Pikmin 2"], ["twu7pr", "Fire Emblem: Path of Radiance"],
    ["hq1qoa", "Mario Superstar Baseball"], ["h9coqs", "Pokémon XD: Gale of Darkness"], ["lql215", "Battalion Wars"],
  ],
  "Virtual Boy": [["y36pl8", "Mario Clash"], ["8lfohs", "Virtual Boy Wario Land"]],
  "Wii": [
    ["q3c69d", "Wii Play"], ["y6gahm", "WarioWare: Smooth Moves"], ["e3l0lr", "Wii Sports"], ["uo4uor", "Fire Emblem: Radiant Dawn"],
    ["d80bv6", "Mario Party 8"], ["gl4yo9", "Mario Strikers Charged"], ["xsr59a", "Wii Fit"],
  ],
};

/** [fim do id da entrada JP EXCLUSIVE (fica), título romanizado duplicado (sai)] */
const B: Record<string, Pair[]> = {
  "Game Boy": [["wsn8i3", "Kaeru no Tame ni Kane wa Naru"]],
  "Game Boy Advance": [["i14ym2", "Densetsu no Stafy"], ["d6g6dt", "Densetsu no Stafy 2"], ["aodxew", "Densetsu no Stafy 3"], ["99zhe3", "Sennen Kazoku"], ["wkjjqs", "Calciobit"]],
  "Nintendo DS": [["afjy4h", "Project Hacker: Kakusei"], ["sv90zf", "Chōsōjū Mecha MG"], ["059r6i", "ASH: Archaic Sealed Heat"], ["9clayp", "Kousoku Card Battle: Card Hero"]],
  "Nintendo 64": [["8h9z9a", "Animal Forest"]],
  "Nintendo Entertainment System": [["74sab6", "Joy Mech Fight"]],
  "Super Nintendo Entertainment System": [["ynuhgh", "Panel de Pon"], ["yle5ux", "Marvelous: Mouhitotsu no Takarajima"], ["oxamax", "Sutte Hakkun"]],
};

/** [fim do id, nome em inglês] */
const C: Record<string, Pair[]> = {
  "Game Boy": [["90wk1p", "Baseball"], ["w3avx4", "Tennis"], ["316tb2", "Golf"], ["0pmg32", "Qix"], ["olej2d", "Dr. Mario"], ["it1dji", "Yoshi"], ["5tr8px", "Yoshi's Cookie"], ["3uqr12", "Tetris Blast 2"]],
  "Game Boy Advance": [["vg6kpi", "Tactics Ogre: The Knight of Lodis"], ["5us53b", "Disney's Magical Quest Starring Mickey & Minnie"]],
  "Nintendo DS": [["yprnxy", "Nintendogs: Dachshund & Friends"], ["2fvw2n", "Nintendogs: Chihuahua & Friends"], ["3tfoib", "Personal Trainer: Cooking"], ["giaaid", "Nintendo DS Browser"], ["2zsq44", "Pokémon Mystery Dungeon: Explorers of Time"], ["q1navo", "Pokémon Mystery Dungeon: Explorers of Darkness"]],
  "Nintendo 64": [["y0evmc", "Ogre Battle 64: Person of Lordly Caliber"], ["ph350w", "Mickey's Speedway USA"]],
  "Nintendo GameCube": [["rijzur", "Disney's Magical Mirror Starring Mickey Mouse"]],
  "Wii": [["oxr3aw", "The Legend of Zelda: Twilight Princess"], ["5nctai", "Endless Ocean"], ["c22nxg", "Mario & Sonic at the Olympic Games"]],
};
// "Tetris Flash" do Game Boy: nome ocidental incerto, não renomear.
C["Game Boy"] = C["Game Boy"]!.filter(([id]) => id !== "3uqr12");

/** [console, título que fica, título que sai] — título igual nos dois = cópias repetidas */
const D: [string, string, string][] = [
  ["Nintendo 64", "Diddy Kong Racing", "Diddy Kong Racing"],
  ["Nintendo GameCube", "Pikmin 2", "Pikmin 2"],
  ["Nintendo GameCube", "Super Mario Sunshine", "Super Mario Sunshine (08/2)"],
  ["Nintendo GameCube", "Eternal Darkness: Sanity's Requiem", "Eternal Darkness"],
  ["Nintendo DS", "New Super Mario Bros.", "New Super Mario Bros. (05/1)"],
  ["Nintendo DS", "Kirby Squeak Squad", "Kirby: Mouse Attack"],
  ["Nintendo DS", "Kirby: Canvas Curse", "Kirby: Power Paintbrush"],
  ["Nintendo DS", "Mario Hoops 3-on-3", "Mario Slam Basketball"],
  ["Nintendo DS", "Freshly-Picked Tingle's Rosy Rupeeland", "Tingle's Rupeeland"],
  ["Nintendo DS", "Master of Illusion", "Magic Made Fun"],
  ["Game Boy", "Kirby's Dream Land", "Kirby's Dream Land"],
  ["Game Boy", "Wario Land: Super Mario Land 3", "Wario Land"],
  ["Game Boy Advance", "WarioWare, Inc.: Mega Microgame$", "WarioWare, Inc.: Minigame Mania"],
  ["Super Nintendo Entertainment System", "SimCity", "SimCity"],
  ["Super Nintendo Entertainment System", "Kirby Super Star", "Kirby's Fun Pak"],
];

const empty = (s: string | null | undefined) => !s || !s.trim() || ["—", "–", "-"].includes(s.trim());
const include = { collectibleLinks: true, fighterLinks: true } as const;

async function main() {
  const load = () => db.chronicleEntry.findMany({ include });
  const all = await load();
  type E = (typeof all)[number];
  const isEx = (e: E) => e.titleNtsc === "JP EXCLUSIVE";
  const filled = (e: E) => Object.values(e).filter(v => typeof v === "string" && !empty(v)).length + (/\d{1,2}\/\d{1,2}\/\d{4}/.test(e.releaseDateNtsc ?? "") ? 10 : 0);
  const problems: string[] = [];
  const bySuffix = (c: string, s: string) => {
    const l = all.filter(e => e.consoleName === c && isEx(e) && e.id.endsWith(s));
    if (l.length !== 1) problems.push(`[${c}] JP EXCLUSIVE ...${s}: ${l.length} encontradas`);
    return l.length === 1 ? l[0]! : null;
  };
  /** entradas com o título, a mais completa primeiro */
  const byTitle = (c: string, t: string) => all.filter(e => e.consoleName === c && e.titleNtsc === t).sort((a, b) => filled(b) - filled(a));
  const name = (e: E) => isEx(e) ? `${e.titleJp ?? e.titleJpEn ?? "?"}` : e.titleNtsc;
  const dates = (e: E) => [e.releaseDateNtsc && `US ${e.releaseDateNtsc}`, e.releaseDateJp && `JP ${e.releaseDateJp}`, e.releaseDatePal && `EU ${e.releaseDatePal}`].filter(Boolean).join(", ") || "sem data";

  const merges: { group: "A" | "B" | "D"; keep: E; drop: E }[] = [];
  const renames: { entry: E; title: string }[] = [];
  // D primeiro: assim a junção A já cai numa entrada única
  for (const [c, keepT, dropT] of D) {
    const keep = byTitle(c, keepT)[0];
    const drops = byTitle(c, dropT).filter(e => e.id !== keep?.id);
    if (!keep || !drops.length) { if (!keep) problems.push(`[${c}] não achei ${keepT}`); continue; }
    for (const drop of drops) merges.push({ group: "D", keep, drop });
  }
  for (const [c, list] of Object.entries(A)) for (const [s, title] of list) {
    const drop = bySuffix(c, s), keep = byTitle(c, title)[0];
    if (!keep) problems.push(`[${c}] não achei ${title}`);
    if (drop && keep) merges.push({ group: "A", keep, drop });
  }
  for (const [c, list] of Object.entries(B)) for (const [s, title] of list) {
    const keep = bySuffix(c, s), drops = byTitle(c, title);
    if (!drops.length) problems.push(`[${c}] não achei ${title}`);
    if (keep) for (const drop of drops) merges.push({ group: "B", keep, drop });
  }
  for (const [c, list] of Object.entries(C)) for (const [s, title] of list) {
    const entry = bySuffix(c, s);
    if (!entry) continue;
    if (byTitle(c, title).length) problems.push(`[${c}] "${title}" já existe; não renomear sem juntar`);
    else renames.push({ entry, title });
  }

  const count = (g: string) => merges.filter(m => m.group === g).length;
  const exclusives = all.filter(e => isEx(e) && e.consoleName !== "SMASH").length;
  const after = exclusives - count("A") - renames.length;
  const md = [`# Chronicles — segunda limpeza (${new Date().toISOString().slice(0, 10)})`, "",
    `Etiquetas "JP EXCLUSIVE": ${exclusives} hoje → ${after} depois.`, ""];
  const section = (title: string, head: string, rows: string[]) => md.push(`## ${title} (${rows.length})`, "", head, head.replace(/[^|]+/g, "---"), ...rows.sort(), "");
  section("A) Saíram fora do Japão: juntar na entrada internacional", "| Console | Fica | Entra (japonês) | Data JP |",
    merges.filter(m => m.group === "A").map(m => `| ${m.keep.consoleName} | ${m.keep.titleNtsc} | ${name(m.drop)} | ${m.drop.releaseDateJp ?? "-"} |`));
  section("C) Saíram fora do Japão e não tinham par: ganham o nome em inglês", "| Console | Nome japonês | Nome novo |",
    renames.map(r => `| ${r.entry.consoleName} | ${name(r.entry)} | ${r.title} |`));
  section("B) Só saíram no Japão, mas estavam repetidos: continua JP EXCLUSIVE", "| Console | Fica (JP EXCLUSIVE) | Repetido que sai |",
    merges.filter(m => m.group === "B").map(m => `| ${m.keep.consoleName} | ${name(m.keep)} | ${m.drop.titleNtsc} (${dates(m.drop)}) |`));
  section("D) Duas entradas do mesmo jogo: juntar", "| Console | Fica | Sai |",
    merges.filter(m => m.group === "D").map(m => `| ${m.keep.consoleName} | ${m.keep.titleNtsc} (${dates(m.keep)}) | ${m.drop.titleNtsc} (${dates(m.drop)}) |`));
  if (problems.length) md.push("## Avisos", "", ...problems.map(p => `- ${p}`), "");
  writeFileSync("docs/chronicles-juncao-manual.md", md.join("\n") + "\n", "utf8");

  console.log(`A: ${count("A")} | B: ${count("B")} | C: ${renames.length} | D: ${count("D")} | JP EXCLUSIVE ${exclusives} -> ${after}`);
  for (const p of problems) console.log("  aviso: " + p);
  if (!APPLY) { console.log("Simulação: nada foi alterado."); return; }

  mkdirSync("scratch", { recursive: true });
  const file = `scratch/backup-chronicles-manual-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(file, JSON.stringify({ merges, renames }, null, 2), "utf8");
  console.log(`Backup gravado em ${file}`);

  let ok = 0, fail = 0;
  for (const { group, keep, drop } of merges) {
    try {
      await db.$transaction(async tx => {
        // relê os dois: podem ter recebido outra junção nesta mesma execução
        const cur = await tx.chronicleEntry.findUniqueOrThrow({ where: { id: keep.id } });
        const old = await tx.chronicleEntry.findUniqueOrThrow({ where: { id: drop.id }, include });
        const fill = (a: string | null, ...b: (string | null)[]) => (!empty(a) ? a : b.find(v => !empty(v)) ?? a);
        const jp = group === "A";
        // data japonesa completa vale mais que só o ano
        const fullJp = (d: string | null) => /\d{4}\/\d{2}\/\d{2}/.test(d ?? "");
        await tx.chronicleEntry.update({
          where: { id: keep.id },
          data: {
            titleJp: jp && !empty(old.titleJp) ? old.titleJp : fill(cur.titleJp, old.titleJp),
            titleJpEn: fill(cur.titleJpEn, old.titleJpEn), titleJpPt: fill(cur.titleJpPt, old.titleJpPt),
            titlePal: group === "D" && drop.titleNtsc !== keep.titleNtsc && !/\(\d/.test(old.titleNtsc) ? fill(cur.titlePal, old.titlePal, old.titleNtsc) : fill(cur.titlePal, old.titlePal),
            releaseDateNtsc: fill(cur.releaseDateNtsc, old.releaseDateNtsc),
            releaseDateJp: jp && fullJp(old.releaseDateJp) && !fullJp(cur.releaseDateJp) ? old.releaseDateJp : fill(cur.releaseDateJp, old.releaseDateJp),
            releaseDatePal: fill(cur.releaseDatePal, old.releaseDatePal),
            wikiUrl: fill(cur.wikiUrl, jp ? null : old.wikiUrl),
            wikiUrlJp: fill(cur.wikiUrlJp, old.wikiUrlJp, jp ? old.wikiUrl : null),
            boxArtUrlJp: fill(cur.boxArtUrlJp, old.boxArtUrlJp, jp ? old.boxArtUrl : null),
            boxArtUrl: fill(cur.boxArtUrl, old.boxArtUrl),
          },
        });
        if (old.collectibleLinks.length) await tx.collectibleChronicleLink.createMany({ data: old.collectibleLinks.map(l => ({ collectibleId: l.collectibleId, chronicleEntryId: keep.id })), skipDuplicates: true });
        if (old.fighterLinks.length) await tx.fighterChronicleLink.createMany({ data: old.fighterLinks.map(l => ({ fighterId: l.fighterId, chronicleEntryId: keep.id, isDebut: l.isDebut, displayOrder: l.displayOrder })), skipDuplicates: true });
        await tx.chronicleEntry.delete({ where: { id: drop.id } });
      });
      ok++;
    } catch (e) { fail++; console.log(`  ! não juntou ${name(keep)} <- ${name(drop)}: ${(e as Error).message.split("\n").pop()}`); }
  }
  for (const { entry, title } of renames) {
    await db.chronicleEntry.update({
      where: { id: entry.id },
      data: { titleNtsc: title, wikiUrlJp: entry.wikiUrlJp ?? entry.wikiUrl, wikiUrl: entry.wikiUrlJp ? entry.wikiUrl : null },
    });
  }
  console.log(`Juntados: ${ok}. Falhas: ${fail}. Renomeados: ${renames.length}.`);
}
main().finally(() => db.$disconnect());
