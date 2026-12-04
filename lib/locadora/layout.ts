import {
  CONSOLE_REGISTRY,
  MAX_COVER_ASPECT,
  MIN_COVER_ASPECT,
  type ConsoleKey,
} from "./consoles";
import type { FaseLocadora } from "./estado";

export const SHELF_ROWS = 3;

export { MAX_COVER_ASPECT, MIN_COVER_ASPECT };

export const BOX_HORIZONTAL_GAP = 0.1;
export const SHELF_ROW_BASE_Y: readonly [number, number, number] = [1.62, 0.93, 0.24];

/** Nicho central do móvel baixo de madeira (os jogos deslizam dentro desta janela). */
export const SHELF_BAY_MIN_X = -3.45;
export const SHELF_BAY_MAX_X = 0.95;
export const SHELF_BAY_CENTER_X = (SHELF_BAY_MIN_X + SHELF_BAY_MAX_X) / 2; // -1.25

export const SHELF_WALL_Z = -3.6;
export const SHELF_BOX_Z = -3.12;

/** TV grande 16:9 no nicho direito do móvel e console logo à frente. */
export const TV_SCREEN_WIDTH = 3.2;
export const TV_SCREEN_HEIGHT = 1.8; // 16:9 exato
export const TV_SCREEN_CENTER: readonly [number, number, number] = [2.95, 1.32, -2.55];
export const CONSOLE_SLOT_POS: readonly [number, number, number] = [2.95, 0.34, -1.85];

/** Prateleira de consoles acima da estante de jogos e TV, visível já no primeiro quadro. */
export const CONSOLE_SHELF_Y = 2.86;
export const CONSOLE_SHELF_Z = -3.14;
export const CONSOLE_SHELF_WIDTH_DESKTOP = 9.4;
export const CONSOLE_SHELF_WIDTH_MOBILE = 5.2;
export const CONSOLE_SHELF_CENTER_X = 0;

/** Mesa baixa no primeiro plano (tapete creme + borda de pedra) onde pousa a caixa selecionada. */
export const TABLE_CENTER: readonly [number, number, number] = [0, 0.24, 1.85];
export const HAND_BOX_TABLE_POS: readonly [number, number, number] = [0, 0.74, 1.65];

export const CAMERA_FOV_DEG = 48;

export type CoverFitMode = "exact" | "contain" | "generic";

export interface BoxDimensions {
  width: number;
  height: number;
  depth: number;
  aspect: number;
  fitMode: CoverFitMode;
  rawRatio: number | null;
}

export interface CoverSizeInput {
  coverWidth?: number | null;
  coverHeight?: number | null;
}

export interface DateSearchInput {
  title: string;
  titleJp?: string | null;
  releaseDateNtsc?: string | null;
  releaseDateJp?: string | null;
  releaseDatePal?: string | null;
}

export interface BoxSlot {
  index: number;
  col: number;
  row: number;
  x: number;
  y: number;
  z: number;
  baseY: number;
  width: number;
  height: number;
  depth: number;
  aspect: number;
  fitMode: CoverFitMode;
}

export interface ShelfLayout {
  slots: BoxSlot[];
  rows: number;
  cols: number;
  minScrollX: number;
  maxScrollX: number;
  centerX: number;
  totalWidth: number;
}

