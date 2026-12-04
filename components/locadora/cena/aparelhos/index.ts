import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  CONSOLE_GRUPOS,
  CONSOLE_REGISTRY,
  type ConsoleGrupo,
  type ConsoleKey,
} from "@/lib/locadora/games";
import {
  CONSOLE_SHELF_CENTER_X,
  CONSOLE_SHELF_WIDTH_DESKTOP,
  CONSOLE_SHELF_WIDTH_MOBILE,
  CONSOLE_SHELF_Y,
  CONSOLE_SHELF_Z,
  CONSOLE_SLOT_POS,
  SHELF_WALL_Z,
} from "@/lib/locadora/layout";
import { SEMENTE_MADEIRA_PADRAO, sortearJanelasMadeira } from "@/lib/locadora/madeira";
import type { QualidadeConfig } from "@/lib/locadora/qualidade";
import {
  applyPieceVertexColors,
  applyWindowToBoxUvs,
  createContactShadowPlane,
  makeConsolePlaqueTexture,
  makeLinearAoGradientTexture,
  type WoodMaterial,
} from "../texturas/geradores";
import {
  buildMergedConsoleGeometry,
  createSharedConsoleMaterial,
  type ConsolePart,
} from "./builder";
import { buildFamicomDiskParts, FAMICOM_DISK_LED_POS } from "./famicom-disk";
import { buildGameAndWatchParts, GAME_AND_WATCH_LED_POS } from "./game-and-watch";
import { buildGameBoyParts, GAME_BOY_LED_POS } from "./game-boy";
import { buildGbaParts, GBA_LED_POS } from "./game-boy-advance";
import { buildGameBoyColorParts, GAME_BOY_COLOR_LED_POS } from "./game-boy-color";
import { buildGameCubeParts, GAMECUBE_LED_POS } from "./gamecube";
import { buildN64Parts, N64_LED_POS } from "./n64";
import { buildNesParts, NES_LED_POS } from "./nes";
import { build3dsParts, N3DS_LED_POS } from "./nintendo-3ds";
import { buildDsParts, DS_LED_POS } from "./nintendo-ds";
import { buildPs1Parts, PS1_LED_POS } from "./ps1";
import { buildPs2Parts, PS2_LED_POS } from "./ps2";
import { buildPs3Parts, PS3_LED_POS } from "./ps3";
import { buildPs4Parts, PS4_LED_POS } from "./ps4";
import { buildPspParts, PSP_LED_POS } from "./psp";
import { buildSnesParts, SNES_LED_POS } from "./snes";
import { buildSwitchParts, SWITCH_LED_POS } from "./switch";
import { buildVirtualBoyParts, VIRTUAL_BOY_LED_POS } from "./virtual-boy";
import { buildWiiParts, WII_LED_POS } from "./wii";
import { buildWiiUParts, WIIU_LED_POS } from "./wii-u";
import { buildXbox360Parts, XBOX360_LED_POS } from "./xbox-360";
import { construirDetalhado } from "./detalhados";

interface ConsoleModelSpec {
  parts: () => ConsolePart[];
  ledPos: readonly [number, number, number];
}

const CONSOLE_MODELS: Record<ConsoleKey, ConsoleModelSpec> = {
  "Game & Watch": { parts: buildGameAndWatchParts, ledPos: GAME_AND_WATCH_LED_POS },
  "Nintendo Entertainment System": { parts: buildNesParts, ledPos: NES_LED_POS },
  "Famicom Disk System": { parts: buildFamicomDiskParts, ledPos: FAMICOM_DISK_LED_POS },
  "Game Boy": { parts: buildGameBoyParts, ledPos: GAME_BOY_LED_POS },
  "Game Boy Color": { parts: buildGameBoyColorParts, ledPos: GAME_BOY_COLOR_LED_POS },
  "Super Nintendo Entertainment System": { parts: buildSnesParts, ledPos: SNES_LED_POS },
  "Virtual Boy": { parts: buildVirtualBoyParts, ledPos: VIRTUAL_BOY_LED_POS },
  "Nintendo 64": { parts: buildN64Parts, ledPos: N64_LED_POS },
  "Game Boy Advance": { parts: buildGbaParts, ledPos: GBA_LED_POS },
  "Nintendo GameCube": { parts: buildGameCubeParts, ledPos: GAMECUBE_LED_POS },
  "Nintendo DS": { parts: buildDsParts, ledPos: DS_LED_POS },
  Wii: { parts: buildWiiParts, ledPos: WII_LED_POS },
  "Nintendo 3DS": { parts: build3dsParts, ledPos: N3DS_LED_POS },
  "Wii U": { parts: buildWiiUParts, ledPos: WIIU_LED_POS },
  "Nintendo Switch": { parts: buildSwitchParts, ledPos: SWITCH_LED_POS },
  "PlayStation 1": { parts: buildPs1Parts, ledPos: PS1_LED_POS },
  "PlayStation 2": { parts: buildPs2Parts, ledPos: PS2_LED_POS },
  "PlayStation Portable": { parts: buildPspParts, ledPos: PSP_LED_POS },
  "PlayStation 3": { parts: buildPs3Parts, ledPos: PS3_LED_POS },
  "PlayStation 4": { parts: buildPs4Parts, ledPos: PS4_LED_POS },
  "Xbox 360": { parts: buildXbox360Parts, ledPos: XBOX360_LED_POS },
};

