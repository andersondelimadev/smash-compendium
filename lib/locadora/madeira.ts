/**
 * Semente fixa documentada do sorteio da madeira da locadora.
 * Altere este número para gerar um novo arranjo determinístico de ripas, tábuas e nós.
 */
export const SEMENTE_MADEIRA_PADRAO = 20260604;

/** Distância mínima exigida entre os centros das janelas UV de peças vizinhas na textura mestra. */
export const MIN_NEIGHBOR_UV_DIST = 0.18;

/** Limites de variação natural de peça para peça (±5% luminosidade, ±3% matiz). */
export const MAX_LUM_SHIFT = 0.05;
export const MAX_HUE_SHIFT = 0.03;

/** Intervalo entre peças com nó raro (aprox. 1 a cada 15 a 20 peças, nunca em vizinhas). */
export const KNOT_MIN_GAP = 15;
export const KNOT_MAX_GAP = 20;

export interface JanelaMadeira {
  u0: number;
  v0: number;
  uSpan: number;
  vSpan: number;
  flipU: boolean;
  rotate180: boolean;
  lumShift: number;
  hueShift: number;
  grainStrength: number;
  hasKnot: boolean;
}

export interface RipaParedeSpec {
  x: number;
  width: number;
  gapAfter: number;
  depthOffset: number;
  tiltRad: number;
  janela: JanelaMadeira;
}

export interface TabuaPisoSpec {
  x: number;
  z: number;
  length: number;
  width: number;
  rowIndex: number;
  janela: JanelaMadeira;
}

