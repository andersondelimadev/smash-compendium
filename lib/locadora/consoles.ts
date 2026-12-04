import dadosLocadora from "../../docs/antigravity/dados-locadora.json";

export const MIN_COVER_ASPECT = 0.5;
export const MAX_COVER_ASPECT = 1.8;

export type ConsoleKey =
  | "Game & Watch"
  | "Nintendo Entertainment System"
  | "Famicom Disk System"
  | "Game Boy"
  | "Game Boy Color"
  | "Super Nintendo Entertainment System"
  | "Virtual Boy"
  | "Nintendo 64"
  | "Game Boy Advance"
  | "Nintendo GameCube"
  | "Nintendo DS"
  | "Wii"
  | "Nintendo 3DS"
  | "Wii U"
  | "Nintendo Switch"
  | "PlayStation 1"
  | "PlayStation 2"
  | "PlayStation Portable"
  | "PlayStation 3"
  | "PlayStation 4"
  | "Xbox 360";

export type ConsoleTipo = "mesa" | "portatil";
export type ConsoleGrupo = "nintendo_mesa" | "portateis" | "playstation_xbox";
export type ModeloAparelho = "snes" | "n64" | "generico" | "portatil";

export interface ConsoleSpec {
  id: ConsoleKey;
  label: string;
  shortName: string;
  tipo: ConsoleTipo;
  grupo: ConsoleGrupo;
  modeloAparelho: ModeloAparelho;
  neonColor: string;
  accentHex: number;
  logoPath: string | null;
  /** Razão padrão largura ÷ altura calculada pela mediana das capas reais deste console. */
  defaultAspect: number;
  /** Altura padrão da caixa na cena 3D (unidades de mundo). */
  boxHeight: number;
  /** Espessura (profundidade) da caixa documentada por console. */
  boxDepth: number;
}

export interface ConsoleGrupoInfo {
  id: ConsoleGrupo;
  label: string;
  shortLabel: string;
  consoles: readonly ConsoleKey[];
}

export const CONSOLE_KEYS: readonly ConsoleKey[] = [
  "Game & Watch",
  "Nintendo Entertainment System",
  "Famicom Disk System",
  "Game Boy",
  "Game Boy Color",
  "Super Nintendo Entertainment System",
  "Virtual Boy",
  "Nintendo 64",
  "Game Boy Advance",
  "Nintendo GameCube",
  "Nintendo DS",
  "Wii",
  "Nintendo 3DS",
  "Wii U",
  "Nintendo Switch",
  "PlayStation 1",
  "PlayStation 2",
  "PlayStation Portable",
  "PlayStation 3",
  "PlayStation 4",
  "Xbox 360",
] as const;

export const CONSOLE_GRUPOS: readonly ConsoleGrupoInfo[] = [
  {
    id: "nintendo_mesa",
    label: "Nintendo Mesa",
    shortLabel: "Mesa",
    consoles: [
      "Nintendo Entertainment System",
      "Famicom Disk System",
      "Super Nintendo Entertainment System",
      "Nintendo 64",
      "Nintendo GameCube",
      "Wii",
      "Wii U",
      "Nintendo Switch",
    ],
  },
  {
    id: "portateis",
    label: "Portáteis",
    shortLabel: "Portáteis",
    consoles: [
      "Game & Watch",
      "Game Boy",
      "Virtual Boy",
      "Game Boy Color",
      "Game Boy Advance",
      "Nintendo DS",
      "PlayStation Portable",
      "Nintendo 3DS",
    ],
  },
  {
    id: "playstation_xbox",
    label: "PlayStation & Xbox",
    shortLabel: "PS / Xbox",
    consoles: [
      "PlayStation 1",
      "PlayStation 2",
      "Xbox 360",
      "PlayStation 3",
      "PlayStation 4",
    ],
  },
] as const;

/**
 * Calcula a mediana da razão (largura ÷ altura) das capas válidas no intervalo [0.5, 1.8].
 * Usada para definir a proporção padrão de caixas genéricas e logotipos de cada console.
 */