export interface PoseCamera {
  position: [number, number, number];
  target: [number, number, number];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Calcula largura, altura, profundidade e modo de ajuste da capa a partir das dimensões
 * reais da imagem. Razões fora de [0.5, 1.8] usam a mediana padrão do console em `CONSOLE_REGISTRY`.
 */
export function calcularDimensoesCaixa(
  coverWidth: number | null | undefined,
  coverHeight: number | null | undefined,
  consoleKey: ConsoleKey,
): BoxDimensions {
  const spec = CONSOLE_REGISTRY[consoleKey];

  if (coverWidth && coverHeight && coverWidth > 0 && coverHeight > 0) {
    const rawRatio = coverWidth / coverHeight;
    if (rawRatio >= MIN_COVER_ASPECT && rawRatio <= MAX_COVER_ASPECT) {
      return {
        width: spec.boxHeight * rawRatio,
        height: spec.boxHeight,
        depth: spec.boxDepth,
        aspect: rawRatio,
        fitMode: "exact",
        rawRatio,
      };
    }
    return {
      width: spec.boxHeight * spec.defaultAspect,
      height: spec.boxHeight,
      depth: spec.boxDepth,
      aspect: spec.defaultAspect,
      fitMode: "contain",
      rawRatio,
    };
  }

  return {
    width: spec.boxHeight * spec.defaultAspect,
    height: spec.boxHeight,
    depth: spec.boxDepth,
    aspect: spec.defaultAspect,
    fitMode: "generic",
    rawRatio: null,
  };
}

/**
 * Calcula a grade da prateleira preenchendo coluna por coluna (topo → meio → baixo),
 * alinhando todas as caixas pela base de cada fileira e respeitando a largura real de cada capa.
 */
export function calcularLayoutPrateleira(
  gamesOrCount: ReadonlyArray<CoverSizeInput> | number,
  consoleKey: ConsoleKey = "Super Nintendo Entertainment System",
): ShelfLayout {
  const items: ReadonlyArray<CoverSizeInput> =
    typeof gamesOrCount === "number"
      ? Array.from({ length: Math.max(0, gamesOrCount) }, () => ({}))
      : gamesOrCount;

  if (items.length === 0) {
    return {
      slots: [],
      rows: SHELF_ROWS,
      cols: 0,
      minScrollX: 0,
      maxScrollX: 0,
      centerX: 0,
      totalWidth: 0,
    };
  }

  const cols = Math.ceil(items.length / SHELF_ROWS);
  const dimsList = items.map((item) =>
    calcularDimensoesCaixa(item.coverWidth, item.coverHeight, consoleKey),
  );

  const colWidths: number[] = [];
  for (let c = 0; c < cols; c++) {
    let maxW = 0;
    for (let r = 0; r < SHELF_ROWS; r++) {
      const idx = c * SHELF_ROWS + r;
      const d = dimsList[idx];
      if (d && d.width > maxW) maxW = d.width;
    }
    colWidths.push(maxW);
  }

  const totalWidth =
    colWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, cols - 1) * BOX_HORIZONTAL_GAP;

  const colCenterXs: number[] = [];
  let cursorLeft = -totalWidth / 2;
  for (let c = 0; c < cols; c++) {
    const w = colWidths[c]!;
    colCenterXs.push(cursorLeft + w / 2);
    cursorLeft += w + BOX_HORIZONTAL_GAP;
  }

  const slots: BoxSlot[] = [];
  for (let i = 0; i < items.length; i++) {
    const col = Math.floor(i / SHELF_ROWS);
    const row = i % SHELF_ROWS;
    const dims = dimsList[i]!;
    const baseY = SHELF_ROW_BASE_Y[row as 0 | 1 | 2];
    const x = colCenterXs[col]!;
    const y = baseY + dims.height / 2;

    slots.push({
      index: i,
      col,
      row,
      x,
      y,
      z: SHELF_BOX_Z,
      baseY,
      width: dims.width,
      height: dims.height,
      depth: dims.depth,
      aspect: dims.aspect,
      fitMode: dims.fitMode,
    });
  }

  const firstColCenter = colCenterXs[0] ?? 0;
  const lastColCenter = colCenterXs[cols - 1] ?? 0;

  return {
    slots,
    rows: SHELF_ROWS,
    cols,
    minScrollX: firstColCenter,
    maxScrollX: lastColCenter,
    centerX: 0,
    totalWidth,
  };
}

/**
 * Retorna os índices das caixas visíveis dentro da janela horizontal ao redor de scrollX,
 * mantendo o orçamento de memória de GPU limitado (≤ 64 MB mesmo em consoles com 129 jogos).
 */
export function calcularIndicesVisiveis(
  slots: readonly BoxSlot[],
  scrollX: number,
  halfWindow = 2.85,
): number[] {
  const minX = scrollX - halfWindow;
  const maxX = scrollX + halfWindow;
  const result: number[] = [];

  for (const slot of slots) {
    if (slot.x + slot.width / 2 >= minX && slot.x - slot.width / 2 <= maxX) {
      result.push(slot.index);
    }
  }
  return result;
}

/** Extrai o ano mais antigo (4 dígitos) apenas para agrupar botões de década na prateleira. */
export function extrairAnoJogo(game: Pick<DateSearchInput, "releaseDateNtsc" | "releaseDateJp" | "releaseDatePal">): number | null {
  const years: number[] = [];
  for (const raw of [game.releaseDateNtsc, game.releaseDateJp, game.releaseDatePal]) {
    if (!raw) continue;
    const match = raw.match(/\b(19\d{2}|20\d{2})\b/);
    if (match?.[1]) {
      years.push(Number(match[1]));
    }
  }
  if (years.length === 0) return null;
  return Math.min(...years);
}

