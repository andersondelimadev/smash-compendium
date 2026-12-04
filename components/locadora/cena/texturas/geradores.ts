import * as THREE from "three";
import { SEMENTE_MADEIRA_PADRAO, type JanelaMadeira } from "@/lib/locadora/madeira";
import { dimensoesTexturaMadeira, type QualidadeConfig, type TomMadeira } from "@/lib/locadora/qualidade";

export type WoodMaterial =
  | THREE.MeshPhysicalMaterial
  | THREE.MeshStandardMaterial
  | THREE.MeshLambertMaterial;

export interface WoodMaterialMaps {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
  dispose: () => void;
}

export interface CaneWebbingTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture | null;
  dispose: () => void;
}

interface WoodPaletteSpec {
  dark: [number, number, number];
  mid: [number, number, number];
  light: [number, number, number];
  vein: [number, number, number];
}

// Mel carvalho/freijó: albedo médio por volta de #c8934f (200, 147, 79), baixo contraste
const WOOD_PALETTES: Record<TomMadeira, WoodPaletteSpec> = {
  escuro: {
    dark: [54, 34, 21],
    mid: [72, 46, 29],
    light: [92, 61, 39],
    vein: [38, 23, 14],
  },
  mel: {
    dark: [185, 128, 63], // #b9803f
    mid: [200, 147, 79], // #c8934f
    light: [217, 169, 103], // #d9a967
    vein: [143, 91, 42], // #8f5b2a
  },
};