export function calcularMedianaRazaoCapas(
  games: ReadonlyArray<{ coverWidth?: number | null; coverHeight?: number | null }>,
  fallback = 1.0,
): number {
  const ratios = games
    .filter(
      (g): g is { coverWidth: number; coverHeight: number } =>
        Boolean(g.coverWidth && g.coverHeight && g.coverWidth > 0 && g.coverHeight > 0),
    )
    .map((g) => g.coverWidth / g.coverHeight)
    .filter((r) => r >= MIN_COVER_ASPECT && r <= MAX_COVER_ASPECT)
    .sort((a, b) => a - b);

  if (ratios.length === 0) return fallback;
  const mid = Math.floor(ratios.length / 2);
  if (ratios.length % 2 === 1) {
    return Number(ratios[mid]!.toFixed(2));
  }
  return Number((((ratios[mid - 1]! + ratios[mid]!) / 2)).toFixed(2));
}

function medianForConsole(key: ConsoleKey, fallback: number): number {
  const list = (
    dadosLocadora.consoles as Record<
      string,
      Array<{ coverWidth?: number | null; coverHeight?: number | null }>
    >
  )[key];
  return list ? calcularMedianaRazaoCapas(list, fallback) : fallback;
}

const BOX_H = 0.56;

export const CONSOLE_REGISTRY: Record<ConsoleKey, ConsoleSpec> = {
  "Game & Watch": {
    id: "Game & Watch",
    label: "Game & Watch",
    shortName: "G&W",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#e8a020",
    accentHex: 0xe8a020,
    logoPath: null,
    defaultAspect: medianForConsole("Game & Watch", 1.33),
    boxHeight: BOX_H,
    boxDepth: 0.06, // caixinha fina retrô
  },
  "Nintendo Entertainment System": {
    id: "Nintendo Entertainment System",
    label: "NES",
    shortName: "NES",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "generico",
    neonColor: "#ef4444",
    accentHex: 0xef4444,
    logoPath: "/assets/consoles/nes.svg",
    defaultAspect: medianForConsole("Nintendo Entertainment System", 0.71),
    boxHeight: BOX_H,
    boxDepth: 0.11, // caixa de papelão clássica (~1/5 da altura)
  },
  "Famicom Disk System": {
    id: "Famicom Disk System",
    label: "Famicom Disk",
    shortName: "FDS",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "generico",
    neonColor: "#f59e0b",
    accentHex: 0xf59e0b,
    logoPath: "/assets/consoles/famicom.svg",
    defaultAspect: medianForConsole("Famicom Disk System", 0.98),
    boxHeight: BOX_H,
    boxDepth: 0.06, // estojo acrílico de disquete
  },
  "Game Boy": {
    id: "Game Boy",
    label: "Game Boy",
    shortName: "GB",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#84cc16",
    accentHex: 0x84cc16,
    logoPath: "/assets/consoles/gb.svg",
    defaultAspect: medianForConsole("Game Boy", 1.0),
    boxHeight: BOX_H,
    boxDepth: 0.1,
  },
  "Game Boy Color": {
    id: "Game Boy Color",
    label: "Game Boy Color",
    shortName: "GBC",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#a855f7",
    accentHex: 0xa855f7,
    logoPath: "/assets/consoles/gbc.svg",
    defaultAspect: medianForConsole("Game Boy Color", 1.0),
    boxHeight: BOX_H,
    boxDepth: 0.1,
  },
  "Super Nintendo Entertainment System": {
    id: "Super Nintendo Entertainment System",
    label: "Super Nintendo",
    shortName: "SNES",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "snes",
    neonColor: "#e8a020",
    accentHex: 0xe8a020,
    logoPath: "/assets/consoles/snes.svg",
    defaultAspect: medianForConsole("Super Nintendo Entertainment System", 1.37),
    boxHeight: BOX_H,
    boxDepth: 0.11,
  },
  "Virtual Boy": {
    id: "Virtual Boy",
    label: "Virtual Boy",
    shortName: "VB",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#dc2626",
    accentHex: 0xdc2626,
    logoPath: "/assets/consoles/virtualboy.svg",
    defaultAspect: medianForConsole("Virtual Boy", 1.0),
    boxHeight: BOX_H,
    boxDepth: 0.11,
  },
  "Nintendo 64": {
    id: "Nintendo 64",
    label: "Nintendo 64",
    shortName: "N64",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "n64",
    neonColor: "#5b8dd9",
    accentHex: 0x5b8dd9,
    logoPath: "/assets/consoles/n64.svg",
    defaultAspect: medianForConsole("Nintendo 64", 1.43),
    boxHeight: BOX_H,
    boxDepth: 0.11,
  },
  "Game Boy Advance": {
    id: "Game Boy Advance",
    label: "Game Boy Advance",
    shortName: "GBA",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#818cf8",
    accentHex: 0x818cf8,
    logoPath: "/assets/consoles/gba-letras.svg",
    defaultAspect: medianForConsole("Game Boy Advance", 1.0),
    boxHeight: BOX_H,
    boxDepth: 0.1,
  },
  "Nintendo GameCube": {
    id: "Nintendo GameCube",
    label: "GameCube",
    shortName: "GCN",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "generico",
    neonColor: "#7c3aed",
    accentHex: 0x7c3aed,
    logoPath: "/assets/consoles/gcn.svg",
    defaultAspect: medianForConsole("Nintendo GameCube", 0.71),
    boxHeight: BOX_H,
    boxDepth: 0.075, // estojo DVD plástico fino
  },
  "Nintendo DS": {
    id: "Nintendo DS",
    label: "Nintendo DS",
    shortName: "NDS",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#38bdf8",
    accentHex: 0x38bdf8,
    logoPath: "/assets/consoles/ds.svg",
    defaultAspect: medianForConsole("Nintendo DS", 1.11),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  Wii: {
    id: "Wii",
    label: "Wii",
    shortName: "Wii",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "generico",
    neonColor: "#38bdf8",
    accentHex: 0x38bdf8,
    logoPath: "/assets/consoles/wii.svg",
    defaultAspect: medianForConsole("Wii", 0.71),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  "Nintendo 3DS": {
    id: "Nintendo 3DS",
    label: "Nintendo 3DS",
    shortName: "3DS",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#f43f5e",
    accentHex: 0xf43f5e,
    logoPath: "/assets/consoles/3ds.svg",
    defaultAspect: medianForConsole("Nintendo 3DS", 1.1),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  "Wii U": {
    id: "Wii U",
    label: "Wii U",
    shortName: "Wii U",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "generico",
    neonColor: "#06b6d4",
    accentHex: 0x06b6d4,
    logoPath: "/assets/consoles/wiiu.svg",
    defaultAspect: medianForConsole("Wii U", 0.71),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  "Nintendo Switch": {
    id: "Nintendo Switch",
    label: "Nintendo Switch",
    shortName: "Switch",
    tipo: "mesa",
    grupo: "nintendo_mesa",
    modeloAparelho: "generico",
    neonColor: "#e11d48",
    accentHex: 0xe11d48,
    logoPath: "/assets/consoles/switch.svg",
    defaultAspect: medianForConsole("Nintendo Switch", 0.73),
    boxHeight: BOX_H,
    boxDepth: 0.06, // estojo fino Switch
  },
  "PlayStation 1": {
    id: "PlayStation 1",
    label: "PlayStation 1",
    shortName: "PS1",
    tipo: "mesa",
    grupo: "playstation_xbox",
    modeloAparelho: "generico",
    neonColor: "#94a3b8",
    accentHex: 0x94a3b8,
    logoPath: "/assets/consoles/ps1.svg?v=2",
    defaultAspect: medianForConsole("PlayStation 1", 1.0),
    boxHeight: BOX_H,
    boxDepth: 0.06, // jewel case CD
  },
  "PlayStation 2": {
    id: "PlayStation 2",
    label: "PlayStation 2",
    shortName: "PS2",
    tipo: "mesa",
    grupo: "playstation_xbox",
    modeloAparelho: "generico",
    neonColor: "#3b82f6",
    accentHex: 0x3b82f6,
    logoPath: "/assets/consoles/ps2.svg",
    defaultAspect: medianForConsole("PlayStation 2", 0.71),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  "PlayStation Portable": {
    id: "PlayStation Portable",
    label: "PSP",
    shortName: "PSP",
    tipo: "portatil",
    grupo: "portateis",
    modeloAparelho: "portatil",
    neonColor: "#a3e635",
    accentHex: 0xa3e635,
    logoPath: "/assets/consoles/psp.svg",
    defaultAspect: medianForConsole("PlayStation Portable", 0.58),
    boxHeight: BOX_H,
    boxDepth: 0.07,
  },
  "PlayStation 3": {
    id: "PlayStation 3",
    label: "PlayStation 3",
    shortName: "PS3",
    tipo: "mesa",
    grupo: "playstation_xbox",
    modeloAparelho: "generico",
    neonColor: "#60a5fa",
    accentHex: 0x60a5fa,
    logoPath: "/assets/consoles/ps3.svg",
    defaultAspect: medianForConsole("PlayStation 3", 0.87),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  "PlayStation 4": {
    id: "PlayStation 4",
    label: "PlayStation 4",
    shortName: "PS4",
    tipo: "mesa",
    grupo: "playstation_xbox",
    modeloAparelho: "generico",
    neonColor: "#2563eb",
    accentHex: 0x2563eb,
    logoPath: "/assets/consoles/ps4.svg",
    defaultAspect: medianForConsole("PlayStation 4", 0.8),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
  "Xbox 360": {
    id: "Xbox 360",
    label: "Xbox 360",
    shortName: "X360",
    tipo: "mesa",
    grupo: "playstation_xbox",
    modeloAparelho: "generico",
    neonColor: "#22c55e",
    accentHex: 0x22c55e,
    logoPath: null,
    defaultAspect: medianForConsole("Xbox 360", 0.7),
    boxHeight: BOX_H,
    boxDepth: 0.075,
  },
};

export function getConsoleSpec(key: ConsoleKey): ConsoleSpec {
  return CONSOLE_REGISTRY[key];
}

export function getGrupoForConsole(key: ConsoleKey): ConsoleGrupo {
  return CONSOLE_REGISTRY[key].grupo;
}

export interface TextoRolos {
  esquerdaTitulo: string;
  esquerdaSubtitulo: string;
  direitaTitulo: string;
  direitaSubtitulo: string;
}

const GRUPO_TITULO: Record<ConsoleGrupo, string> = {
  nintendo_mesa: "NINTENDO DE MESA",
  portateis: "PORTÁTEIS",
  playstation_xbox: "PLAYSTATION E XBOX",
};

/**
 * Formata os textos dos dois rolos decorativos kakejiku para o console ativo:
 * esquerdo = nome do console + família; direito = contagem de jogos + período de anos.
 */
export function formatarTextoRolos(
  consoleKey: ConsoleKey,
  games: ReadonlyArray<{
    releaseDateNtsc?: string | null;
    releaseDateJp?: string | null;
    releaseDatePal?: string | null;
  }>,
): TextoRolos {
  const spec = CONSOLE_REGISTRY[consoleKey];
  let minYear = Infinity;
  let maxYear = -Infinity;

  for (const g of games) {
    for (const raw of [g.releaseDateNtsc, g.releaseDateJp, g.releaseDatePal]) {
      if (!raw) continue;
      const m = raw.match(/\b(19\d{2}|20\d{2})\b/);
      if (m?.[1]) {
        const y = Number(m[1]);
        if (y < minYear) minYear = y;
        if (y > maxYear) maxYear = y;
      }
    }
  }

  const periodo =
    Number.isFinite(minYear) && Number.isFinite(maxYear)
      ? minYear === maxYear
        ? `${minYear}`
        : `${minYear}–${maxYear}`
      : "PERÍODO N/D";

  return {
    esquerdaTitulo: spec.label,
    esquerdaSubtitulo: GRUPO_TITULO[spec.grupo],
    direitaTitulo: `${games.length} ${games.length === 1 ? "JOGO" : "JOGOS"}`,
    direitaSubtitulo: periodo,
  };
}