interface BuiltConsoleModel {
  geometry: THREE.BufferGeometry;
  ledPos: readonly [number, number, number];
}

function createConsoleGeometryLibrary(): {
  models: Record<ConsoleKey, BuiltConsoleModel>;
  dispose: () => void;
} {
  const models = {} as Record<ConsoleKey, BuiltConsoleModel>;
  for (const key of Object.keys(CONSOLE_MODELS) as ConsoleKey[]) {
    const entry = CONSOLE_MODELS[key];
    let geo = buildMergedConsoleGeometry(entry.parts());
    let ledPos: readonly [number, number, number] = entry.ledPos;
    // Versão detalhada (modelo mais fiel), quando existir; mantém 1 draw call
    const detalhado = construirDetalhado(key, geo);
    if (detalhado) {
      geo.dispose();
      geo = detalhado.geometry;
      ledPos = detalhado.ledPos;
    }
    geo.computeBoundingBox();
    const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
    if (Math.abs(minY) > 1e-4) {
      geo.translate(0, -minY, 0);
      geo.computeBoundingBox();
    }
    models[key] = {
      geometry: geo,
      ledPos: [ledPos[0], ledPos[1] - minY, ledPos[2]],
    };
  }
  return {
    models,
    dispose: () => {
      for (const m of Object.values(models)) {
        m.geometry.dispose();
      }
    },
  };
}

