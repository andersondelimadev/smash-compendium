import * as THREE from "three";
import { CONSOLE_META, type ConsoleKey, type LocadoraGame } from "@/lib/locadora/games";
import {
  HAND_BOX_TABLE_POS,
  SHELF_BAY_CENTER_X,
  SHELF_BAY_MAX_X,
  SHELF_BAY_MIN_X,
  calcularIndicesVisiveis,
  calcularLayoutPrateleira,
  clamp,
  type BoxSlot,
  type ShelfLayout,
} from "@/lib/locadora/layout";
import {
  BOX_MATERIAL_LIMITS,
  type MaterialTier,
  type QualidadeConfig,
} from "@/lib/locadora/qualidade";
import {
  makeContainedCoverTexture,
  makeGenericCoverTexture,
  makeSpineTexture,
} from "./texturas/geradores";

export type BoxMaterial =
  | THREE.MeshPhysicalMaterial
  | THREE.MeshStandardMaterial
  | THREE.MeshLambertMaterial;

export interface BoxEntry {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  coverMesh: THREE.Mesh;
  spineMesh: THREE.Mesh;
  slot: BoxSlot;
  game: LocadoraGame;
  coverMat: BoxMaterial;
  spineMat: BoxMaterial;
  hoverAmt: number;
}

interface LoadedBoxTextures {
  coverTex?: THREE.Texture;
  spineTex?: THREE.Texture;
}

export interface BoxesController {
  boxesSlidingGroup: THREE.Group;
  focusRing: THREE.LineSegments;
  getEntries: () => BoxEntry[];
  getLayout: () => ShelfLayout;
  buildShelfForConsole: (
    games: LocadoraGame[],
    consoleKey: ConsoleKey,
    selectedGameId: string | null,
    focusedIndex: number,
  ) => { initialScrollX: number };
  updateVisibleBoxTextures: (
    consoleKey: ConsoleKey,
    scrollX: number,
    selectedGameId: string | null,
    focusedIndex: number,
  ) => void;
  setEntryClipped: (entry: BoxEntry, clipped: boolean) => void;
  setTableShadowVisible: (visible: boolean) => void;
  clearShelf: () => void;
  dispose: () => void;
}

function createBoxMaterial(
  tier: MaterialTier,
  color: number,
  clippingPlanes: THREE.Plane[] | null,
  isCover: boolean,
): BoxMaterial {
  if (tier === "lambert") {
    return new THREE.MeshLambertMaterial({ color, clippingPlanes });
  }
  if (tier === "physical") {
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: BOX_MATERIAL_LIMITS.roughness,
      metalness: BOX_MATERIAL_LIMITS.metalness,
      clearcoat: isCover ? BOX_MATERIAL_LIMITS.clearcoat : 0.03,
      clearcoatRoughness: BOX_MATERIAL_LIMITS.clearcoatRoughness,
      envMapIntensity: BOX_MATERIAL_LIMITS.envMapIntensity,
      clippingPlanes,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness: Math.min(0.8, BOX_MATERIAL_LIMITS.roughness + 0.04),
    metalness: BOX_MATERIAL_LIMITS.metalness,
    envMapIntensity: Math.min(0.2, BOX_MATERIAL_LIMITS.envMapIntensity),
    clippingPlanes,
  });
}

