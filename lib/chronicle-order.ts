/** Ordem dos jogos no Chronicles (regras puras, testadas em tests/chronicle-order.test.ts). */

export interface ReleaseEntry {
  id:              string;
  titleNtsc:       string;
  titleJpEn:       string | null;
  releaseDateNtsc: string | null;
  releaseDateJp:   string | null;
  releaseDatePal:  string | null;
}

/** Entradas sem lançamento internacional usam estes textos no lugar do título. */
export const isExclusiveEntry = (g: { titleNtsc: string }) => g.titleNtsc === "JP EXCLUSIVE" || g.titleNtsc === "PAL EXCLUSIVE";

/** As datas são texto livre ("1982", "1989/07/27", "10/1995Not released"); sem data vai para o fim. */
export function parseReleaseDate(d: string | null): number {
  if (!d || d === "—") return Infinity;
  const t = new Date(d).getTime();
  if (!isNaN(t)) return t;
  const m = d.match(/\d{4}/);
  return m ? new Date(`${m[0]}-01-01`).getTime() : Infinity;
}

export const earliestRelease = (g: ReleaseEntry) =>
  Math.min(parseReleaseDate(g.releaseDateNtsc), parseReleaseDate(g.releaseDateJp), parseReleaseDate(g.releaseDatePal));

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Ordena pela data mais antiga, mantendo lado a lado a versão internacional e a exclusiva que parece ser
 * o mesmo jogo (pelo título japonês traduzido).
 */
export function sortChronicle<T extends ReleaseEntry>(games: T[]): T[] {
  const exclusives = games.filter(isExclusiveEntry);
  const used = new Set<string>();
  const groups: T[][] = [];

  for (const intl of games.filter(g => !isExclusiveEntry(g))) {
    const key = normalize(intl.titleNtsc);
    const pair = exclusives.find(e => {
      if (used.has(e.id)) return false;
      const other = normalize(e.titleJpEn ?? "");
      return other.length > 3 && (other === key || other.includes(key) || key.includes(other));
    });
    if (pair) { used.add(pair.id); groups.push([intl, pair]); }
    else groups.push([intl]);
  }
  // exclusivos sem par ficam como grupo solo
  for (const e of exclusives) if (!used.has(e.id)) groups.push([e]);

  // dentro do grupo e entre grupos: data mais antiga primeiro
  for (const group of groups) group.sort((a, b) => earliestRelease(a) - earliestRelease(b));
  groups.sort((a, b) => {
    const minA = Math.min(...a.map(earliestRelease));
    const minB = Math.min(...b.map(earliestRelease));
    if (minA !== minB) return minA - minB;
    return (a[0]?.titleNtsc ?? "").localeCompare(b[0]?.titleNtsc ?? "");
  });
  return groups.flat();
}