export interface ConsoleRigBundle {
  consoleStand: THREE.Mesh;
  cartridgeGroup: THREE.Group;
  setActiveConsole: (consoleKey: ConsoleKey) => void;
  setCartridgeLabel: (map: THREE.Texture | null) => void;
  pulseLed: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Rig do pedestal junto à TV: exibe sempre o modelo 3D real do console selecionado
 * na prateleira superior (todos os 21 aparelhos) + o cartucho encaixado na animação.
 */
export function createConsoleRig(
  scene: THREE.Scene,
  tvGroup: THREE.Group,
  cabWoodMat: WoodMaterial,
  contactShadowTex: THREE.CanvasTexture,
  qualidade: QualidadeConfig,
): ConsoleRigBundle {
  const lib = createConsoleGeometryLibrary();
  const sharedMat = createSharedConsoleMaterial(qualidade);

  const standGeo = qualidade.beveledSlats
    ? new RoundedBoxGeometry(1.18, 0.22, 0.72, 1, 0.02)
    : new THREE.BoxGeometry(1.18, 0.22, 0.72);
  const standJanela = sortearJanelasMadeira(1, SEMENTE_MADEIRA_PADRAO + 303, {
    uSpan: 0.16,
    vSpan: 0.42,
  })[0]!;
  applyWindowToBoxUvs(standGeo, standJanela, true);
  applyPieceVertexColors(standGeo, standJanela, { edgeWear: true, horizontalPiece: true });
  const consoleStand = new THREE.Mesh(standGeo, cabWoodMat);
  consoleStand.position.set(CONSOLE_SLOT_POS[0], 0.11, CONSOLE_SLOT_POS[2]);
  consoleStand.receiveShadow = qualidade.shadows;

  const localGeos: THREE.BufferGeometry[] = [standGeo];
  const localMats: THREE.Material[] = [sharedMat];

  if (qualidade.contactShadows) {
    const standShadow = createContactShadowPlane(contactShadowTex, 1.3, 0.84, 0.65);
    standShadow.position.set(CONSOLE_SLOT_POS[0], 0.004, CONSOLE_SLOT_POS[2]);
    const consoleTopShadow = createContactShadowPlane(contactShadowTex, 0.96, 0.58, 0.62);
    consoleTopShadow.position.set(CONSOLE_SLOT_POS[0], 0.224, CONSOLE_SLOT_POS[2]);
    tvGroup.add(standShadow, consoleTopShadow);
  }

  const initialKey: ConsoleKey = "Super Nintendo Entertainment System";
  const rigMesh = new THREE.Mesh(lib.models[initialKey].geometry, sharedMat);
  rigMesh.position.set(CONSOLE_SLOT_POS[0], 0.22, CONSOLE_SLOT_POS[2]);
  rigMesh.castShadow = qualidade.shadows;
  rigMesh.receiveShadow = qualidade.shadows;

  const ledGeo = new THREE.BoxGeometry(0.032, 0.018, 0.02);
  const ledMat = new THREE.MeshBasicMaterial({ color: CONSOLE_REGISTRY[initialKey].accentHex });
  const ledMesh = new THREE.Mesh(ledGeo, ledMat);
  const initLed = lib.models[initialKey].ledPos;
  ledMesh.position.set(
    CONSOLE_SLOT_POS[0] + initLed[0],
    0.22 + initLed[1],
    CONSOLE_SLOT_POS[2] + initLed[2],
  );
  localGeos.push(ledGeo);
  localMats.push(ledMat);

  tvGroup.add(consoleStand, rigMesh, ledMesh);

  // Cartucho com ranhuras laterais e pinos dourados na base
  const cartridgeGroup = new THREE.Group();
  const cartMat = new THREE.MeshStandardMaterial({
    color: 0x8d93a1,
    roughness: 0.48,
    metalness: 0.08,
  });
  const cartRidgeMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.6 });
  const pinsMat = new THREE.MeshStandardMaterial({
    color: 0xd4a024,
    roughness: 0.3,
    metalness: 0.75,
  });
  const cartLabelMat = new THREE.MeshStandardMaterial({ color: 0x242838, roughness: 0.42 });

  const cartBodyGeo = new THREE.BoxGeometry(0.32, 0.24, 0.07);
  const cartRidgeGeo = new THREE.BoxGeometry(0.28, 0.025, 0.076);
  const pinsGeo = new THREE.BoxGeometry(0.24, 0.022, 0.028);
  const cartLabelGeo = new THREE.PlaneGeometry(0.24, 0.15);

  const cartBody = new THREE.Mesh(cartBodyGeo, cartMat);
  const cartRidge = new THREE.Mesh(cartRidgeGeo, cartRidgeMat);
  cartRidge.position.y = 0.095;
  const pins = new THREE.Mesh(pinsGeo, pinsMat);
  pins.position.y = -0.125;
  const cartLabel = new THREE.Mesh(cartLabelGeo, cartLabelMat);
  cartLabel.position.set(0, 0.005, 0.037);

  localGeos.push(cartBodyGeo, cartRidgeGeo, pinsGeo, cartLabelGeo);
  localMats.push(cartMat, cartRidgeMat, pinsMat, cartLabelMat);

  cartridgeGroup.add(cartBody, cartRidge, pins, cartLabel);
  cartridgeGroup.visible = false;
  scene.add(cartridgeGroup);

  let activeColorHex: number = CONSOLE_REGISTRY[initialKey].accentHex;

  return {
    consoleStand,
    cartridgeGroup,
    setActiveConsole: (consoleKey) => {
      const spec = CONSOLE_REGISTRY[consoleKey];
      const model = lib.models[consoleKey];
      rigMesh.geometry = model.geometry;
      ledMesh.position.set(
        CONSOLE_SLOT_POS[0] + model.ledPos[0],
        0.22 + model.ledPos[1],
        CONSOLE_SLOT_POS[2] + model.ledPos[2],
      );
      activeColorHex = spec.accentHex;
      ledMat.color.setHex(activeColorHex);
    },
    setCartridgeLabel: (map) => {
      cartLabelMat.map = map;
      cartLabelMat.needsUpdate = true;
    },
    pulseLed: (elapsedSec) => {
      if (!qualidade.ambientAnimations) {
        ledMat.color.setHex(activeColorHex);
        return;
      }
      const pulse = 0.68 + 0.32 * Math.sin(elapsedSec * 3.2);
      ledMat.color.setHex(activeColorHex).multiplyScalar(pulse);
    },
    dispose: () => {
      lib.dispose();
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}

export interface ConsoleShelfBundle {
  group: THREE.Group;
  getHitTargets: () => THREE.Object3D[];
  setState: (
    consoleKey: ConsoleKey,
    grupo: ConsoleGrupo,
    counts: Record<ConsoleKey, number>,
    aspect: number,
  ) => void;
  setHovered: (consoleKey: ConsoleKey | null) => void;
  update: (dt: number, prefersReducedMotion: boolean) => boolean;
  dispose: () => void;
}

/** Três prateleiras empilhadas (uma por grupo: 8, 8 e 5 aparelhos), todas visíveis ao mesmo tempo. */
const SHELF_COLS = 8;
const SHELF_ROW_PITCH = 0.88;
const SLOT_LAYOUT = CONSOLE_GRUPOS.flatMap((g, row) =>
  g.consoles.map((key, col) => ({ key, row, col, n: g.consoles.length })),
);
const MAX_SHELF_SLOTS = SLOT_LAYOUT.length;

interface ShelfSlot {
  slotGroup: THREE.Group;
  mesh: THREE.Mesh;
  plaque: THREE.Mesh;
  plaqueMat: THREE.MeshBasicMaterial;
  plaqueTex: THREE.CanvasTexture | null;
  consoleKey: ConsoleKey | null;
  row: number;
  baseX: number;
  currentLift: number;
}

/**
 * Prateleira superior com os consoles em 3D procedural (um grupo por vez: 8/8/5)
 * e plaquinhas clicáveis logo abaixo de cada aparelho.
 */
export function createConsoleShelf(
  scene: THREE.Scene,
  cabWoodMat: WoodMaterial,
  contactShadowTex: THREE.CanvasTexture,
  qualidade: QualidadeConfig,
): ConsoleShelfBundle {
  const lib = createConsoleGeometryLibrary();
  const sharedMat = createSharedConsoleMaterial(qualidade);
  const group = new THREE.Group();
  scene.add(group);

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [sharedMat];
  const localTex: THREE.Texture[] = [];

  const shelfWidth = CONSOLE_SHELF_WIDTH_DESKTOP + 0.45;
  const shelfThickness = 0.11;
  const shelfDepth = 0.78;
  
  const rowTop = (row: number) => CONSOLE_SHELF_Y + row * SHELF_ROW_PITCH + shelfThickness / 2;

  // Faixa de oclusão de fresta (AO cozido) no encontro das prateleiras com a parede
  const aoTex = makeLinearAoGradientTexture();
  localTex.push(aoTex);
  const aoMat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  localMats.push(aoMat);
  const bracketGeo = new THREE.BoxGeometry(0.12, 0.34, 0.48);
  const bracketJanela = sortearJanelasMadeira(1, SEMENTE_MADEIRA_PADRAO + 709, {
    uSpan: 0.12,
    vSpan: 0.28,
  })[0]!;
  applyWindowToBoxUvs(bracketGeo, bracketJanela, false);
  applyPieceVertexColors(bracketGeo, bracketJanela, { edgeWear: true });
  localGeos.push(bracketGeo);
  const wallAoGeo = new THREE.PlaneGeometry(shelfWidth, 0.22);
  const topWallAoGeo = new THREE.PlaneGeometry(shelfWidth, 0.16);
  localGeos.push(wallAoGeo, topWallAoGeo);

  for (let row = 0; row < CONSOLE_GRUPOS.length; row++) {
    const y = CONSOLE_SHELF_Y + row * SHELF_ROW_PITCH;
    const plankGeo = qualidade.beveledSlats
      ? new RoundedBoxGeometry(shelfWidth, shelfThickness, shelfDepth, 1, 0.018)
      : new THREE.BoxGeometry(shelfWidth, shelfThickness, shelfDepth);
    const plankJanela = sortearJanelasMadeira(1, SEMENTE_MADEIRA_PADRAO + 701 + row * 13, {
      uSpan: 0.22,
      vSpan: 0.75,
    })[0]!;
    applyWindowToBoxUvs(plankGeo, plankJanela, true);
    applyPieceVertexColors(plankGeo, plankJanela, { edgeWear: true, horizontalPiece: true });
    const plankMesh = new THREE.Mesh(plankGeo, cabWoodMat);
    plankMesh.position.set(CONSOLE_SHELF_CENTER_X, y, CONSOLE_SHELF_Z);
    plankMesh.castShadow = qualidade.shadows;
    plankMesh.receiveShadow = qualidade.shadows;
    group.add(plankMesh);
    localGeos.push(plankGeo);

    // Mãos-francesas de madeira sustentando a prateleira na parede
    for (const bx of [-3.6, 0, 3.6]) {
      const bracket = new THREE.Mesh(bracketGeo, cabWoodMat);
      bracket.position.set(bx, y - 0.2, CONSOLE_SHELF_Z - 0.16);
      bracket.castShadow = qualidade.shadows;
      bracket.receiveShadow = qualidade.shadows;
      group.add(bracket);
    }

    const wallAo = new THREE.Mesh(wallAoGeo, aoMat);
    wallAo.position.set(CONSOLE_SHELF_CENTER_X, y - shelfThickness / 2 - 0.08, SHELF_WALL_Z + 0.06);
    const topWallAo = new THREE.Mesh(topWallAoGeo, aoMat);
    topWallAo.rotation.x = -Math.PI / 2;
    topWallAo.position.set(CONSOLE_SHELF_CENTER_X, rowTop(row) + 0.002, CONSOLE_SHELF_Z - 0.26);
    group.add(wallAo, topWallAo);
  }

  // Sombras de contato em 1 único InstancedMesh para os 8 consoles da prateleira
  let shadowInstanced: THREE.InstancedMesh | null = null;
  if (qualidade.contactShadows) {
    const sGeo = new THREE.PlaneGeometry(0.84, 0.56);
    sGeo.rotateX(-Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    shadowInstanced = new THREE.InstancedMesh(sGeo, sMat, MAX_SHELF_SLOTS);
    shadowInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(shadowInstanced);
    localGeos.push(sGeo);
    localMats.push(sMat);
  }

  // Luz de realce discreta (sem bloom) sobre o console selecionado
  let activeLight: THREE.PointLight | null = null;
  if (qualidade.nivel !== "economica") {
    activeLight = new THREE.PointLight(0xffffff, 0.55, 1.8, 2);
    activeLight.position.set(CONSOLE_SHELF_CENTER_X, rowTop(0) + 0.62, CONSOLE_SHELF_Z + 0.35);
    group.add(activeLight);
  }

  const plaqueGeo = new THREE.PlaneGeometry(0.86, 0.28);
  localGeos.push(plaqueGeo);

  const slots: ShelfSlot[] = [];
  for (let i = 0; i < MAX_SHELF_SLOTS; i++) {
    const slotGroup = new THREE.Group();
    const mesh = new THREE.Mesh(lib.models["Super Nintendo Entertainment System"].geometry, sharedMat);
    mesh.castShadow = qualidade.shadows;
    mesh.receiveShadow = qualidade.shadows;

    const plaqueMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaque.position.set(0, -0.19, 0.39);
    plaque.rotation.x = -0.08;

    slotGroup.add(mesh, plaque);
    slotGroup.position.set(0, rowTop(SLOT_LAYOUT[i]?.row ?? 0), CONSOLE_SHELF_Z + 0.04);
    group.add(slotGroup);

    localMats.push(plaqueMat);
    slots.push({
      slotGroup,
      mesh,
      plaque,
      plaqueMat,
      plaqueTex: null,
      consoleKey: null,
      row: SLOT_LAYOUT[i]?.row ?? 0,
      baseX: 0,
      currentLift: 0,
    });
  }

  let currentActiveKey: ConsoleKey = "Super Nintendo Entertainment System";
  let hoveredKey: ConsoleKey | null = null;
  let lastAspect = 1.6;
  let lastCountsSig = "";
  const tempMatrix = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const tempScale = new THREE.Vector3();

  function refreshShadows() {
    if (!shadowInstanced) return;
    for (let i = 0; i < MAX_SHELF_SLOTS; i++) {
      const s = slots[i]!;
      if (!s.slotGroup.visible || !s.consoleKey) {
        tempScale.set(0, 0, 0);
        tempPos.set(0, -10, 0);
      } else {
        const sc = s.slotGroup.scale.x;
        tempScale.set(sc, sc, sc);
        tempPos.set(s.slotGroup.position.x, rowTop(s.row) + 0.003, CONSOLE_SHELF_Z + 0.04);
      }
      tempMatrix.compose(tempPos, tempQuat, tempScale);
      shadowInstanced.setMatrixAt(i, tempMatrix);
    }
    shadowInstanced.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    getHitTargets: () => {
      const targets: THREE.Object3D[] = [];
      for (const s of slots) {
        if (s.slotGroup.visible && s.consoleKey) {
          targets.push(s.mesh, s.plaque);
        }
      }
      return targets;
    },
    setState: (consoleKey, _grupo, counts, aspect) => {
      const countsSig = SLOT_LAYOUT.map((l) => counts[l.key] ?? 0).join(",");
      const activeChanged = consoleKey !== currentActiveKey;
      const layoutChanged = Math.abs(aspect - lastAspect) > 0.04 || countsSig !== lastCountsSig;

      currentActiveKey = consoleKey;
      lastAspect = aspect;
      lastCountsSig = countsSig;

      const isMobile = aspect < 1.05;
      const span = isMobile ? CONSOLE_SHELF_WIDTH_MOBILE : CONSOLE_SHELF_WIDTH_DESKTOP;
      const step = span / SHELF_COLS;
      const consoleScale = isMobile
        ? Math.min(0.76, (step * 0.84) / 0.78)
        : Math.min(0.95, (step * 0.88) / 0.82);
      const plaqueScale = isMobile ? Math.min(0.72, (step * 0.92) / 0.86) : Math.min(1, (step * 0.92) / 0.86);

      for (let i = 0; i < MAX_SHELF_SLOTS; i++) {
        const s = slots[i]!;
        const lay = SLOT_LAYOUT[i]!;
        const key = lay.key;
        s.slotGroup.visible = true;
        const slotKeyChanged = s.consoleKey !== key;
        s.consoleKey = key;

        const x = CONSOLE_SHELF_CENTER_X + (lay.col - (lay.n - 1) / 2) * step;
        s.baseX = x;
        s.slotGroup.position.x = x;

        const spec = CONSOLE_REGISTRY[key];
        const isActive = key === consoleKey;

        s.mesh.geometry = lib.models[key].geometry;
        s.mesh.scale.setScalar(consoleScale);
        s.mesh.userData = { consoleShelfKey: key, label: spec.label };

        s.plaque.scale.setScalar(plaqueScale);
        s.plaque.position.set(0, -0.19, 0.39);
        s.plaque.userData = { consoleShelfKey: key, label: spec.label };

        if (slotKeyChanged || activeChanged || layoutChanged || !s.plaqueTex) {
          const oldTex = s.plaqueTex;
          const nextTex = makeConsolePlaqueTexture(
            spec.shortName,
            counts[key] ?? 0,
            spec.neonColor,
            isActive,
          );
          s.plaqueMat.map = nextTex;
          s.plaqueMat.needsUpdate = true;
          s.plaqueTex = nextTex;
          oldTex?.dispose();
        }
      }

      if (activeLight) {
        const activeSlot = slots.find((s) => s.consoleKey === consoleKey);
        if (activeSlot) {
          activeLight.color.setHex(CONSOLE_REGISTRY[consoleKey].accentHex);
          activeLight.position.x = activeSlot.baseX;
          activeLight.position.y = rowTop(activeSlot.row) + 0.62;
          activeLight.intensity = 0.55;
        } else {
          activeLight.intensity = 0;
        }
      }

      refreshShadows();
    },
    setHovered: (consoleKey) => {
      hoveredKey = consoleKey;
    },
    update: (dt, prefersReducedMotion) => {
      const lerpAlpha = prefersReducedMotion ? 1 : Math.min(1, dt * 12);
      let stillMoving = false;

      for (const s of slots) {
        if (!s.slotGroup.visible || !s.consoleKey) continue;
        const targetLift =
          s.consoleKey === currentActiveKey ? 0.06 : s.consoleKey === hoveredKey ? 0.032 : 0;
        const diff = targetLift - s.currentLift;
        if (Math.abs(diff) > 0.0015) {
          s.currentLift += diff * lerpAlpha;
          stillMoving = true;
        } else {
          s.currentLift = targetLift;
        }
        s.mesh.position.y = s.currentLift;
        s.slotGroup.position.y = rowTop(s.row);
      }
      return stillMoving;
    },
    dispose: () => {
      lib.dispose();
      for (const s of slots) s.plaqueTex?.dispose();
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      for (const t of localTex) t.dispose();
    },
  };
}