function hash2dTile(ix: number, iy: number, periodX: number, periodY: number): number {
  const px = ((ix % periodX) + periodX) % periodX;
  const py = ((iy % periodY) + periodY) % periodY;
  let h = (px * 374761393 + py * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function tileableNoise(u: number, v: number, freqX: number, freqY: number): number {
  const fx = u * freqX;
  const fy = v * freqY;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const n00 = hash2dTile(ix, iy, freqX, freqY);
  const n10 = hash2dTile(ix + 1, iy, freqX, freqY);
  const n01 = hash2dTile(ix, iy + 1, freqX, freqY);
  const n11 = hash2dTile(ix + 1, iy + 1, freqX, freqY);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/** Ruído de baixa frequência sem repetição vertical para tábuas longas (eixo longo em V). */
function fbmLowWood(u: number, v: number): number {
  return (
    0.54 * tileableNoise(u, v, 5, 1) +
    0.30 * tileableNoise(u + 0.13, v + 0.27, 11, 3) +
    0.16 * tileableNoise(u + 0.37, v + 0.61, 19, 5)
  );
}

/**
 * Gera uma textura mestra vertical de tábuas serradas de tronco (1024×2048 na Alta,
 * 512×1024 nos demais; roughnessMap em 512×1024 para manter o orçamento ≤ 64 MB).
 * Usa ClampToEdgeWrapping para impedir repetição em blocos tanto na horizontal quanto na vertical.
 */
export function makeWoodMaterialMaps(
  qualidade: QualidadeConfig,
  tom: TomMadeira,
  maxDeviceAnisotropy = 8,
): WoodMaterialMaps {
  const dims = dimensoesTexturaMadeira(qualidade.nivel);
  const w = dims.width;
  const h = dims.height;
  const includeDetailMaps = qualidade.woodMaps === "full";
  const pal = WOOD_PALETTES[tom];

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const colorCtx = colorCanvas.getContext("2d")!;
  const colorImg = colorCtx.createImageData(w, h);
  const cData = colorImg.data;

  const heightField = new Float32Array(w * h);
  const poreField = new Float32Array(w * h);

  // 8 regiões de tronco distribuídas em U e V para zero repetição vertical ao longo das ripas
  const trunkCenters = [
    { cx: -0.15, cy: 0.14 },
    { cx: 0.34, cy: 0.41 },
    { cx: 0.68, cy: 0.19 },
    { cx: 1.08, cy: 0.48 },
    { cx: 0.12, cy: 0.66 },
    { cx: 0.48, cy: 0.88 },
    { cx: 0.82, cy: 0.72 },
    { cx: -0.08, cy: 0.94 },
  ];
  const knots = [
    { ku: 0.19, kv: 0.22, rx: 0.026, ry: 0.024 },
    { ku: 0.56, kv: 0.39, rx: 0.022, ry: 0.020 },
    { ku: 0.84, kv: 0.18, rx: 0.024, ry: 0.022 },
    { ku: 0.28, kv: 0.74, rx: 0.023, ry: 0.021 },
    { ku: 0.72, kv: 0.86, rx: 0.021, ry: 0.019 },
  ];
  const mineralStreaks = [
    { mu: 0.31, v0: 0.08, v1: 0.38, w: 0.004 },
    { mu: 0.73, v0: 0.42, v1: 0.78, w: 0.0036 },
    { mu: 0.14, v0: 0.58, v1: 0.91, w: 0.0034 },
  ];

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const idx = y * w + x;

      const uZone = Math.min(3, Math.floor(u * 4));
      const vZone = v < 0.5 ? 0 : 1;
      const trunk = trunkCenters[vZone * 4 + uZone]!;

      let knotWarpU = 0;
      let knotShade = 0;
      for (const k of knots) {
        const du = (u - k.ku) / k.rx;
        const dv = (v - k.kv) / k.ry;
        const d2 = du * du + dv * dv;
        if (d2 < 9) {
          const push = Math.exp(-d2 * 0.45);
          knotWarpU += du * 0.032 * push;
          if (d2 < 1.8) {
            knotShade = Math.max(knotShade, Math.exp(-d2 * 1.1) * 0.48);
          }
        }
      }

      const warp = fbmLowWood(u + knotWarpU, v);
      const radialDist = Math.hypot((u - trunk.cx + knotWarpU) * 2.8, (v - trunk.cy) * 0.65);
      const ringWave = 0.5 + 0.5 * Math.sin((radialDist + warp * 0.48) * 26.0);
      const smoothRing = ringWave * ringWave * (3 - 2 * ringWave);

      const longFiber = tileableNoise(u, v, 18, 7);
      const poreSample = tileableNoise(u + 0.17, v + 0.31, 26, 17);
      const poreVal = poreSample < 0.22 ? ((0.22 - poreSample) / 0.22) * 0.62 : 0;

      // Gradiente suave de cor sem repetição vertical
      const boardTone =
        0.3 +
        0.7 * (0.6 * tileableNoise(u, v, 5, 2) + 0.4 * tileableNoise(u + 0.41, v + 0.19, 3, 3));

      let streakDark = 0;
      for (const ms of mineralStreaks) {
        if (v >= ms.v0 && v <= ms.v1) {
          const du = Math.abs(u - ms.mu - (warp - 0.5) * 0.012);
          if (du < ms.w) {
            streakDark = Math.max(streakDark, (1 - du / ms.w) * 0.25);
          }
        }
      }

      const elevation = Math.max(
        0,
        Math.min(1, 0.52 + (smoothRing - 0.5) * 0.26 + (longFiber - 0.5) * 0.14 - poreVal * 0.22),
      );
      heightField[idx] = elevation;
      poreField[idx] = poreVal;

      const baseMix = Math.max(0, Math.min(1, boardTone * 0.72 + longFiber * 0.28));
      let r: number;
      let g: number;
      let b: number;
      if (baseMix < 0.5) {
        const k = baseMix * 2;
        r = pal.dark[0] + (pal.mid[0] - pal.dark[0]) * k;
        g = pal.dark[1] + (pal.mid[1] - pal.dark[1]) * k;
        b = pal.dark[2] + (pal.mid[2] - pal.dark[2]) * k;
      } else {
        const k = (baseMix - 0.5) * 2;
        r = pal.mid[0] + (pal.light[0] - pal.mid[0]) * k;
        g = pal.mid[1] + (pal.light[1] - pal.mid[1]) * k;
        b = pal.mid[2] + (pal.light[2] - pal.mid[2]) * k;
      }

      const veinFactor = Math.min(
        0.52,
        (1 - smoothRing) * 0.24 + poreVal * 0.16 + knotShade + streakDark,
      );
      r = r + (pal.vein[0] - r) * veinFactor;
      g = g + (pal.vein[1] - g) * veinFactor;
      b = b + (pal.vein[2] - b) * veinFactor;

      const p = idx * 4;
      cData[p] = Math.min(255, Math.max(0, Math.round(r)));
      cData[p + 1] = Math.min(255, Math.max(0, Math.round(g)));
      cData[p + 2] = Math.min(255, Math.max(0, Math.round(b)));
      cData[p + 3] = 255;
    }
  }

  const aniso = Math.min(qualidade.woodAnisotropy, maxDeviceAnisotropy);
  colorCtx.putImageData(colorImg, 0, 0);
  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = aniso;
  map.colorSpace = THREE.SRGBColorSpace;

  let normalMap: THREE.CanvasTexture | null = null;
  let roughnessMap: THREE.CanvasTexture | null = null;

  if (includeDetailMaps) {
    const normalCanvas = document.createElement("canvas");
    normalCanvas.width = w;
    normalCanvas.height = h;
    const normalCtx = normalCanvas.getContext("2d")!;
    const normalImg = normalCtx.createImageData(w, h);
    const nData = normalImg.data;

    const sampleH = (sx: number, sy: number) => {
      const cx = Math.min(w - 1, Math.max(0, sx));
      const cy = Math.min(h - 1, Math.max(0, sy));
      return heightField[cy * w + cx]!;
    };

    const strength = 1.1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const tl = sampleH(x - 1, y - 1);
        const tc = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const ml = sampleH(x - 1, y);
        const mr = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const bc = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
        const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
        const dz = 1.0;
        const invLen = 1 / Math.hypot(dx, dy, dz);

        const p = idx * 4;
        nData[p] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
        nData[p + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
        nData[p + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
        nData[p + 3] = 255;
      }
    }
    normalCtx.putImageData(normalImg, 0, 0);
    normalMap = new THREE.CanvasTexture(normalCanvas);
    normalMap.wrapS = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.ClampToEdgeWrapping;
    normalMap.generateMipmaps = true;
    normalMap.minFilter = THREE.LinearMipmapLinearFilter;
    normalMap.magFilter = THREE.LinearFilter;
    normalMap.anisotropy = aniso;
    normalMap.colorSpace = THREE.NoColorSpace;

    // Roughness em 1024×512 (economiza ~8,4 MB de GPU na Alta mantendo poros correlacionados ao veio)
    const rw = dims.roughnessWidth;
    const rh = dims.roughnessHeight;
    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = rw;
    roughCanvas.height = rh;
    const roughCtx = roughCanvas.getContext("2d")!;
    const roughImg = roughCtx.createImageData(rw, rh);
    const rData = roughImg.data;
    const scaleX = w / rw;
    const scaleY = h / rh;

    for (let ry = 0; ry < rh; ry++) {
      const sy = Math.min(h - 1, Math.floor(ry * scaleY));
      for (let rx = 0; rx < rw; rx++) {
        const sx = Math.min(w - 1, Math.floor(rx * scaleX));
        const sIdx = sy * w + sx;
        const roughVal = Math.min(
          0.74,
          Math.max(0.5, 0.54 + (1 - heightField[sIdx]!) * 0.14 + poreField[sIdx]! * 0.18),
        );
        const rByte = Math.round(roughVal * 255);
        const p = (ry * rw + rx) * 4;
        rData[p] = rByte;
        rData[p + 1] = rByte;
        rData[p + 2] = rByte;
        rData[p + 3] = 255;
      }
    }
    roughCtx.putImageData(roughImg, 0, 0);
    roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
    roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
    roughnessMap.generateMipmaps = true;
    roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
    roughnessMap.magFilter = THREE.LinearFilter;
    roughnessMap.anisotropy = aniso;
    roughnessMap.colorSpace = THREE.NoColorSpace;
  }

  return {
    map,
    normalMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      normalMap?.dispose();
      roughnessMap?.dispose();
    },
  };
}

