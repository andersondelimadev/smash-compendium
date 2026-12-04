import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { formatarTextoRolos } from "@/lib/locadora/consoles";
import { CONSOLE_REGISTRY, type ConsoleKey } from "@/lib/locadora/games";
import { SHELF_WALL_Z, TV_SCREEN_CENTER } from "@/lib/locadora/layout";
import {
  SEMENTE_MADEIRA_PADRAO,
  gerarLayoutRipasParede,
  gerarLayoutTabuasPiso,
} from "@/lib/locadora/madeira";
import type { QualidadeConfig, TomMadeira } from "@/lib/locadora/qualidade";
import {
  applyPieceVertexColors,
  applyWindowToBoxUvs,
  createContactShadowPlane,
  createWoodMaterial,
  makeCalligraphyFrameTexture,
  makeContactShadowTexture,
  makeDustSpriteTexture,
  makeLinearAoGradientTexture,
  makePaperBumpTexture,
  makeScrollTexture,
  makeWoodMaterialMaps,
  makeWoodSlatTexture,
  transformGeometryUvs,
  type WoodMaterialMaps,
} from "./texturas/geradores";

export interface SalaBundle {
  tvGlow: THREE.PointLight;
  baseboardMat: THREE.MeshStandardMaterial;
  smallPotMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  woodSet: WoodMaterialMaps;
  contactShadowTex: THREE.CanvasTexture;
  tomMadeira: TomMadeira;
  setLivingScrollInfo: (
    consoleKey: ConsoleKey,
    games: ReadonlyArray<{
      releaseDateNtsc?: string | null;
      releaseDateJp?: string | null;
      releaseDatePal?: string | null;
    }>,
  ) => void;
  stepAmbient: (elapsedSec: number) => void;
  dispose: () => void;
}