/** Lista as décadas presentes em um console (ex.: [1990, 2000]) em ordem crescente. */
export function extrairDecadasDisponiveis(
  games: ReadonlyArray<Pick<DateSearchInput, "releaseDateNtsc" | "releaseDateJp" | "releaseDatePal">>,
): number[] {
  const set = new Set<number>();
  for (const g of games) {
    const ano = extrairAnoJogo(g);
    if (ano !== null) {
      set.add(Math.floor(ano / 10) * 10);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

/** Encontra o índice do primeiro jogo de uma década na ordem já ordenada da prateleira. */
export function encontrarIndicePorDecada(
  games: ReadonlyArray<Pick<DateSearchInput, "releaseDateNtsc" | "releaseDateJp" | "releaseDatePal">>,
  decada: number,
): number {
  return games.findIndex((g) => {
    const ano = extrairAnoJogo(g);
    return ano !== null && Math.floor(ano / 10) * 10 === decada;
  });
}

/** Busca o primeiro índice correspondente ao termo digitado (título ocidental ou japonês). */
export function buscarIndicePorTitulo(
  games: ReadonlyArray<Pick<DateSearchInput, "title" | "titleJp">>,
  termo: string,
): number {
  const q = termo.trim().toLowerCase();
  if (!q) return -1;
  return games.findIndex(
    (g) =>
      g.title.toLowerCase().includes(q) ||
      (g.titleJp?.toLowerCase().includes(q) ?? false),
  );
}

/**
 * Calcula a distância da câmera na TV ligada para que a tela 16:9 ocupe
 * pelo menos 60% da largura em desktop (1280x800) e 90% no celular (390x844).
 */
export function calcularFracaoLarguraTv(aspect: number): {
  distance: number;
  widthFraction: number;
  heightFraction: number;
} {
  const safeAspect = clamp(aspect, 0.35, 2.5);
  const targetWidthFraction = safeAspect < 1 ? 0.94 : 0.72;
  const tanHalfFov = Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);
  const distance = TV_SCREEN_WIDTH / (2 * targetWidthFraction * tanHalfFov * safeAspect);

  const visibleHeight = 2 * distance * tanHalfFov;
  const visibleWidth = visibleHeight * safeAspect;

  return {
    distance,
    widthFraction: TV_SCREEN_WIDTH / visibleWidth,
    heightFraction: TV_SCREEN_HEIGHT / visibleHeight,
  };
}

/**
 * Calcula posição e alvo da câmera para cada estado da sala japonesa.
 */
export function calcularPoseCamera(
  fase: FaseLocadora,
  _consoleAtivo: ConsoleKey | null,
  _scrollX: number,
  _slotSelecionado?: BoxSlot | null,
  aspect = 1.6,
): PoseCamera {
  const shelfMidY = SHELF_ROW_BASE_Y[1] + 0.28;
  const safeAspect = clamp(aspect, 0.35, 2.5);

  switch (fase) {
    case "entrada": {
      const pullBack =
        safeAspect < 1
          ? 3.5
          : safeAspect < 1.58
            ? clamp((1.58 / safeAspect - 1) * 8.2, 0, 3.2)
            : 0;
      return {
        position: [0, 2.7, 6.2 + pullBack],
        target: [0, 2.4, -2.5],
      };
    }

    case "prateleira": {
      const distZ = safeAspect < 1 ? 1.95 : 0.45;
      return {
        position: [SHELF_BAY_CENTER_X, shelfMidY + 0.08, distZ],
        target: [SHELF_BAY_CENTER_X, shelfMidY, SHELF_BOX_Z],
      };
    }

    case "caixa_na_mao": {
      const offsetX = safeAspect >= 1 ? 0.36 : 0;
      const distZ = safeAspect < 1 ? 3.55 : 3.05;
      return {
        position: [offsetX, 1.38, distZ],
        target: [safeAspect >= 1 ? 0.08 : 0, 0.7, HAND_BOX_TABLE_POS[2]],
      };
    }

    case "inserindo":
      return {
        position: [2.05, 1.55, 0.75],
        target: [TV_SCREEN_CENTER[0], 0.95, -2.35],
      };

    case "tv_ligada": {
      const { distance } = calcularFracaoLarguraTv(safeAspect);
      return {
        position: [TV_SCREEN_CENTER[0], TV_SCREEN_CENTER[1], TV_SCREEN_CENTER[2] + distance],
        target: [TV_SCREEN_CENTER[0], TV_SCREEN_CENTER[1], TV_SCREEN_CENTER[2]],
      };
    }

    case "devolvendo":
      return {
        position: [SHELF_BAY_CENTER_X, shelfMidY + 0.14, 0.95],
        target: [SHELF_BAY_CENTER_X, shelfMidY, SHELF_BOX_Z],
      };
  }
}