/** Parede plana única (sem RepeatWrapping) em ripas largas variadas para Econômica. */
export function makeWoodSlatTexture(
  width: 1024 | 2048 = 1024,
  height: 512 | 1024 = 512,
  tom: TomMadeira = "mel",
  seed = SEMENTE_MADEIRA_PADRAO,
): THREE.CanvasTexture {
  const pal = WOOD_PALETTES[tom];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = tom === "mel" ? "#3a2210" : "#120a05";
  ctx.fillRect(0, 0, width, height);

  const slatCount = 42;
  let x = 0;
  for (let i = 0; i < slatCount && x < width; i++) {
    const baseW = (width / slatCount) * (0.86 + (((i * 29 + seed) % 7) * 0.04));
    const gap = Math.max(2, baseW * 0.14);
    const slatW = Math.max(6, baseW - gap);
    const toneMix = (((i * 37 + seed) % 11) - 5) / 100;
    const lum = 1 + toneMix;

    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(
      0,
      `rgb(${Math.round(pal.dark[0] * lum * 0.88)}, ${Math.round(pal.dark[1] * lum * 0.88)}, ${Math.round(pal.dark[2] * lum * 0.88)})`,
    );
    grad.addColorStop(
      0.24,
      `rgb(${Math.min(255, Math.round(pal.mid[0] * lum))}, ${Math.min(255, Math.round(pal.mid[1] * lum))}, ${Math.min(255, Math.round(pal.mid[2] * lum))})`,
    );
    grad.addColorStop(
      0.76,
      `rgb(${Math.min(255, Math.round(pal.light[0] * lum * 0.96))}, ${Math.min(255, Math.round(pal.light[1] * lum * 0.96))}, ${Math.min(255, Math.round(pal.light[2] * lum * 0.96))})`,
    );
    grad.addColorStop(
      1,
      `rgb(${Math.round(pal.dark[0] * lum * 0.84)}, ${Math.round(pal.dark[1] * lum * 0.84)}, ${Math.round(pal.dark[2] * lum * 0.84)})`,
    );
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, height);

    ctx.strokeStyle = `rgba(${pal.vein[0]}, ${pal.vein[1]}, ${pal.vein[2]}, 0.16)`;
    ctx.lineWidth = 2.4;
    const cy = height * (0.15 + ((i * 53 + seed) % 17) * 0.045);
    const cx = x + slatW * (0.3 + ((i * 19) % 5) * 0.1);
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 4 + r * 5, height * (0.18 + r * 0.11), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    x += baseW;
  }

  const topShadow = ctx.createLinearGradient(0, 0, 0, height * 0.22);
  topShadow.addColorStop(0, "rgba(10, 6, 4, 0.42)");
  topShadow.addColorStop(1, "rgba(10, 6, 4, 0)");
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, width, height * 0.22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Textura de palha trançada (cana) para o painel do móvel baixo. */
export function makeCaneWebbingTextures(
  size: 256 | 512 = 256,
  includeDetailMaps = true,
): CaneWebbingTextures {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#18120c";
  ctx.fillRect(0, 0, size, size);

  const cell = size / 8;
  const drawStrand = (x1: number, y1: number, x2: number, y2: number, tone: string, width: number) => {
    ctx.strokeStyle = tone;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  for (let row = -1; row <= 8; row++) {
    const y = row * cell;
    drawStrand(0, y + cell * 0.3, size, y + cell * 0.3, "#b9935c", cell * 0.16);
    drawStrand(0, y + cell * 0.72, size, y + cell * 0.72, "#caa66d", cell * 0.16);
  }
  for (let col = -1; col <= 8; col++) {
    const x = col * cell;
    drawStrand(x + cell * 0.3, 0, x + cell * 0.3, size, "#d2ae75", cell * 0.16);
    drawStrand(x + cell * 0.72, 0, x + cell * 0.72, size, "#c29c64", cell * 0.16);
  }
  for (let i = -8; i <= 16; i++) {
    drawStrand(i * cell, 0, (i + 8) * cell, size, "rgba(218, 184, 128, 0.72)", cell * 0.12);
    drawStrand(i * cell, size, (i + 8) * cell, 0, "rgba(176, 138, 86, 0.7)", cell * 0.12);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  let normalMap: THREE.CanvasTexture | null = null;
  if (includeDetailMaps) {
    const nCanvas = document.createElement("canvas");
    nCanvas.width = 128;
    nCanvas.height = 128;
    const nCtx = nCanvas.getContext("2d")!;
    nCtx.fillStyle = "rgb(128, 128, 255)";
    nCtx.fillRect(0, 0, 128, 128);
    const step = 16;
    for (let y = 0; y < 128; y += step) {
      nCtx.fillStyle = "rgb(128, 168, 240)";
      nCtx.fillRect(0, y + 3, 128, 4);
      nCtx.fillStyle = "rgb(128, 88, 240)";
      nCtx.fillRect(0, y + 10, 128, 4);
    }
    for (let x = 0; x < 128; x += step) {
      nCtx.fillStyle = "rgba(172, 128, 240, 0.65)";
      nCtx.fillRect(x + 3, 0, 4, 128);
      nCtx.fillStyle = "rgba(86, 128, 240, 0.65)";
      nCtx.fillRect(x + 10, 0, 4, 128);
    }
    normalMap = new THREE.CanvasTexture(nCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(3, 2);
    normalMap.colorSpace = THREE.NoColorSpace;
  }

  return {
    map,
    normalMap,
    dispose: () => {
      map.dispose();
      normalMap?.dispose();
    },
  };
}

/** Sombra de contato radial suave reutilizável sob móveis, caixas, TV e consoles. */
export function makeContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(8, 5, 3, 0.85)");
  grad.addColorStop(0.5, "rgba(8, 5, 3, 0.42)");
  grad.addColorStop(1, "rgba(8, 5, 3, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Cria o material de madeira conforme o nível de qualidade, compartilhando o mesmo conjunto PBR. */
export function createWoodMaterial(
  qualidade: QualidadeConfig,
  woodSet: WoodMaterialMaps,
  opts?: {
    roughness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    envMapIntensity?: number;
    normalScale?: number;
    color?: number;
    vertexColors?: boolean;
  },
): WoodMaterial {
  const baseColor = opts?.color ?? 0xffffff;
  const vertexColors = opts?.vertexColors ?? false;
  if (qualidade.materialTier === "lambert") {
    return new THREE.MeshLambertMaterial({
      map: woodSet.map,
      color: baseColor,
      vertexColors,
    });
  }
  const nScale = opts?.normalScale ?? 0.6;
  if (qualidade.materialTier === "physical") {
    return new THREE.MeshPhysicalMaterial({
      map: woodSet.map,
      normalMap: woodSet.normalMap,
      normalScale: new THREE.Vector2(nScale, nScale),
      roughnessMap: woodSet.roughnessMap,
      roughness: opts?.roughness ?? 0.54,
      clearcoat: opts?.clearcoat ?? 0.16,
      clearcoatRoughness: opts?.clearcoatRoughness ?? 0.48,
      metalness: 0,
      envMapIntensity: opts?.envMapIntensity ?? 0.6,
      color: baseColor,
      vertexColors,
    });
  }
  return new THREE.MeshStandardMaterial({
    map: woodSet.map,
    normalMap: woodSet.normalMap,
    normalScale: new THREE.Vector2(nScale * 0.9, nScale * 0.9),
    roughnessMap: woodSet.roughnessMap,
    roughness: (opts?.roughness ?? 0.58) + 0.04,
    metalness: 0,
    envMapIntensity: (opts?.envMapIntensity ?? 0.55) * 0.85,
    color: baseColor,
    vertexColors,
  });
}

/** Ajusta UVs diretamente na geometria para evitar repetição sem duplicar texturas na GPU. */
export function transformGeometryUvs(
  geo: THREE.BufferGeometry,
  opts: { rotate90?: boolean; repeatX?: number; repeatY?: number; offsetX?: number; offsetY?: number },
) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  const rx = opts.repeatX ?? 1;
  const ry = opts.repeatY ?? 1;
  const ox = opts.offsetX ?? 0;
  const oy = opts.offsetY ?? 0;
  for (let i = 0; i < uv.count; i++) {
    const rawU = uv.getX(i);
    const rawV = uv.getY(i);
    const u = opts.rotate90 ? rawV : rawU;
    const v = opts.rotate90 ? 1 - rawU : rawV;
    uv.setXY(i, u * rx + ox, v * ry + oy);
  }
  uv.needsUpdate = true;
}

/** Mapeia os UVs de uma peça diretamente para uma janela distinta da textura mestra. */
export function applyWindowToBoxUvs(
  geo: THREE.BufferGeometry,
  janela: JanelaMadeira,
  rotate90 = false,
) {
  const uv = geo.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i);
    let v = uv.getY(i);
    if (rotate90) {
      const tmp = u;
      u = v;
      v = 1 - tmp;
    }
    if (janela.flipU) u = 1 - u;
    if (janela.rotate180) {
      u = 1 - u;
      v = 1 - v;
    }
    // Clampa em [0, 1] antes de projetar na janela sorteada
    u = Math.max(0, Math.min(1, u));
    v = Math.max(0, Math.min(1, v));
    uv.setXY(i, janela.u0 + u * janela.uSpan, janela.v0 + v * janela.vSpan);
  }
  uv.needsUpdate = true;
}

/**
 * Grava variação mínima de tom (±5% luminosidade, ±3% matiz), escurecimento nas pontas
 * e leve clareamento nas bordas arredondadas por cor de vértice (sem duplicar texturas).
 */
export function applyPieceVertexColors(
  geo: THREE.BufferGeometry,
  janela: JanelaMadeira,
  opts?: { endDarken?: boolean; edgeWear?: boolean; horizontalPiece?: boolean },
) {
  const pos = geo.attributes.position;
  if (!pos) return;
  const horizontal = opts?.horizontalPiece ?? false;

  let minCoord = Infinity;
  let maxCoord = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const coord = horizontal ? pos.getX(i) : pos.getY(i);
    if (coord < minCoord) minCoord = coord;
    if (coord > maxCoord) maxCoord = coord;
    const py = pos.getY(i);
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
    const pz = pos.getZ(i);
    if (pz > maxZ) maxZ = pz;
  }
  const span = Math.max(0.001, maxCoord - minCoord);
  const ySpan = Math.max(0.001, maxY - minY);

  const lum = 1 + janela.lumShift;
  const warmR = 1 + janela.hueShift * 1.1;
  const warmG = 1 + janela.hueShift * 0.25;
  const warmB = 1 - janela.hueShift * 1.25;

  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = ((horizontal ? pos.getX(i) : pos.getY(i)) - minCoord) / span;
    let factor = 1;

    if (opts?.endDarken) {
      const bFactor = t < 0.14 ? 0.78 + (0.22 * t) / 0.14 : 1;
      const tFactor = t > 0.84 ? 0.8 + (0.2 * (1 - t)) / 0.16 : 1;
      factor *= Math.min(bFactor, tFactor);
    }

    if (opts?.edgeWear) {
      const ty = (pos.getY(i) - minY) / ySpan;
      const nearCorner = ty > 0.88 || ty < 0.12;
      const onFront = pos.getZ(i) >= maxZ - 0.03;
      if (nearCorner && onFront) {
        factor *= 1.05;
      }
    }

    colors[i * 3] = Math.min(1, lum * warmR * factor);
    colors[i * 3 + 1] = Math.min(1, lum * warmG * factor);
    colors[i * 3 + 2] = Math.min(1, lum * warmB * factor);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

/** Cria plano horizontal barato de sombra de contato usando a textura radial compartilhada. */
export function createContactShadowPlane(
  tex: THREE.Texture,
  width: number,
  depth: number,
  opacity = 0.55,
  clippingPlanes: THREE.Plane[] | null = null,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    clippingPlanes,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function makeStoneBorderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#6c7076";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const light = i % 3 === 0 ? "rgba(255,255,255,0.09)" : "rgba(20,22,26,0.12)";
    ctx.fillStyle = light;
    ctx.fillRect(x, y, 4, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCreamRugTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#e3dac8";
  ctx.fillRect(0, 0, 512, 256);

  // Trama tecida visível e desenho geométrico suave em relevo tonal
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "rgba(110, 92, 68, 0.08)" : "rgba(255, 250, 240, 0.08)";
    ctx.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 6) {
    ctx.fillStyle = "rgba(105, 86, 62, 0.045)";
    ctx.fillRect(x, 0, 1, 256);
  }

  ctx.strokeStyle = "rgba(138, 120, 96, 0.35)";
  ctx.lineWidth = 1.5;
  for (let gx = 48; gx <= 464; gx += 46) {
    for (let gy = 44; gy <= 212; gy += 42) {
      ctx.beginPath();
      ctx.arc(gx, gy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = "#8a7a64";
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 484, 228);
  ctx.strokeStyle = "#b5a68e";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 464, 208);

  const drawCornerOrnament = (cx: number, cy: number, sx: number, sy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.strokeStyle = "#7a6a55";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(18, 18, 12, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(34, 14, 7, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14, 34, 7, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#8a7a64";
    ctx.beginPath();
    ctx.arc(16, 16, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawCornerOrnament(26, 26, 1, 1);
  drawCornerOrnament(486, 26, -1, 1);
  drawCornerOrnament(26, 230, 1, -1);
  drawCornerOrnament(486, 230, -1, -1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Trama de tecido e desenho geométrico em relevo para bump map do tapete creme. */
export function makeRugBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#767676";
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      ctx.fillStyle = (x + y) % 4 === 0 ? "#a4a4a4" : "#5e5e5e";
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.strokeStyle = "#c8c8c8";
  ctx.lineWidth = 2;
  for (let gx = 24; gx <= 232; gx += 23) {
    for (let gy = 22; gy <= 106; gy += 21) {
      ctx.beginPath();
      ctx.arc(gx, gy, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Fibra sutil de papel para bump map dos rolos kakejiku. */
export function makePaperBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#949494" : "#6b6b6b";
    ctx.fillRect((i * 37) % 128, (i * 61) % 128, 4, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/** Textura sprite circular suave para partículas de poeira no feixe de luz. */
export function makeDustSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, "rgba(255, 240, 210, 0.85)");
  grad.addColorStop(0.5, "rgba(255, 232, 195, 0.3)");
  grad.addColorStop(1, "rgba(255, 232, 195, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeScrollTexture(
  title: string,
  subtitle: string,
  accentColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;

  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, "#dfd3ba");
  bg.addColorStop(0.5, "#e8dec7");
  bg.addColorStop(1, "#d6c8ad");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // Fibra sutil do papel
  ctx.fillStyle = "rgba(90, 70, 45, 0.04)";
  for (let i = 0; i < 240; i++) {
    ctx.fillRect((i * 43) % 512, (i * 71) % 384, 14, 1);
  }

  ctx.strokeStyle = "#5c4a38";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 370);
  ctx.strokeStyle = "#9b8970";
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 340);

  const wash = ctx.createRadialGradient(256, 185, 24, 256, 185, 165);
  wash.addColorStop(0, "rgba(45, 36, 28, 0.22)");
  wash.addColorStop(0.65, "rgba(65, 52, 40, 0.11)");
  wash.addColorStop(1, "rgba(65, 52, 40, 0)");
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(256, 185, 165, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(40, 32, 24, 0.09)";
  ctx.fillRect(68, 174, 376, 18);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1b140f";
  const fontSize = title.length > 14 ? 36 : 44;
  ctx.font = `italic bold ${fontSize}px Georgia, serif`;
  ctx.fillText(title.toUpperCase(), 256, 166);

  ctx.fillStyle = "#2b2017";
  ctx.font = "bold 20px monospace";
  ctx.fillText(subtitle, 256, 236);

  ctx.fillStyle = accentColor;
  ctx.fillRect(156, 264, 200, 4);
  ctx.fillStyle = "#9b2c2c";
  ctx.fillRect(422, 294, 34, 34);
  ctx.fillStyle = "#f4ead5";
  ctx.font = "bold 16px serif";
  ctx.fillText("遊", 439, 312);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCalligraphyFrameTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#e3d9c3";
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "#8c7d65";
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = "#1c1510";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 34px serif";
  ctx.fillText("大乱闘", 128, 76);
  ctx.font = "bold 30px serif";
  ctx.fillText("スマッシュ", 128, 128);
  ctx.font = "bold 26px serif";
  ctx.fillText("ブラザーズ", 128, 178);

  ctx.fillStyle = "#9b2c2c";
  ctx.fillRect(198, 198, 22, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeLinearAoGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "rgba(10, 6, 3, 0.62)");
  grad.addColorStop(0.55, "rgba(10, 6, 3, 0.2)");
  grad.addColorStop(1, "rgba(10, 6, 3, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Plaquinha legível montada abaixo de cada console na prateleira superior. */
export function makeConsolePlaqueTexture(
  label: string,
  count: number,
  accentColor: string,
  active: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = active ? "#1d2236" : "#11131d";
  ctx.fillRect(0, 0, 256, 96);

  ctx.strokeStyle = active ? accentColor : "#3a405c";
  ctx.lineWidth = active ? 6 : 3;
  ctx.strokeRect(3, 3, 250, 90);

  ctx.fillStyle = accentColor;
  ctx.fillRect(3, 3, 250, 10);

  ctx.fillStyle = active ? "#ffffff" : "#eef2ff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = label.length > 13 ? 25 : label.length > 9 ? 29 : 34;
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.fillText(label, 128, 44);

  ctx.fillStyle = active ? "#fde68a" : "#cbd5e1";
  ctx.font = "bold 22px monospace";
  ctx.fillText(`${count} ${count === 1 ? "jogo" : "jogos"}`, 128, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function makeConsoleBadgeTexture(
  label: string,
  accentColor: string,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#12151e";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 56, 256, 8);

  ctx.fillStyle = "#eef2f8";
  ctx.font = "bold 22px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const text = label.length > 18 ? `${label.slice(0, 16)}…` : label;
  ctx.fillText(text, 128, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeGenericCoverTexture(
  title: string,
  consoleLabel: string,
  accent: string,
  aspect = 1.37,
): THREE.CanvasTexture {
  const height = 320;
  const width = Math.max(160, Math.round(height * aspect));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#242a40");
  grad.addColorStop(1, "#0f1320");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = accent;
  ctx.fillRect(10, 10, width - 20, 38);
  ctx.fillStyle = "#090a12";
  ctx.font = "bold 16px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(consoleLabel, width / 2, 29);

  ctx.fillStyle = "#eef1f8";
  ctx.font = "bold 20px sans-serif";
  const maxTextW = width - 48;
  const words = title.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxTextW && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const maxLines = lines.slice(0, 5);
  const startY = height * 0.56 - ((maxLines.length - 1) * 26) / 2;
  maxLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * 26);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeContainedCoverTexture(
  img: CanvasImageSource & { width?: number; height?: number },
  targetAspect: number,
): THREE.CanvasTexture {
  const height = 360;
  const width = Math.max(180, Math.round(height * targetAspect));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#1a1c28";
  ctx.fillRect(0, 0, width, height);

  const imgW = Number(img.width ?? width);
  const imgH = Number(img.height ?? height);
  const pad = 14;
  const availW = width - pad * 2;
  const availH = height - pad * 2;
  const scale = Math.min(availW / Math.max(1, imgW), availH / Math.max(1, imgH));
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSpineTexture(title: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#181b2a";
  ctx.fillRect(0, 0, 64, 256);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 64, 18);
  ctx.fillRect(0, 238, 64, 18);

  ctx.save();
  ctx.translate(32, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = "#e8e8f0";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const truncated = title.length > 22 ? `${title.slice(0, 20)}…` : title;
  ctx.fillText(truncated, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawTvScreenIdle(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(135, 175, 240, 0.07)";
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
  const grad = ctx.createRadialGradient(w * 0.35, h * 0.3, 12, w * 0.5, h * 0.5, w * 0.72);
  grad.addColorStop(0, "rgba(170, 210, 255, 0.2)");
  grad.addColorStop(1, "rgba(10, 14, 24, 0.1)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

export function drawTvStatic(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const shade = Math.floor(Math.random() * 220);
    data[i] = shade;
    data[i + 1] = shade + 10;
    data[i + 2] = Math.min(255, shade + 25);
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = "rgba(91, 141, 217, 0.22)";
  ctx.fillRect(0, Math.floor(Math.random() * h), w, 14);
}