export function createSeededRng(seed: number): () => number {
  let s = (seed | 0) ^ 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function janelasSobrepoem(a: JanelaMadeira, b: JanelaMadeira): boolean {
  const sepX = a.u0 + a.uSpan <= b.u0 + 1e-6 || b.u0 + b.uSpan <= a.u0 + 1e-6;
  const sepY = a.v0 + a.vSpan <= b.v0 + 1e-6 || b.v0 + b.vSpan <= a.v0 + 1e-6;
  return !sepX && !sepY;
}

export function distanciaCentroJanelas(a: JanelaMadeira, b: JanelaMadeira): number {
  const ax = a.u0 + a.uSpan / 2;
  const ay = a.v0 + a.vSpan / 2;
  const bx = b.u0 + b.uSpan / 2;
  const by = b.v0 + b.vSpan / 2;
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Sorteia janelas grandes e distintas da textura mestra para N peças vizinhas,
 * garantindo ausência de sobreposição entre vizinhas, distância mínima de centros,
 * limites de variação tonal e frequência de nós raros.
 */
export function sortearJanelasMadeira(
  count: number,
  seed = SEMENTE_MADEIRA_PADRAO,
  opts?: {
    uSpan?: number;
    vSpan?: number;
    prevWindow?: JanelaMadeira | null;
  },
): JanelaMadeira[] {
  const rng = createSeededRng(seed);
  const uSpan = Math.min(0.45, Math.max(0.06, opts?.uSpan ?? 0.14));
  const vSpan = Math.min(0.75, Math.max(0.15, opts?.vSpan ?? 0.42));
  const maxU = Math.max(0, 1 - uSpan);
  const maxV = Math.max(0, 1 - vSpan);

  const result: JanelaMadeira[] = [];
  let nextKnotAt = KNOT_MIN_GAP - 1 + Math.floor(rng() * (KNOT_MAX_GAP - KNOT_MIN_GAP + 1));

  for (let i = 0; i < count; i++) {
    const prev1 = i > 0 ? result[i - 1]! : opts?.prevWindow ?? null;
    const prev2 = i > 1 ? result[i - 2]! : null;

    let best: JanelaMadeira | null = null;
    for (let attempt = 0; attempt < 96; attempt++) {
      const u0 = rng() * maxU;
      const v0 = rng() * maxV;
      const candidate: JanelaMadeira = {
        u0,
        v0,
        uSpan,
        vSpan,
        flipU: rng() < 0.5,
        rotate180: rng() < 0.5,
        lumShift: (rng() * 2 - 1) * MAX_LUM_SHIFT,
        hueShift: (rng() * 2 - 1) * MAX_HUE_SHIFT,
        grainStrength: 0.85 + rng() * 0.3,
        hasKnot: false,
      };

      const hitsPrev1 =
        prev1 &&
        (janelasSobrepoem(candidate, prev1) ||
          distanciaCentroJanelas(candidate, prev1) < MIN_NEIGHBOR_UV_DIST);
      if (hitsPrev1) continue;

      // Nos primeiros 48 tries evita também sobrepor com i - 2
      if (attempt < 48 && prev2 && janelasSobrepoem(candidate, prev2)) continue;

      best = candidate;
      break;
    }

    if (!best) {
      // Fallback determinístico em quadrante oposto ao da vizinha anterior
      const oppU = prev1 && prev1.u0 < maxU / 2 ? maxU : 0;
      const oppV = prev1 && prev1.v0 < maxV / 2 ? maxV : 0;
      best = {
        u0: oppU,
        v0: oppV,
        uSpan,
        vSpan,
        flipU: rng() < 0.5,
        rotate180: rng() < 0.5,
        lumShift: (rng() * 2 - 1) * MAX_LUM_SHIFT,
        hueShift: (rng() * 2 - 1) * MAX_HUE_SHIFT,
        grainStrength: 0.85 + rng() * 0.3,
        hasKnot: false,
      };
    }

    if (i >= nextKnotAt && !(prev1?.hasKnot)) {
      best.hasKnot = true;
      nextKnotAt = i + KNOT_MIN_GAP + Math.floor(rng() * (KNOT_MAX_GAP - KNOT_MIN_GAP + 1));
    }

    result.push(best);
  }

  return result;
}

/**
 * Gera o layout das ripas caneladas da parede (40–55 visíveis na câmera de entrada,
 * largura proporcional a 6–9 cm, folgas ±15%, profundidade ±2 mm e prumo ±0,2°).
 */
export function gerarLayoutRipasParede(
  totalWidth = 18,
  seed = SEMENTE_MADEIRA_PADRAO,
): RipaParedeSpec[] {
  const rng = createSeededRng(seed + 17);
  const raw: Array<Omit<RipaParedeSpec, "janela">> = [];

  let cursor = -totalWidth / 2;
  while (cursor < totalWidth / 2 - 0.14) {
    // Largura proporcional a 6..9 cm (0.20..0.275 un.) e folga ~0.042 ± 15%
    const width = 0.20 + rng() * 0.075;
    const gapAfter = 0.036 + rng() * 0.013;
    const depthOffset = (rng() * 2 - 1) * 0.006;
    const tiltRad = (rng() * 2 - 1) * ((0.2 * Math.PI) / 180);
    raw.push({
      x: cursor + width / 2,
      width,
      gapAfter,
      depthOffset,
      tiltRad,
    });
    cursor += width + gapAfter;
  }

  const janelas = sortearJanelasMadeira(raw.length, seed, {
    uSpan: 0.13,
    vSpan: 0.48,
  });

  return raw.map((item, idx) => ({
    ...item,
    janela: janelas[idx]!,
  }));
}

/**
 * Gera tábuas de piso com larguras variadas (12–18 cm proporcionais)
 * e comprimentos alternados em paginação de tijolinho (juntas desalinhadas).
 */
export function gerarLayoutTabuasPiso(
  width = 24,
  depth = 18,
  seed = SEMENTE_MADEIRA_PADRAO + 101,
): TabuaPisoSpec[] {
  const rng = createSeededRng(seed + 31);
  const raw: Array<Omit<TabuaPisoSpec, "janela">> = [];

  let zCursor = -depth / 2;
  let rowIndex = 0;
  while (zCursor < depth / 2 - 0.2) {
    const rowWidth = Math.min(0.42 + rng() * 0.18, depth / 2 - zCursor);
    const zCenter = zCursor + rowWidth / 2;

    // Deslocamento inicial alternado por fileira (tijolinho)
    const staggerPhase = ((rowIndex * 0.43 + rng() * 0.18) % 1) * 3.8;
    let xCursor = -width / 2 - staggerPhase;

    while (xCursor < width / 2) {
      const targetLen = 3.2 + rng() * 2.4;
      const startX = Math.max(-width / 2, xCursor);
      const endX = Math.min(width / 2, xCursor + targetLen);
      const actualLen = endX - startX;
      if (actualLen > 0.35) {
        raw.push({
          x: (startX + endX) / 2,
          z: zCenter,
          length: actualLen,
          width: rowWidth,
          rowIndex,
        });
      }
      xCursor += targetLen;
    }

    zCursor += rowWidth;
    rowIndex++;
  }

  const janelas = sortearJanelasMadeira(raw.length, seed + 53, {
    uSpan: 0.16,
    vSpan: 0.44,
  });

  return raw.map((item, idx) => ({
    ...item,
    janela: janelas[idx]!,
  }));
}