/** Constrói a sala japonesa com ripas chanfradas em instância única, PBR compartilhado e luz quente. */
export function buildSala(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  qualidade: QualidadeConfig,
  counts: Record<ConsoleKey, number>,
  tomMadeira: TomMadeira,
): SalaBundle {
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  let envRT: THREE.WebGLRenderTarget | null = null;
  if (qualidade.useEnvMap) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.56;
    roomEnv.dispose();
    pmrem.dispose();
  }

  const ambient = new THREE.AmbientLight(
    0xffe8cb,
    qualidade.useEnvMap ? 0.32 : 0.82,
  );
  const hemi = new THREE.HemisphereLight(0xffe4c2, 0x352417, 0.48);
  const frontWarm = new THREE.DirectionalLight(
    0xfff0d8,
    qualidade.useEnvMap ? 0.8 : 0.88,
  );
  frontWarm.position.set(2.4, 4.8, 5.4);

  if (qualidade.shadows) {
    frontWarm.castShadow = true;
    frontWarm.shadow.mapSize.set(qualidade.shadowMapSize, qualidade.shadowMapSize);
    frontWarm.shadow.camera.near = 0.5;
    frontWarm.shadow.camera.far = 16;
    frontWarm.shadow.camera.left = -6.5;
    frontWarm.shadow.camera.right = 6.5;
    frontWarm.shadow.camera.top = 5;
    frontWarm.shadow.camera.bottom = -2;
    frontWarm.shadow.bias = -0.0005;
    frontWarm.shadow.normalBias = 0.02;
  }

  const tvGlow = new THREE.PointLight(0x6da6ff, 0, 7.2, 1.6);
  tvGlow.position.set(TV_SCREEN_CENTER[0], TV_SCREEN_CENTER[1], TV_SCREEN_CENTER[2] + 0.85);
  scene.add(ambient, hemi, frontWarm, tvGlow);

  // Conjunto PBR compartilhado (textura mestra vertical 1024×2048 Alta / 512×1024 demais; roughness 512×1024)
  const woodSet = makeWoodMaterialMaps(
    qualidade,
    tomMadeira,
    renderer.capabilities.getMaxAnisotropy(),
  );
  const contactShadowTex = makeContactShadowTexture();
  const baseboardAoTex = makeLinearAoGradientTexture();
  const flatWallSlatTex = !qualidade.beveledSlats
    ? makeWoodSlatTexture(1024, 512, tomMadeira, SEMENTE_MADEIRA_PADRAO)
    : null;
  const paperBumpTex = qualidade.nivel !== "economica" ? makePaperBumpTexture() : null;
  const frameTex = makeCalligraphyFrameTexture();

  // Piso de tábuas em paginação de tijolinho (juntas alternadas e janelas distintas) em 1 draw call
  const floorMat = createWoodMaterial(qualidade, woodSet, {
    roughness: 0.56,
    clearcoat: 0.13,
    clearcoatRoughness: 0.48,
    normalScale: 0.34,
    envMapIntensity: 0.48,
    vertexColors: qualidade.beveledSlats,
  });
  localMats.push(floorMat);

  if (qualidade.beveledSlats) {
    const floorSubGeo = new THREE.PlaneGeometry(24, 18);
    const floorSubMat = new THREE.MeshBasicMaterial({
      color: tomMadeira === "mel" ? 0x3b2210 : 0x0e0805,
    });
    const floorSub = new THREE.Mesh(floorSubGeo, floorSubMat);
    floorSub.rotation.x = -Math.PI / 2;
    floorSub.position.y = -0.015;
    localGeos.push(floorSubGeo);
    localMats.push(floorSubMat);
    scene.add(floorSub);

    const planksLayout = gerarLayoutTabuasPiso(24, 18, SEMENTE_MADEIRA_PADRAO + 101);
    const plankGeos: THREE.BufferGeometry[] = [];
    for (const plank of planksLayout) {
      const pGeo = new RoundedBoxGeometry(
        Math.max(0.25, plank.length - 0.016),
        0.024,
        Math.max(0.25, plank.width - 0.016),
        1,
        0.008,
      );
      applyWindowToBoxUvs(pGeo, plank.janela, true);
      applyPieceVertexColors(pGeo, plank.janela, { endDarken: true, horizontalPiece: true });
      pGeo.translate(plank.x, -0.012, plank.z);
      plankGeos.push(pGeo);
    }
    const mergedFloorGeo = mergeGeometries(plankGeos, false);
    for (const g of plankGeos) g.dispose();
    if (mergedFloorGeo) {
      localGeos.push(mergedFloorGeo);
      const floorMesh = new THREE.Mesh(mergedFloorGeo, floorMat);
      floorMesh.receiveShadow = qualidade.shadows;
      scene.add(floorMesh);
    }
  } else {
    const floorGeo = new THREE.PlaneGeometry(24, 18);
    transformGeometryUvs(floorGeo, { rotate90: true, repeatX: 1, repeatY: 1 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = qualidade.shadows;
    localGeos.push(floorGeo);
    scene.add(floor);
  }

  // Parede de ripas caneladas de 6–9 cm (40–55 visíveis), janelas UV distintas e variação orgânica em 1 draw call
  if (qualidade.beveledSlats) {
    const backGapGeo = new THREE.PlaneGeometry(18, 6.2);
    const backGapMat = new THREE.MeshBasicMaterial({
      color: tomMadeira === "mel" ? 0x3b2210 : 0x100906,
    });
    const backGap = new THREE.Mesh(backGapGeo, backGapMat);
    backGap.position.set(0, 3.05, SHELF_WALL_Z);
    localGeos.push(backGapGeo);
    localMats.push(backGapMat);
    scene.add(backGap);

    const slatsLayout = gerarLayoutRipasParede(18, SEMENTE_MADEIRA_PADRAO);
    const slatGeos: THREE.BufferGeometry[] = [];
    for (const slat of slatsLayout) {
      const sGeo = new RoundedBoxGeometry(slat.width, 6.2, 0.068, 1, 0.022);
      applyWindowToBoxUvs(sGeo, slat.janela, false);
      applyPieceVertexColors(sGeo, slat.janela, { endDarken: true });
      sGeo.rotateZ(slat.tiltRad);
      sGeo.translate(slat.x, 3.05, SHELF_WALL_Z + 0.036 + slat.depthOffset);
      slatGeos.push(sGeo);
    }

    const slatMat = createWoodMaterial(qualidade, woodSet, {
      roughness: 0.6,
      clearcoat: 0.12,
      clearcoatRoughness: 0.52,
      normalScale: 0.35,
      envMapIntensity: 0.48,
      vertexColors: true,
    });
    localMats.push(slatMat);

    const mergedWallGeo = mergeGeometries(slatGeos, false);
    for (const g of slatGeos) g.dispose();
    if (mergedWallGeo) {
      localGeos.push(mergedWallGeo);
      const wallMesh = new THREE.Mesh(mergedWallGeo, slatMat);
      wallMesh.castShadow = qualidade.shadows;
      wallMesh.receiveShadow = qualidade.shadows;
      scene.add(wallMesh);
    }
  } else {
    const wallGeo = new THREE.PlaneGeometry(18, 6.2);
    const wallMat = new THREE.MeshLambertMaterial({ map: flatWallSlatTex! });
    const backWall = new THREE.Mesh(wallGeo, wallMat);
    backWall.position.set(0, 3.05, SHELF_WALL_Z);
    localGeos.push(wallGeo);
    localMats.push(wallMat);
    scene.add(backWall);
  }

  const baseboardMat = new THREE.MeshStandardMaterial({
    color: tomMadeira === "mel" ? 0x5c3a20 : 0x241710,
    roughness: 0.78,
  });
  const baseboardGeo = new THREE.BoxGeometry(18, 0.16, 0.09);
  const baseboard = new THREE.Mesh(baseboardGeo, baseboardMat);
  baseboard.position.set(0, 0.08, SHELF_WALL_Z + 0.055);
  baseboard.receiveShadow = qualidade.shadows;
  const baseboardAoGeo = new THREE.PlaneGeometry(18, 0.22);
  const baseboardAoMat = new THREE.MeshBasicMaterial({
    map: baseboardAoTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const baseboardAo = new THREE.Mesh(baseboardAoGeo, baseboardAoMat);
  baseboardAo.rotation.x = -Math.PI / 2;
  baseboardAo.position.set(0, 0.004, SHELF_WALL_Z + 0.18);
  localGeos.push(baseboardGeo, baseboardAoGeo);
  localMats.push(baseboardMat, baseboardAoMat);
  scene.add(baseboard, baseboardAo);

  // Dois rolos kakejiku decorativos vivos (esquerdo: nome + grupo; direito: contagem + período)
  const rodMat = new THREE.MeshStandardMaterial({
    color: tomMadeira === "mel" ? 0x7c4e29 : 0x5c3d28,
    roughness: 0.62,
  });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xa6947a });
  localMats.push(rodMat, cordMat);

  const initInfo = formatarTextoRolos("Super Nintendo Entertainment System", []);
  const initSpec = CONSOLE_REGISTRY["Super Nintendo Entertainment System"];
  let leftScrollTex = makeScrollTexture(
    initInfo.esquerdaTitulo,
    initInfo.esquerdaSubtitulo,
    initSpec.neonColor,
  );
  let rightScrollTex = makeScrollTexture(
    `${counts["Super Nintendo Entertainment System"]} JOGOS`,
    initInfo.direitaSubtitulo,
    initSpec.neonColor,
  );

  const leftScrollMat = new THREE.MeshStandardMaterial({
    map: leftScrollTex,
    bumpMap: paperBumpTex,
    bumpScale: 0.004,
    roughness: 0.88,
  });
  const rightScrollMat = new THREE.MeshStandardMaterial({
    map: rightScrollTex,
    bumpMap: paperBumpTex,
    bumpScale: 0.004,
    roughness: 0.88,
  });
  localMats.push(leftScrollMat, rightScrollMat);

  const createScroll = (x: number, mat: THREE.MeshStandardMaterial) => {
    const group = new THREE.Group();
    group.position.set(x, 3.7, -3.48);
    group.scale.setScalar(0.5);

    const paperGeo = new THREE.PlaneGeometry(1.95, 1.08);
    const paper = new THREE.Mesh(paperGeo, mat);
    paper.castShadow = qualidade.shadows;

    const topRodGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.15, 10);
    const topRod = new THREE.Mesh(topRodGeo, rodMat);
    topRod.rotation.z = Math.PI / 2;
    topRod.position.y = 0.56;

    const bottomRodGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.18, 10);
    const bottomRod = new THREE.Mesh(bottomRodGeo, rodMat);
    bottomRod.rotation.z = Math.PI / 2;
    bottomRod.position.y = -0.56;

    const cordGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.95, 6);
    const cordL = new THREE.Mesh(cordGeo, cordMat);
    cordL.position.set(-0.46, 0.72, 0);
    cordL.rotation.z = -1.2;

    const cordR = new THREE.Mesh(cordGeo, cordMat);
    cordR.position.set(0.46, 0.72, 0);
    cordR.rotation.z = 1.2;

    localGeos.push(paperGeo, topRodGeo, bottomRodGeo, cordGeo);
    group.add(paper, topRod, bottomRod, cordL, cordR);
    scene.add(group);
  };

  createScroll(-5.75, leftScrollMat);
  createScroll(5.75, rightScrollMat);

  const frameGroup = new THREE.Group();
  frameGroup.position.set(0, 4.08, -3.46);
  frameGroup.scale.setScalar(0.72);
  const frameWoodMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.75 });
  const frameArtMat = new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.85 });
  const frameBoxGeo = new THREE.BoxGeometry(0.92, 0.92, 0.06);
  const frameArtGeo = new THREE.PlaneGeometry(0.8, 0.8);
  const frameBox = new THREE.Mesh(frameBoxGeo, frameWoodMat);
  frameBox.castShadow = qualidade.shadows;
  const frameArt = new THREE.Mesh(frameArtGeo, frameArtMat);
  frameArt.position.z = 0.032;
  localGeos.push(frameBoxGeo, frameArtGeo);
  localMats.push(frameWoodMat, frameArtMat);
  frameGroup.add(frameBox, frameArt);
  scene.add(frameGroup);

  // ---- Adornos: pixel-art emoldurado, lanternas de papel e cordão de luzes ----
  const pixelTexture = (rows: string[], pal: Record<string, string>) => {
    const n = rows.length;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d")!;
    g.fillStyle = pal["."] ?? "#2a2230";
    g.fillRect(0, 0, n, n);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const col = pal[ch];
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    return t;
  };
  const cogumelo = pixelTexture([
    "................", "......rrrr......", "....rrwwrrrr....", "...rrwwwwrrrr...",
    "..rrrwwwwrrrrr..", "..rwwrrrrrwwrr..", ".rrwwrrrrrwwrrr.", ".rrrrrrrrrrrrrr.",
    ".rrwwrrrrrwwrrr.", "..rrrrrrrrrrrr..", "....ssssssss....", "....sskssksss...",
    "....ssssssss....", "....ssssssss....", "................", "................",
  ], { ".": "#2f2a4a", r: "#d8352e", w: "#fff3e0", s: "#f0d9b0", k: "#2a1c14" });
  const estrela = pixelTexture([
    "................", ".......yy.......", "......yyyy......", "......yyyy......",
    ".yyyyyyyyyyyyyy.", "..yyyyyyyyyyyy..", "...yyykyykyyy...", "....yyyyyyyy....",
    "....yyyyyyyy....", "...yyyyyyyyyy...", "..yyyyy..yyyyy..", "..yyyy....yyyy..",
    ".yyy........yyy.", "................", "................", "................",
  ], { ".": "#1f3a5f", y: "#ffd23f", k: "#3a2a10" });
  const posterWood = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.7 });
  const posterGeo = new THREE.BoxGeometry(0.78, 0.78, 0.05);
  const posterArtGeo = new THREE.PlaneGeometry(0.66, 0.66);
  localGeos.push(posterGeo, posterArtGeo);
  localMats.push(posterWood);
  for (const [x, tex] of [[-5.75, cogumelo], [5.75, estrela]] as Array<[number, THREE.CanvasTexture]>) {
    const artMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    localMats.push(artMat);
    tex.anisotropy = 1;
    const grupo = new THREE.Group();
    grupo.position.set(x, 4.95, -3.48);
    const moldura = new THREE.Mesh(posterGeo, posterWood);
    moldura.castShadow = qualidade.shadows;
    const arte = new THREE.Mesh(posterArtGeo, artMat);
    arte.position.z = 0.028;
    grupo.add(moldura, arte);
    scene.add(grupo);
  }

  // Lanternas de papel penduradas (esferas achatadas com nervuras), brilho quente sem bloom
  const lanternBodyGeo = new THREE.SphereGeometry(0.2, 18, 12);
  lanternBodyGeo.scale(1, 1.18, 1);
  const lanternBodyMat = new THREE.MeshBasicMaterial({ color: tomMadeira === "mel" ? 0xffc87a : 0xe8a860 });
  const lanternRibGeo = new THREE.TorusGeometry(0.2, 0.006, 6, 24);
  const lanternRibMat = new THREE.MeshBasicMaterial({ color: 0xc27a3a });
  const lanternCapGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.035, 12);
  const lanternCapMat = new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.6 });
  const lanternCordGeo = new THREE.CylinderGeometry(0.004, 0.004, 1, 5);
  localGeos.push(lanternBodyGeo, lanternRibGeo, lanternCapGeo, lanternCordGeo);
  localMats.push(lanternBodyMat, lanternRibMat, lanternCapMat);
  for (const [lx, drop] of [[-3.3, 0.55], [3.3, 0.7], [0, 0.4]] as Array<[number, number]>) {
    const lantern = new THREE.Group();
    const y = 5.95 - drop;
    lantern.position.set(lx, y, -3.4);
    lantern.add(new THREE.Mesh(lanternBodyGeo, lanternBodyMat));
    for (const yy of [-0.12, 0, 0.12]) {
      const rib = new THREE.Mesh(lanternRibGeo, lanternRibMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = yy;
      rib.scale.setScalar(Math.sqrt(1 - (yy / 0.236) ** 2));
      lantern.add(rib);
    }
    const cap = new THREE.Mesh(lanternCapGeo, lanternCapMat);
    cap.position.y = 0.236;
    const capB = cap.clone();
    capB.position.y = -0.236;
    const cord = new THREE.Mesh(lanternCordGeo, cordMat);
    cord.scale.y = drop + 0.2;
    cord.position.y = 0.236 + (drop + 0.2) / 2;
    lantern.add(cap, capB, cord);
    scene.add(lantern);
  }

  // Cordão de luzes quentes em arco sobre a prateleira de cima
  const stringPts: THREE.Vector3[] = [];
  const bulbCount = 28;
  const stringY = (x: number) => 5.82 - 0.42 * (1 - (x / 5.6) ** 2);
  for (let i = 0; i <= 40; i++) {
    const x = -5.6 + (11.2 * i) / 40;
    stringPts.push(new THREE.Vector3(x, stringY(x), -3.52));
  }
  const stringGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stringPts), 60, 0.006, 5, false);
  const stringMat = new THREE.MeshBasicMaterial({ color: 0x2a211b });
  const bulbGeo = new THREE.SphereGeometry(0.034, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  const bulbTmp = new THREE.Object3D();
  const bulbCols = [0xffd27a, 0xffb86b, 0xfff0c2, 0xff9f7a];
  for (let i = 0; i < bulbCount; i++) {
    const x = -5.5 + (11 * i) / (bulbCount - 1);
    bulbTmp.position.set(x, stringY(x) - 0.04, -3.5);
    bulbTmp.updateMatrix();
    bulbs.setMatrixAt(i, bulbTmp.matrix);
    bulbs.setColorAt(i, new THREE.Color(bulbCols[i % bulbCols.length]!));
  }
  scene.add(new THREE.Mesh(stringGeo, stringMat), bulbs);
  localGeos.push(stringGeo, bulbGeo);
  localMats.push(stringMat, bulbMat);

  const smallPotMat = new THREE.MeshStandardMaterial({ color: 0x7a472e, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7837, roughness: 0.72 });
  const smallPlantGroup = new THREE.Group();
  smallPlantGroup.position.set(-5.25, 2.42, -2.62);
  const sPot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.14, 12), smallPotMat);
  sPot.position.y = 0.07;
  const sCrown = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), leafMat);
  sCrown.position.y = 0.24;
  sPot.castShadow = qualidade.shadows;
  sCrown.castShadow = qualidade.shadows;
  const plantContactShadow = createContactShadowPlane(contactShadowTex, 0.3, 0.3, 0.56);
  plantContactShadow.position.y = 0.004;
  smallPlantGroup.add(sPot, sCrown, plantContactShadow);
  scene.add(smallPlantGroup);

  // Partículas sutis de poeira no feixe de luz (somente Média e Alta)
  let dustPoints: THREE.Points | null = null;
  let dustTex: THREE.CanvasTexture | null = null;
  let dustBasePos: Float32Array | null = null;

  if (qualidade.dustCount > 0) {
    dustTex = makeDustSpriteTexture();
    const count = qualidade.dustCount;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 1] = 0.5 + Math.random() * 3.4;
      positions[i * 3 + 2] = -2.8 + Math.random() * 5.2;
    }
    dustBasePos = positions.slice();
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      map: dustTex,
      size: 0.065,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);
  }

  return {
    tvGlow,
    baseboardMat,
    smallPotMat,
    leafMat,
    woodSet,
    contactShadowTex,
    tomMadeira,
    setLivingScrollInfo: (consoleKey, games) => {
      const spec = CONSOLE_REGISTRY[consoleKey];
      const texto = formatarTextoRolos(consoleKey, games);

      const nextLeft = makeScrollTexture(
        texto.esquerdaTitulo,
        texto.esquerdaSubtitulo,
        spec.neonColor,
      );
      const nextRight = makeScrollTexture(
        texto.direitaTitulo,
        texto.direitaSubtitulo,
        spec.neonColor,
      );

      leftScrollMat.map = nextLeft;
      leftScrollMat.needsUpdate = true;
      rightScrollMat.map = nextRight;
      rightScrollMat.needsUpdate = true;

      leftScrollTex.dispose();
      rightScrollTex.dispose();
      leftScrollTex = nextLeft;
      rightScrollTex = nextRight;
    },
    stepAmbient: (elapsedSec) => {
      if (!qualidade.ambientAnimations) return;
      sCrown.rotation.z = Math.sin(elapsedSec * 1.1) * 0.04;
      if (dustPoints && dustBasePos) {
        const attr = dustPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < arr.length / 3; i++) {
          const bx = dustBasePos[i * 3]!;
          const by = dustBasePos[i * 3 + 1]!;
          arr[i * 3] = bx + Math.sin(elapsedSec * 0.35 + i) * 0.08;
          arr[i * 3 + 1] = by + Math.cos(elapsedSec * 0.28 + i * 1.3) * 0.06;
        }
        attr.needsUpdate = true;
      }
    },
    dispose: () => {
      if (envRT) {
        scene.environment = null;
        envRT.dispose();
      }
      woodSet.dispose();
      flatWallSlatTex?.dispose();
      contactShadowTex.dispose();
      baseboardAoTex.dispose();
      paperBumpTex?.dispose();
      leftScrollTex.dispose();
      rightScrollTex.dispose();
      frameTex.dispose();
      dustTex?.dispose();
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
      if (dustPoints) {
        dustPoints.geometry.dispose();
        (dustPoints.material as THREE.Material).dispose();
      }
    },
  };
}
