export type NivelQualidade = "alta" | "media" | "economica";
export type ModoQualidade = "auto" | NivelQualidade;
export type PostProcessingMode = "full" | "vignette" | "none";
export type MaterialTier = "physical" | "standard" | "lambert";
export type TomMadeira = "escuro" | "mel";
export type WoodMapDetail = "full" | "colorOnly";

/** Limites físicos das caixas de jogos (papelão/plástico fosco, sem brilho estourado). */
export const BOX_MATERIAL_LIMITS = {
  roughness: 0.72,
  metalness: 0,
  clearcoat: 0.04,
  clearcoatRoughness: 0.55,
  envMapIntensity: 0.16,
} as const;

export interface QualidadeConfig {
  nivel: NivelQualidade;
  label: string;
  shadows: boolean;
  shadowMapSize: number;
  postProcessing: PostProcessingMode;
  dustCount: number;
  maxPixelRatio: number;
  materialTier: MaterialTier;
  useEnvMap: boolean;
  ambientAnimations: boolean;
  woodTextureSize: 1024 | 512;
  woodMaps: WoodMapDetail;
  beveledSlats: boolean;
  screenSpaceAO: boolean;
  contactShadows: boolean;
  coverAnisotropy: number;
  woodAnisotropy: number;
}

export function resolucaoTexturaMadeira(nivel: NivelQualidade): 1024 | 512 {
  return nivel === "alta" ? 1024 : 512;
}

/** Dimensões da textura mestra vertical (1024×2048 na Alta com roughness 512×1024). */
export function dimensoesTexturaMadeira(nivel: NivelQualidade): {
  width: 1024 | 512;
  height: 2048 | 1024;
  roughnessWidth: 512;
  roughnessHeight: 1024;
} {
  if (nivel === "alta") {
    return {
      width: 1024,
      height: 2048,
      roughnessWidth: 512,
      roughnessHeight: 1024,
    };
  }
  return {
    width: 512,
    height: 1024,
    roughnessWidth: 512,
    roughnessHeight: 1024,
  };
}

/** O tom padrão da locadora a partir da V6 é "mel" (com suporte a ?madeira=escuro|mel). */
export function parseTomMadeira(raw: string | string[] | null | undefined): TomMadeira {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (!first) return "mel";
  return first.trim().toLowerCase() === "escuro" ? "escuro" : "mel";
}

export const QUALIDADE_CONFIGS: Record<NivelQualidade, QualidadeConfig> = {
  alta: {
    nivel: "alta",
    label: "Alta",
    shadows: true,
    shadowMapSize: 1024,
    postProcessing: "full",
    dustCount: 60,
    maxPixelRatio: 2,
    materialTier: "physical",
    useEnvMap: true,
    ambientAnimations: true,
    woodTextureSize: 1024,
    woodMaps: "full",
    beveledSlats: true,
    // Mantemos AO cozido de fresta + vertex AO + sombras de contato: GTAOPass elevou Alta para 422 draw calls (acima de 247)
    screenSpaceAO: false,
    contactShadows: true,
    coverAnisotropy: 16,
    woodAnisotropy: 16,
  },
  media: {
    nivel: "media",
    label: "Média",
    shadows: true,
    shadowMapSize: 512,
    postProcessing: "vignette",
    dustCount: 30,
    maxPixelRatio: 1.5,
    materialTier: "standard",
    useEnvMap: true,
    ambientAnimations: true,
    woodTextureSize: 512,
    woodMaps: "full",
    beveledSlats: true,
    screenSpaceAO: false,
    contactShadows: true,
    coverAnisotropy: 4,
    woodAnisotropy: 8,
  },
  economica: {
    nivel: "economica",
    label: "Econômica",
    shadows: false,
    shadowMapSize: 0,
    postProcessing: "none",
    dustCount: 0,
    maxPixelRatio: 1,
    materialTier: "lambert",
    useEnvMap: false,
    ambientAnimations: false,
    woodTextureSize: 512,
    woodMaps: "colorOnly",
    beveledSlats: false,
    screenSpaceAO: false,
    contactShadows: true,
    coverAnisotropy: 1,
    woodAnisotropy: 1,
  },
};

export interface AmbienteQualidade {
  innerWidth: number;
  isTouch?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  prefersReducedMotion?: boolean;
}

/**
 * Escolhe o nível inicial de qualidade 3D com base no dispositivo.
 * Celulares (< 768 px) entram direto em qualidade Econômica para manter >= 30 FPS.
 */
export function detectarQualidadeInicial(env: AmbienteQualidade): NivelQualidade {
  if (env.prefersReducedMotion || env.innerWidth < 768) {
    return "economica";
  }

  const mem = env.deviceMemory;
  const cores = env.hardwareConcurrency;

  if ((mem !== undefined && mem <= 2) || (cores !== undefined && cores <= 2)) {
    return "economica";
  }

  if (
    env.isTouch ||
    env.innerWidth < 1024 ||
    (mem !== undefined && mem <= 4) ||
    (cores !== undefined && cores <= 4)
  ) {
    return "media";
  }

  return "alta";
}

/**
 * Rebaixa automaticamente um nível quando a taxa média de quadros cai abaixo do limiar
 * por tempo sustentado (só usado quando o seletor está em "auto").
 */
export function avaliarRebaixamentoFps(
  nivelAtual: NivelQualidade,
  fpsMedio: number,
): NivelQualidade {
  if (!Number.isFinite(fpsMedio) || fpsMedio <= 0) return nivelAtual;
  if (nivelAtual === "alta" && fpsMedio < 42) return "media";
  if (nivelAtual === "media" && fpsMedio < 25) return "economica";
  return nivelAtual;
}
