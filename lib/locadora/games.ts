import dadosLocadora from "../../docs/antigravity/dados-locadora.json";
import {
  CONSOLE_KEYS,
  CONSOLE_REGISTRY,
  type ConsoleKey,
  type ConsoleSpec,
} from "./consoles";

export {
  CONSOLE_GRUPOS,
  CONSOLE_KEYS,
  CONSOLE_REGISTRY,
  getConsoleSpec,
  getGrupoForConsole,
  type ConsoleGrupo,
  type ConsoleGrupoInfo,
  type ConsoleKey,
  type ConsoleSpec,
  type ConsoleTipo,
  type ModeloAparelho,
} from "./consoles";

export type ConsoleMeta = ConsoleSpec;
export const CONSOLE_META: Record<ConsoleKey, ConsoleSpec> = CONSOLE_REGISTRY;

export interface LocadoraGame {
  id: string;
  title: string;
  japaneseOnly: boolean;
  titleJp: string | null;
  titlePal: string | null;
  releaseDateNtsc: string | null;
  releaseDateJp: string | null;
  releaseDatePal: string | null;
  wikiUrl: string | null;
  wikiUrlJp: string | null;
  coverUrl: string | null;
  coverLocalUrl: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  gameplayYoutubeId: string | null;
}

export type LocadoraCatalog = Record<ConsoleKey, LocadoraGame[]>;

const SSBWIKI_BASE = "https://www.ssbwiki.com";

/** Completa caminhos relativos da SmashWiki mantendo URLs absolutas inalteradas. */
export function normalizeWikiUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return `${SSBWIKI_BASE}${trimmed}`;
  return trimmed;
}

/** Valida IDs de vídeo do YouTube para o parâmetro ?demo= em desenvolvimento. */
export function sanitizeYoutubeId(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const trimmed = value.trim();
  return /^[A-Za-z0-9_-]{11}$/.test(trimmed) ? trimmed : null;
}

/** Gera link seguro de busca por longplay no YouTube quando o jogo ainda não tem vídeo cadastrado. */
export function buildYoutubeLongplayUrl(title: string, consoleLabel: string): string {
  const q = `${title} ${consoleLabel} longplay`.trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

function mapRawGame(raw: LocadoraGame): LocadoraGame {
  return {
    ...raw,
    wikiUrl: normalizeWikiUrl(raw.wikiUrl),
    wikiUrlJp: normalizeWikiUrl(raw.wikiUrlJp),
  };
}

/**
 * Lê os jogos de qualquer um dos 21 consoles atrás de uma função isolada
 * para facilitar a troca futura do JSON estático pelo banco de dados.
 */
export function getLocadoraGames(consoleName: ConsoleKey): LocadoraGame[] {
  const rawMap = dadosLocadora.consoles as Record<string, LocadoraGame[] | undefined>;
  const rawList = rawMap[consoleName];
  if (!rawList) return [];
  return rawList.map(mapRawGame);
}

export function getAllLocadoraCatalog(): LocadoraCatalog {
  const catalog = {} as LocadoraCatalog;
  for (const key of CONSOLE_KEYS) {
    catalog[key] = getLocadoraGames(key);
  }
  return catalog;
}
