import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  SHELF_BAY_CENTER_X,
  SHELF_BAY_MAX_X,
  SHELF_BAY_MIN_X,
  SHELF_BOX_Z,
  SHELF_ROW_BASE_Y,
  SHELF_ROWS,
  TABLE_CENTER,
} from "@/lib/locadora/layout";
import { SEMENTE_MADEIRA_PADRAO, sortearJanelasMadeira } from "@/lib/locadora/madeira";
import type { QualidadeConfig, TomMadeira } from "@/lib/locadora/qualidade";
import {
  applyPieceVertexColors,
  applyWindowToBoxUvs,
  createContactShadowPlane,
  createWoodMaterial,
  makeCaneWebbingTextures,
  makeCreamRugTexture,
  makeLinearAoGradientTexture,
  makeRugBumpTexture,
  makeStoneBorderTexture,
  type WoodMaterial,
  type WoodMaterialMaps,
} from "./texturas/geradores";

export interface MoveisBundle {
  cabWoodMat: WoodMaterial;
  stoneTex: THREE.CanvasTexture;
  stepAmbient: (elapsedSec: number) => void;
  dispose: () => void;
}

/** Constrói o móvel baixo com bordas arredondadas, palha trançada, tapete em relevo e sombras de contato. */
export function buildMoveis(
  scene: THREE.Scene,
  shared: {
    baseboardMat: THREE.MeshStandardMaterial;
    leafMat: THREE.MeshStandardMaterial;
    woodSet: WoodMaterialMaps;
    contactShadowTex: THREE.CanvasTexture;
    tomMadeira: TomMadeira;
  },
  qualidade: QualidadeConfig,
): MoveisBundle {
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  const stoneTex = makeStoneBorderTexture();
  const rugTex = makeCreamRugTexture();
  const rugBumpTex = qualidade.nivel !== "economica" ? makeRugBumpTexture() : null;
  const aoGradientTex = makeLinearAoGradientTexture();
  const caneTextures = makeCaneWebbingTextures(
    qualidade.nivel === "alta" ? 512 : 256,
    qualidade.woodMaps === "full",
  );

  const cabJanelas = sortearJanelasMadeira(16, SEMENTE_MADEIRA_PADRAO + 202, {
    uSpan: 0.16,
    vSpan: 0.44,
  });
  let janelaCursor = 0;

  const cabWoodPieces: THREE.BufferGeometry[] = [];
  const pushCabWoodPiece = (
    w: number,
    h: number,
    d: number,
    pos: readonly [number, number, number],
    horizontalPiece: boolean,
  ) => {
    const geo = qualidade.beveledSlats
      ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.022, Math.min(w, h, d) * 0.25))
      : new THREE.BoxGeometry(w, h, d);
    const janela = cabJanelas[janelaCursor % cabJanelas.length]!;
    janelaCursor++;
    applyWindowToBoxUvs(geo, janela, horizontalPiece);
    applyPieceVertexColors(geo, janela, {
      endDarken: true,
      edgeWear: true,
      horizontalPiece,
    });
    geo.translate(pos[0], pos[1], pos[2]);
    cabWoodPieces.push(geo);
  };

  const cabinetGroup = new THREE.Group();
  const cabWoodMat = createWoodMaterial(qualidade, shared.woodSet, {
    roughness: 0.56,
    clearcoat: 0.13,
    clearcoatRoughness: 0.48,
    normalScale: 0.35,
    envMapIntensity: 0.5,
    vertexColors: true,
  });
  const cabInnerMat = new THREE.MeshStandardMaterial({
    color: shared.tomMadeira === "mel" ? 0x3b2618 : 0x1b1410,
    roughness: 0.88,
  });
  localMats.push(cabWoodMat, cabInnerMat);

  const cabBackGeo = new THREE.BoxGeometry(11.3, 2.34, 0.08);
  localGeos.push(cabBackGeo);
  const cabBack = new THREE.Mesh(cabBackGeo, cabInnerMat);
  cabBack.position.set(0, 1.2, -3.44);
  cabBack.receiveShadow = qualidade.shadows;

  // Tampos, divisórias, frentes e prateleiras internas mesclados em 1 único Mesh para economizar draw calls
  pushCabWoodPiece(11.4, 0.12, 1.15, [0, 2.36, -2.92], true); // cabTop
  pushCabWoodPiece(11.4, 0.12, 1.15, [0, 0.06, -2.92], true); // cabBottom
  for (const dx of [-5.64, -4.42, -3.5, 1.0, 5.64]) {
    pushCabWoodPiece(0.1, 2.28, 1.12, [dx, 1.2, -2.92], false);
  }
  for (const py of [0.82, 1.56]) {
    pushCabWoodPiece(0.84, 0.05, 0.96, [-3.96, py, -2.92], true);
  }

  // Painel de palha trançada (cana) no nicho inferior esquerdo + gaveta com fresta no nicho do meio
  const caneMat =
    qualidade.materialTier === "lambert"
      ? new THREE.MeshLambertMaterial({ map: caneTextures.map })
      : new THREE.MeshStandardMaterial({
          map: caneTextures.map,
          normalMap: caneTextures.normalMap,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.72,
          envMapIntensity: 0.35,
        });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x16171d, roughness: 0.4, metalness: 0.55 });
  const caneGeo = new THREE.PlaneGeometry(0.72, 0.56);
  const drawerSeamGeo = new THREE.BoxGeometry(0.8, 0.015, 0.045);
  const handleGeo = new THREE.BoxGeometry(0.08, 0.03, 0.03);
  localGeos.push(caneGeo, drawerSeamGeo, handleGeo);
  localMats.push(caneMat, handleMat);

  pushCabWoodPiece(0.82, 0.66, 0.04, [-3.96, 0.47, -2.43], false); // caneFrame
  const caneInsert = new THREE.Mesh(caneGeo, caneMat);
  caneInsert.position.set(-3.96, 0.47, -2.405);
  const caneKnob = new THREE.Mesh(handleGeo, handleMat);
  caneKnob.position.set(-3.63, 0.47, -2.39);

  pushCabWoodPiece(0.8, 0.64, 0.04, [-3.96, 1.19, -2.43], true); // drawerDoor
  const drawerSeam = new THREE.Mesh(drawerSeamGeo, cabInnerMat);
  drawerSeam.position.set(-3.96, 1.19, -2.425);
  const pullTop = new THREE.Mesh(handleGeo, handleMat);
  pullTop.position.set(-3.96, 1.35, -2.395);
  const pullBot = new THREE.Mesh(handleGeo, handleMat);
  pullBot.position.set(-3.96, 1.03, -2.395);

  const bayWidth = SHELF_BAY_MAX_X - SHELF_BAY_MIN_X;
  for (let row = 0; row < SHELF_ROWS; row++) {
    pushCabWoodPiece(
      bayWidth,
      0.05,
      0.46,
      [SHELF_BAY_CENTER_X, SHELF_ROW_BASE_Y[row as 0 | 1 | 2] - 0.025, SHELF_BOX_Z - 0.02],
      true,
    );
  }

  const mergedCabGeo = mergeGeometries(cabWoodPieces, false);
  for (const g of cabWoodPieces) g.dispose();
  if (mergedCabGeo) {
    localGeos.push(mergedCabGeo);
    const mergedCabMesh = new THREE.Mesh(mergedCabGeo, cabWoodMat);
    mergedCabMesh.castShadow = qualidade.shadows;
    mergedCabMesh.receiveShadow = qualidade.shadows;
    cabinetGroup.add(mergedCabMesh);
  }

  // Faixas de AO de fresta nas bordas das prateleiras e do teto do nicho (1 único Mesh mesclado)
  const aoStripPieces: THREE.BufferGeometry[] = [];
  const addAoStrip = (w: number, h: number, pos: readonly [number, number, number]) => {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(pos[0], pos[1], pos[2]);
    aoStripPieces.push(g);
  };
  addAoStrip(bayWidth, 0.18, [SHELF_BAY_CENTER_X, 2.21, -3.39]);
  for (let row = 0; row < SHELF_ROWS; row++) {
    addAoStrip(bayWidth, 0.16, [
      SHELF_BAY_CENTER_X,
      SHELF_ROW_BASE_Y[row as 0 | 1 | 2] - 0.13,
      -3.39,
    ]);
  }
  addAoStrip(4.54, 0.2, [3.32, 2.2, -3.39]);
  const mergedAoGeo = mergeGeometries(aoStripPieces, false);
  for (const g of aoStripPieces) g.dispose();
  if (mergedAoGeo) {
    const aoStripMat = new THREE.MeshBasicMaterial({
      map: aoGradientTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    localGeos.push(mergedAoGeo);
    localMats.push(aoStripMat);
    const aoStripMesh = new THREE.Mesh(mergedAoGeo, aoStripMat);
    cabinetGroup.add(aoStripMesh);
  }

  cabinetGroup.add(cabBack, caneInsert, caneKnob, drawerSeam, pullTop, pullBot);

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.push(g);
    return g;
  };
  const dec = (m: THREE.Material): THREE.Material => {
    localMats.push(m);
    return m;
  };

  // Banco baixo de madeira com almofada vermelha (zabuton) e uma pilha de livros
  const stoolTop = new THREE.Group();
  stoolTop.position.set(-5.18, 0, -2.75);
  const woodDark = dec(new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.6 }));
  const seat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 20)), woodDark);
  seat.position.y = 0.4;
  seat.castShadow = qualidade.shadows;
  stoolTop.add(seat);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.03, 0.3, 8)), woodDark);
    leg.position.set(Math.cos(ang) * 0.17, 0.24, Math.sin(ang) * 0.17);
    leg.rotation.z = -Math.cos(ang) * 0.14;
    leg.rotation.x = Math.sin(ang) * 0.14;
    stoolTop.add(leg);
  }
  const cushion = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.4, 0.07, 0.4, 3, 0.03)),
    dec(new THREE.MeshStandardMaterial({ color: 0x9a2a24, roughness: 0.85 })),
  );
  cushion.position.y = 0.465;
  cushion.castShadow = qualidade.shadows;
  stoolTop.add(cushion);
  const bookCols = [0x2c4a7a, 0xe8d9a8, 0x3d6b4a];
  bookCols.forEach((c, i) => {
    const book = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.26 - i * 0.02, 0.04, 0.19, 2, 0.008)),
      dec(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })),
    );
    book.position.set(0.02 * (i - 1), 0.52 + i * 0.042, 0);
    book.rotation.y = 0.25 * (i - 1);
    stoolTop.add(book);
  });
  const stoolLeg = new THREE.Group();

  // Vaso de cerâmica azul-índigo (torneado) com faixa clara
  const tallVase = new THREE.Group();
  tallVase.position.set(-4.78, 0.12, -2.62);
  const vasePerfil = [[0, 0], [0.1, 0], [0.13, 0.05], [0.165, 0.2], [0.155, 0.38], [0.105, 0.52], [0.075, 0.6], [0.088, 0.66], [0.1, 0.7]]
    .map(([x, y]) => new THREE.Vector2(x!, y!));
  const vase = new THREE.Mesh(
    track(new THREE.LatheGeometry(vasePerfil, 24)),
    dec(new THREE.MeshStandardMaterial({ color: 0x24345a, roughness: 0.32, metalness: 0.05 })),
  );
  vase.castShadow = qualidade.shadows;
  const faixa = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.162, 0.01, 6, 28)),
    dec(new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.45 })),
  );
  faixa.rotation.x = Math.PI / 2;
  faixa.position.y = 0.3;
  tallVase.add(vase, faixa);

  // Girassóis: caule curvo, pétalas em anel, miolo e folhas
  const flowerPivot = new THREE.Group();
  flowerPivot.position.set(-4.78, 0.12, -2.62);
  const stemMat = dec(new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.8 }));
  const petalMat = dec(new THREE.MeshStandardMaterial({ color: 0xf2b21f, roughness: 0.7 }));
  const centerFlowerMat = dec(new THREE.MeshStandardMaterial({ color: 0x3d2415, roughness: 0.9 }));
  const petalGeo = track(new THREE.ConeGeometry(0.035, 0.13, 4));
  petalGeo.translate(0, 0.065, 0);
  const leafGeo = track(new THREE.SphereGeometry(0.06, 8, 6));
  leafGeo.scale(1.8, 0.14, 0.9);
  const flores: Array<[number, number, number]> = [[-0.1, 1.14, 0.18], [0.13, 0.98, -0.12], [0.0, 1.3, 0.05]];
  for (const [fx, fy, tilt] of flores) {
    const curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.68, 0),
      new THREE.Vector3(fx * 0.3, 0.68 + (fy - 0.68) * 0.5, 0.02),
      new THREE.Vector3(fx, fy - 0.03, 0.02),
    ]);
    flowerPivot.add(new THREE.Mesh(track(new THREE.TubeGeometry(curva, 12, 0.014, 6)), stemMat));
    const flor = new THREE.Group();
    flor.position.set(fx, fy, 0.03);
    flor.rotation.set(0.1, tilt, 0);
    const miolo = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14)), centerFlowerMat);
    miolo.rotation.x = Math.PI / 2;
    flor.add(miolo);
    for (let k = 0; k < 14; k++) {
      const ang = (k / 14) * Math.PI * 2;
      const petala = new THREE.Mesh(petalGeo, petalMat);
      petala.position.set(Math.cos(ang) * 0.055, Math.sin(ang) * 0.055, -0.005);
      petala.rotation.z = ang - Math.PI / 2;
      petala.scale.set(1, 1, 0.35);
      flor.add(petala);
    }
    flowerPivot.add(flor);
    const folha = new THREE.Mesh(leafGeo, stemMat);
    folha.position.set(fx * 0.4, 0.78 + (fy - 0.68) * 0.35, 0.04);
    folha.rotation.z = fx > 0 ? -0.5 : 0.5;
    flowerPivot.add(folha);
  }
  cabinetGroup.add(flowerPivot);

  const miniObj1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.1, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xc9c4bd, roughness: 0.55 }),
  );
  miniObj1.position.set(-3.96, 1.64, -2.82);

  // Sombras de contato nos objetos decorativos e embaixo do móvel
  if (qualidade.contactShadows) {
    const cabShadow = createContactShadowPlane(shared.contactShadowTex, 11.9, 1.55, 0.65);
    cabShadow.position.set(0, 0.004, -2.92);
    const stoolShadow = createContactShadowPlane(shared.contactShadowTex, 0.44, 0.44, 0.65);
    stoolShadow.position.set(-5.18, 0.124, -2.75);
    const vaseShadow = createContactShadowPlane(shared.contactShadowTex, 0.38, 0.38, 0.68);
    vaseShadow.position.set(-4.78, 0.124, -2.62);
    const obj1Shadow = createContactShadowPlane(shared.contactShadowTex, 0.44, 0.34, 0.55);
    obj1Shadow.position.set(-3.96, 1.588, -2.82);
    cabinetGroup.add(cabShadow, stoolShadow, vaseShadow, obj1Shadow);
  }

  cabinetGroup.add(stoolTop, stoolLeg, tallVase, miniObj1);
  scene.add(cabinetGroup);

  const tableGroup = new THREE.Group();
  tableGroup.position.set(TABLE_CENTER[0], 0, TABLE_CENTER[2]);

  const tablePedestal = new THREE.Mesh(
    new THREE.BoxGeometry(4.05, 0.24, 2.05),
    shared.baseboardMat,
  );
  tablePedestal.position.y = 0.12;
  tablePedestal.castShadow = qualidade.shadows;
  tablePedestal.receiveShadow = qualidade.shadows;

  const stoneBorder = new THREE.Mesh(
    qualidade.beveledSlats
      ? new RoundedBoxGeometry(4.45, 0.14, 2.3, 1, 0.02)
      : new THREE.BoxGeometry(4.45, 0.14, 2.3),
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.84 }),
  );
  stoneBorder.position.y = 0.31;
  stoneBorder.castShadow = qualidade.shadows;
  stoneBorder.receiveShadow = qualidade.shadows;

  const creamRug = new THREE.Mesh(
    new THREE.BoxGeometry(3.65, 0.025, 1.8),
    new THREE.MeshStandardMaterial({
      map: rugTex,
      bumpMap: rugBumpTex,
      bumpScale: 0.008,
      roughness: 0.92,
      envMapIntensity: 0.22,
    }),
  );
  creamRug.position.y = 0.39;
  creamRug.receiveShadow = qualidade.shadows;

  if (qualidade.contactShadows) {
    const tableShadow = createContactShadowPlane(shared.contactShadowTex, 4.65, 2.45, 0.65);
    tableShadow.position.y = 0.005;
    tableGroup.add(tableShadow);
  }

  tableGroup.add(tablePedestal, stoneBorder, creamRug);
  scene.add(tableGroup);

  return {
    cabWoodMat,
    stoneTex,
    stepAmbient: (elapsedSec) => {
      if (!qualidade.ambientAnimations) return;
      flowerPivot.rotation.z = Math.sin(elapsedSec * 0.9) * 0.035;
    },
    dispose: () => {
      stoneTex.dispose();
      rugTex.dispose();
      rugBumpTex?.dispose();
      aoGradientTex.dispose();
      caneTextures.dispose();
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