/** Gerencia geometrias compartilhadas das caixas, material fosco realista e cache sob demanda. */
export function createBoxesController(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  contactShadowTex: THREE.CanvasTexture,
  qualidade: QualidadeConfig,
  hooks: {
    onTextureReady: () => void;
    onClearCartridgeLabel: () => void;
  },
): BoxesController {
  let disposed = false;

  const shelfClipPlanes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), -SHELF_BAY_MIN_X),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), SHELF_BAY_MAX_X),
  ];

  const boxesSlidingGroup = new THREE.Group();
  scene.add(boxesSlidingGroup);

  const sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sharedCoverGeo = new THREE.PlaneGeometry(1, 1);
  const sharedSpineGeo = new THREE.PlaneGeometry(1, 1);
  const sharedShadowGeo = new THREE.PlaneGeometry(1, 1);
  const maxAnisotropy = Math.min(
    qualidade.coverAnisotropy,
    renderer.capabilities.getMaxAnisotropy(),
  );

  const sharedBodyMatClipped = createBoxMaterial(
    qualidade.materialTier,
    0x1a1c28,
    shelfClipPlanes,
    false,
  );
  const sharedBodyMatFree = createBoxMaterial(
    qualidade.materialTier,
    0x1a1c28,
    null,
    false,
  );
  const sharedCoverPlaceholderMat = createBoxMaterial(
    qualidade.materialTier,
    0x24293d,
    shelfClipPlanes,
    true,
  );
  const sharedSpinePlaceholderMat = createBoxMaterial(
    qualidade.materialTier,
    0x161926,
    shelfClipPlanes,
    false,
  );
  const sharedShadowMatClipped = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    clippingPlanes: shelfClipPlanes,
  });
  const sharedShadowMatFree = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    clippingPlanes: null,
  });

  const focusRingGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const focusRingMat = new THREE.LineBasicMaterial({ color: 0xe8a020 });
  const focusRing = new THREE.LineSegments(focusRingGeo, focusRingMat);
  focusRing.visible = false;
  boxesSlidingGroup.add(focusRing);

  let activeLayout: ShelfLayout = calcularLayoutPrateleira([]);
  let boxEntries: BoxEntry[] = [];
  let shelfShadowInst: THREE.InstancedMesh | null = null;
  const shadowDummy = new THREE.Object3D();
  const tableShadowMesh = new THREE.Mesh(sharedShadowGeo, sharedShadowMatFree);
  tableShadowMesh.rotation.x = -Math.PI / 2;
  tableShadowMesh.position.set(HAND_BOX_TABLE_POS[0], 0.406, HAND_BOX_TABLE_POS[2]);
  tableShadowMesh.visible = false;
  scene.add(tableShadowMesh);

  const loadedTextures = new Map<number, LoadedBoxTextures>();
  let shelfGeneration = 0;
  const textureLoader = new THREE.TextureLoader();

  const disposeBoxTextures = (idx: number) => {
    const cached = loadedTextures.get(idx);
    if (!cached) return;
    if (cached.coverTex) cached.coverTex.dispose();
    if (cached.spineTex) cached.spineTex.dispose();
    loadedTextures.delete(idx);
    const entry = boxEntries[idx];
    if (entry) {
      entry.coverMat.map = null;
      entry.coverMat.needsUpdate = true;
      entry.spineMat.map = null;
      entry.spineMat.needsUpdate = true;
    }
  };

  const updateShelfShadowSlot = (slot: BoxSlot, visible: boolean) => {
    if (!shelfShadowInst) return;
    shadowDummy.position.set(slot.x, slot.y - slot.height / 2 + 0.002, slot.z + 0.01);
    shadowDummy.rotation.set(-Math.PI / 2, 0, 0);
    if (visible) {
      shadowDummy.scale.set(slot.width * 1.18, slot.depth * 2.1, 1);
    } else {
      shadowDummy.scale.set(0, 0, 0);
    }
    shadowDummy.updateMatrix();
    shelfShadowInst.setMatrixAt(slot.index, shadowDummy.matrix);
    shelfShadowInst.instanceMatrix.needsUpdate = true;
  };

  const clearShelf = () => {
    shelfGeneration++;
    hooks.onClearCartridgeLabel();
    tableShadowMesh.visible = false;
    if (shelfShadowInst) {
      if (shelfShadowInst.parent) shelfShadowInst.parent.remove(shelfShadowInst);
      shelfShadowInst.dispose();
      shelfShadowInst = null;
    }
    for (const idx of Array.from(loadedTextures.keys())) {
      disposeBoxTextures(idx);
    }
    for (const entry of boxEntries) {
      if (entry.group.parent) entry.group.parent.remove(entry.group);
      entry.coverMat.dispose();
      entry.spineMat.dispose();
    }
    boxEntries = [];
  };

  const loadCoverTextureForEntry = (
    entry: BoxEntry,
    consoleKey: ConsoleKey,
    gen: number,
  ) => {
    const idx = entry.slot.index;
    if (loadedTextures.has(idx)) return;

    const meta = CONSOLE_META[consoleKey];
    const spineTex = makeSpineTexture(entry.game.title, meta.neonColor);
    entry.spineMat.map = spineTex;
    entry.spineMat.needsUpdate = true;

    const record: LoadedBoxTextures = { spineTex };
    loadedTextures.set(idx, record);

    const applyCoverTex = (tex: THREE.Texture) => {
      if (disposed || gen !== shelfGeneration || !loadedTextures.has(idx)) {
        tex.dispose();
        return;
      }
      let finalTex = tex;
      if (entry.slot.fitMode === "contain" && tex.image) {
        try {
          finalTex = makeContainedCoverTexture(
            tex.image as CanvasImageSource & { width?: number; height?: number },
            entry.slot.aspect,
          );
          tex.dispose();
        } catch {
          finalTex = tex;
        }
      }
      finalTex.colorSpace = THREE.SRGBColorSpace;
      finalTex.anisotropy = maxAnisotropy;
      record.coverTex = finalTex;
      entry.coverMat.map = finalTex;
      entry.coverMat.color.setHex(0xffffff);
      entry.coverMat.needsUpdate = true;
      hooks.onTextureReady();
    };

    const useGenericCover = () => {
      applyCoverTex(
        makeGenericCoverTexture(
          entry.game.title,
          meta.shortName,
          meta.neonColor,
          entry.slot.aspect,
        ),
      );
    };

    const isCorsSafeHost = (url: string): boolean => {
      try {
        const host = new URL(url).hostname.toLowerCase();
        return host === "ssb.wiki.gallery" || host === "upload.wikimedia.org";
      } catch {
        return false;
      }
    };

    const localUrl = entry.game.coverLocalUrl;
    const remoteUrl =
      entry.game.coverUrl && isCorsSafeHost(entry.game.coverUrl)
        ? entry.game.coverUrl
        : null;

    if (localUrl) {
      textureLoader.setCrossOrigin("");
      textureLoader.load(
        localUrl,
        (tex) => applyCoverTex(tex),
        undefined,
        () => {
          if (remoteUrl && !disposed && gen === shelfGeneration) {
            textureLoader.setCrossOrigin("anonymous");
            textureLoader.load(
              remoteUrl,
              (tex) => applyCoverTex(tex),
              undefined,
              useGenericCover,
            );
          } else {
            useGenericCover();
          }
        },
      );
    } else if (remoteUrl) {
      textureLoader.setCrossOrigin("anonymous");
      textureLoader.load(
        remoteUrl,
        (tex) => applyCoverTex(tex),
        undefined,
        useGenericCover,
      );
    } else {
      useGenericCover();
    }
  };

  const updateShelfVisibility = (scrollX: number) => {
    for (const entry of boxEntries) {
      if (entry.group.parent !== boxesSlidingGroup) continue;
      const worldX = SHELF_BAY_CENTER_X - scrollX + entry.slot.x;
      entry.group.visible =
        worldX >= SHELF_BAY_MIN_X - entry.slot.width &&
        worldX <= SHELF_BAY_MAX_X + entry.slot.width;
    }
  };

  const updateVisibleBoxTextures = (
    consoleKey: ConsoleKey,
    scrollX: number,
    selectedGameId: string | null,
    focusedIndex: number,
  ) => {
    updateShelfVisibility(scrollX);
    if (boxEntries.length === 0) return;

    // Mantém apenas ~20-26 caixas com textura ativa (<= ~16 MB de GPU mesmo com 129 jogos no DS)
    const visible = new Set(calcularIndicesVisiveis(activeLayout.slots, scrollX, 2.85));
    if (selectedGameId) {
      const selIdx = boxEntries.findIndex((b) => b.game.id === selectedGameId);
      if (selIdx >= 0) visible.add(selIdx);
    }
    visible.add(clamp(focusedIndex, 0, boxEntries.length - 1));

    for (const idx of Array.from(loadedTextures.keys())) {
      if (!visible.has(idx)) {
        disposeBoxTextures(idx);
      }
    }
    for (const idx of visible) {
      const entry = boxEntries[idx];
      if (entry && !loadedTextures.has(idx)) {
        loadCoverTextureForEntry(entry, consoleKey, shelfGeneration);
      }
    }
  };

  const setEntryClipped = (entry: BoxEntry, clipped: boolean) => {
    const planes = clipped ? shelfClipPlanes : null;
    entry.bodyMesh.material = clipped ? sharedBodyMatClipped : sharedBodyMatFree;
    entry.coverMat.clippingPlanes = planes;
    entry.coverMat.needsUpdate = true;
    entry.spineMat.clippingPlanes = planes;
    entry.spineMat.needsUpdate = true;

    updateShelfShadowSlot(entry.slot, clipped && qualidade.contactShadows);
    if (!clipped && qualidade.contactShadows) {
      tableShadowMesh.scale.set(entry.slot.width * 1.24, entry.slot.depth * 2.2, 1);
      tableShadowMesh.visible = true;
    } else if (clipped) {
      tableShadowMesh.visible = false;
    }
  };

  const buildShelfForConsole = (
    games: LocadoraGame[],
    consoleKey: ConsoleKey,
    selectedGameId: string | null,
    focusedIndex: number,
  ) => {
    clearShelf();
    activeLayout = calcularLayoutPrateleira(games, consoleKey);

    if (qualidade.contactShadows && games.length > 0) {
      shelfShadowInst = new THREE.InstancedMesh(
        sharedShadowGeo,
        sharedShadowMatClipped,
        games.length,
      );
      boxesSlidingGroup.add(shelfShadowInst);
    }

    for (let i = 0; i < games.length; i++) {
      const game = games[i]!;
      const slot = activeLayout.slots[i]!;
      const coverMat = sharedCoverPlaceholderMat.clone() as BoxMaterial;
      const spineMat = sharedSpinePlaceholderMat.clone() as BoxMaterial;
      coverMat.clippingPlanes = shelfClipPlanes;
      spineMat.clippingPlanes = shelfClipPlanes;

      const group = new THREE.Group();
      group.position.set(slot.x, slot.y, slot.z);

      const bodyMesh = new THREE.Mesh(sharedBoxGeo, sharedBodyMatClipped);
      bodyMesh.scale.set(slot.width, slot.height, slot.depth);
      bodyMesh.userData.boxIndex = i;
      bodyMesh.castShadow = qualidade.shadows;
      bodyMesh.receiveShadow = qualidade.shadows;

      const coverMesh = new THREE.Mesh(sharedCoverGeo, coverMat);
      coverMesh.scale.set(slot.width * 0.96, slot.height * 0.96, 1);
      coverMesh.position.z = slot.depth / 2 + 0.002;
      coverMesh.userData.boxIndex = i;

      const spineMesh = new THREE.Mesh(sharedSpineGeo, spineMat);
      spineMesh.scale.set(slot.depth * 0.9, slot.height * 0.96, 1);
      spineMesh.position.x = -slot.width / 2 - 0.002;
      spineMesh.rotation.y = -Math.PI / 2;
      spineMesh.userData.boxIndex = i;

      if (shelfShadowInst) {
        updateShelfShadowSlot(slot, true);
      }

      group.add(bodyMesh, coverMesh, spineMesh);
      boxesSlidingGroup.add(group);

      boxEntries.push({
        group,
        bodyMesh,
        coverMesh,
        spineMesh,
        slot,
        game,
        coverMat,
        spineMat,
        hoverAmt: 0,
      });
    }

    const firstW = activeLayout.slots[0]?.width ?? 0.6;
    const initialScrollX = clamp(
      activeLayout.minScrollX + 2.2 - firstW / 2 - 0.12,
      activeLayout.minScrollX,
      activeLayout.maxScrollX,
    );
    boxesSlidingGroup.position.x = SHELF_BAY_CENTER_X - initialScrollX;
    updateVisibleBoxTextures(consoleKey, initialScrollX, selectedGameId, focusedIndex);
    return { initialScrollX };
  };

  return {
    boxesSlidingGroup,
    focusRing,
    getEntries: () => boxEntries,
    getLayout: () => activeLayout,
    buildShelfForConsole,
    updateVisibleBoxTextures,
    setEntryClipped,
    setTableShadowVisible: (visible) => {
      tableShadowMesh.visible = visible && qualidade.contactShadows;
    },
    clearShelf,
    dispose: () => {
      disposed = true;
      clearShelf();
      sharedBoxGeo.dispose();
      sharedCoverGeo.dispose();
      sharedSpineGeo.dispose();
      sharedShadowGeo.dispose();
      focusRingGeo.dispose();
      focusRingMat.dispose();
      sharedBodyMatClipped.dispose();
      sharedBodyMatFree.dispose();
      sharedCoverPlaceholderMat.dispose();
      sharedSpinePlaceholderMat.dispose();
      sharedShadowMatClipped.dispose();
      sharedShadowMatFree.dispose();
    },
  };
}
