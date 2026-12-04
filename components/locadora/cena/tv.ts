import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  TV_SCREEN_CENTER,
  TV_SCREEN_HEIGHT,
  TV_SCREEN_WIDTH,
  clamp,
} from "@/lib/locadora/layout";
import type { QualidadeConfig } from "@/lib/locadora/qualidade";
import type { TvScreenRect } from "../HUD";
import { createContactShadowPlane, drawTvScreenIdle, drawTvStatic } from "./texturas/geradores";

export interface TvBundle {
  tvGroup: THREE.Group;
  drawStaticFrame: () => void;
  setIdleScreen: () => void;
  setLedActive: (active: boolean) => void;
  projectTvRect: (camera: THREE.Camera, domElement: HTMLCanvasElement) => TvScreenRect | null;
  dispose: () => void;
}

/** Constrói a TV de tubo 16:9 com vidro escuro reflexivo, emissão HDR seletiva para bloom e sombras de contato. */
export function buildTv(
  scene: THREE.Scene,
  shared: {
    smallPotMat: THREE.MeshStandardMaterial;
    leafMat: THREE.MeshStandardMaterial;
    stoneTex: THREE.CanvasTexture;
    contactShadowTex: THREE.CanvasTexture;
  },
  qualidade: QualidadeConfig,
): TvBundle {
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  const tvGroup = new THREE.Group();
  const tvGrayMat = new THREE.MeshStandardMaterial({
    color: 0x6e737d,
    roughness: 0.48,
    metalness: 0.14,
    envMapIntensity: 0.45,
  });
  const tvBezelMat = new THREE.MeshStandardMaterial({
    color: 0x14161d,
    roughness: 0.48,
    metalness: 0.1,
    envMapIntensity: 0.4,
  });
  localMats.push(tvGrayMat, tvBezelMat);

  const cabinetGeo = qualidade.beveledSlats
    ? new RoundedBoxGeometry(3.64, 2.08, 0.72, 1, 0.03)
    : new THREE.BoxGeometry(3.64, 2.08, 0.72);
  const tvCabinet = new THREE.Mesh(cabinetGeo, tvGrayMat);
  tvCabinet.position.set(TV_SCREEN_CENTER[0], TV_SCREEN_CENTER[1], -2.92);
  tvCabinet.castShadow = qualidade.shadows;
  tvCabinet.receiveShadow = qualidade.shadows;

  const bezelGeo = qualidade.beveledSlats
    ? new RoundedBoxGeometry(3.36, 1.94, 0.08, 1, 0.015)
    : new THREE.BoxGeometry(3.36, 1.94, 0.08);
  const tvBezel = new THREE.Mesh(bezelGeo, tvBezelMat);
  tvBezel.position.set(TV_SCREEN_CENTER[0], TV_SCREEN_CENTER[1], -2.57);
  localGeos.push(cabinetGeo, bezelGeo);

  const screenGeo = new THREE.PlaneGeometry(TV_SCREEN_WIDTH, TV_SCREEN_HEIGHT, 16, 9);
  const posAttr = screenGeo.attributes.position;
  if (posAttr) {
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i) / (TV_SCREEN_WIDTH / 2);
      const vy = posAttr.getY(i) / (TV_SCREEN_HEIGHT / 2);
      const bulge = 0.032 * Math.max(0, 1 - vx * vx * 0.75) * Math.max(0, 1 - vy * vy * 0.75);
      posAttr.setZ(i, bulge);
    }
    screenGeo.computeVertexNormals();
  }
  localGeos.push(screenGeo);

  const tvCanvas = document.createElement("canvas");
  tvCanvas.width = 320;
  tvCanvas.height = 180;
  const tvCtx = tvCanvas.getContext("2d")!;
  drawTvScreenIdle(tvCtx, tvCanvas.width, tvCanvas.height);
  const tvTex = new THREE.CanvasTexture(tvCanvas);
  tvTex.colorSpace = THREE.SRGBColorSpace;

  // Tela de vidro escuro com reflexo ambiente suave e emissão HDR só quando TV/estática estiver ativa
  const tvScreenMat =
    qualidade.materialTier === "physical"
      ? new THREE.MeshPhysicalMaterial({
          color: 0x07090e,
          roughness: 0.28,
          clearcoat: 0.18,
          clearcoatRoughness: 0.28,
          envMapIntensity: 0.45,
          emissiveMap: tvTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.85,
        })
      : qualidade.materialTier === "standard"
        ? new THREE.MeshStandardMaterial({
            color: 0x07090e,
            roughness: 0.3,
            envMapIntensity: 0.42,
            emissiveMap: tvTex,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.85,
          })
        : new THREE.MeshBasicMaterial({ map: tvTex });
  localMats.push(tvScreenMat);

  const tvScreenMesh = new THREE.Mesh(screenGeo, tvScreenMat);
  tvScreenMesh.position.set(TV_SCREEN_CENTER[0], TV_SCREEN_CENTER[1], TV_SCREEN_CENTER[2]);

  const tvLedMat = new THREE.MeshBasicMaterial({ color: 0x4b5563 });
  const tvLed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), tvLedMat);
  tvLed.rotation.x = Math.PI / 2;
  tvLed.position.set(TV_SCREEN_CENTER[0] + 1.48, TV_SCREEN_CENTER[1] - 0.96, -2.54);
  localMats.push(tvLedMat);

  // Botões frontais e grade de alto-falante na moldura inferior da TV
  const buttonMat = new THREE.MeshStandardMaterial({ color: 0x4b505c, roughness: 0.4, metalness: 0.3 });
  const slitMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9 });
  localMats.push(buttonMat, slitMat);
  if (qualidade.nivel !== "economica") {
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.025), buttonMat);
      btn.position.set(TV_SCREEN_CENTER[0] + 0.92 + b * 0.11, TV_SCREEN_CENTER[1] - 0.96, -2.54);
      tvGroup.add(btn);
    }
    for (let g = 0; g < 6; g++) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.02), slitMat);
      slit.position.set(TV_SCREEN_CENTER[0] - 1.56 + g * 0.14, TV_SCREEN_CENTER[1] - 0.96, -2.54);
      tvGroup.add(slit);
    }
  }

  const tvTopPot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 10), shared.smallPotMat);
  tvTopPot.position.set(TV_SCREEN_CENTER[0], 2.49, -2.85);
  const tvTopPlant = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 10), shared.leafMat);
  tvTopPlant.position.set(TV_SCREEN_CENTER[0], 2.63, -2.85);

  const stoneBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.24, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.85 }),
  );
  stoneBase.position.set(5.16, 0.24, -2.85);

  // Lanterna de pedra japonesa (tōrō): base, haste, caixa de luz com janelas acesas, telhado e pináculo
  const toroStone = new THREE.MeshStandardMaterial({ map: shared.stoneTex, roughness: 0.9 });
  const toroGlow = new THREE.MeshBasicMaterial({ color: 0xffc16a });
  const toroDark = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.9 });
  localMats.push(toroStone, toroGlow, toroDark);
  const toro = new THREE.Group();
  toro.position.set(5.16, 0.36, -2.85);
  const peca = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = qualidade.shadows;
    m.receiveShadow = qualidade.shadows;
    localGeos.push(geo);
    toro.add(m);
    return m;
  };
  peca(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 8), toroStone, 0.05);                 // base
  peca(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 10), toroStone, 0.4);                // haste
  peca(new THREE.TorusGeometry(0.085, 0.022, 6, 14), toroStone, 0.5).rotation.x = Math.PI / 2; // anel da haste
  peca(new THREE.CylinderGeometry(0.26, 0.2, 0.07, 8), toroStone, 0.69);                // prato superior
  const caixa = peca(new THREE.BoxGeometry(0.28, 0.26, 0.28), toroStone, 0.855);         // caixa da luz
  caixa.rotation.y = Math.PI / 8;
  for (const [dx, dz, ry] of [[0, 0.142, 0], [0.142, 0, Math.PI / 2], [-0.142, 0, Math.PI / 2], [0, -0.142, 0]] as Array<[number, number, number]>) {
    const janela = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.15), toroGlow);
    janela.position.set(dx, 0.855, dz);
    janela.rotation.y = ry;
    localGeos.push(janela.geometry);
    toro.add(janela);
  }
  peca(new THREE.ConeGeometry(0.42, 0.22, 4), toroDark, 1.095).rotation.y = Math.PI / 4;   // telhado
  peca(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 10), toroStone, 0.965);                  // beiral
  peca(new THREE.SphereGeometry(0.06, 10, 8), toroStone, 1.26);                           // pináculo
  tvGroup.add(toro);

  if (qualidade.contactShadows) {
    const tvShadow = createContactShadowPlane(shared.contactShadowTex, 3.85, 0.95, 0.7);
    tvShadow.position.set(TV_SCREEN_CENTER[0], 0.125, -2.92);
    const stoneShadow = createContactShadowPlane(shared.contactShadowTex, 0.72, 0.68, 0.65);
    stoneShadow.position.set(5.16, 0.125, -2.85);
    const topPotShadow = createContactShadowPlane(shared.contactShadowTex, 0.26, 0.26, 0.55);
    topPotShadow.position.set(TV_SCREEN_CENTER[0], 2.424, -2.85);
    tvGroup.add(tvShadow, stoneShadow, topPotShadow);
  }

  tvGroup.add(tvCabinet, tvBezel, tvScreenMesh, tvLed, tvTopPot, tvTopPlant, stoneBase);
  scene.add(tvGroup);

  return {
    tvGroup,
    drawStaticFrame: () => {
      drawTvStatic(tvCtx, tvCanvas.width, tvCanvas.height);
      tvTex.needsUpdate = true;
      if ("emissiveIntensity" in tvScreenMat) {
        tvScreenMat.emissiveIntensity = 1.75;
      }
    },
    setIdleScreen: () => {
      drawTvScreenIdle(tvCtx, tvCanvas.width, tvCanvas.height);
      tvTex.needsUpdate = true;
      if ("emissiveIntensity" in tvScreenMat) {
        tvScreenMat.emissiveIntensity = 0.85;
      }
    },
    setLedActive: (active) => {
      if (active) {
        tvLedMat.color.setRGB(0.28, 1.85, 0.48);
        if ("emissiveIntensity" in tvScreenMat) {
          tvScreenMat.emissiveIntensity = 1.75;
        }
      } else {
        tvLedMat.color.setHex(0x4b5563);
        if ("emissiveIntensity" in tvScreenMat) {
          tvScreenMat.emissiveIntensity = 0.85;
        }
      }
    },
    projectTvRect: (camera, domElement) => {
      const rect = domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const halfW = TV_SCREEN_WIDTH / 2;
      const halfH = TV_SCREEN_HEIGHT / 2;
      const corners = [
        new THREE.Vector3(TV_SCREEN_CENTER[0] - halfW, TV_SCREEN_CENTER[1] + halfH, TV_SCREEN_CENTER[2]),
        new THREE.Vector3(TV_SCREEN_CENTER[0] + halfW, TV_SCREEN_CENTER[1] + halfH, TV_SCREEN_CENTER[2]),
        new THREE.Vector3(TV_SCREEN_CENTER[0] - halfW, TV_SCREEN_CENTER[1] - halfH, TV_SCREEN_CENTER[2]),
        new THREE.Vector3(TV_SCREEN_CENTER[0] + halfW, TV_SCREEN_CENTER[1] - halfH, TV_SCREEN_CENTER[2]),
      ];

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      camera.updateMatrixWorld();
      for (const c of corners) {
        c.project(camera);
        const sx = ((c.x + 1) / 2) * rect.width;
        const sy = ((-c.y + 1) / 2) * rect.height;
        minX = Math.min(minX, sx);
        maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy);
        maxY = Math.max(maxY, sy);
      }

      const w = Math.max(200, Math.round(maxX - minX));
      const h = Math.max(200, Math.round(maxY - minY));
      const left = Math.round(clamp(rect.left + minX, 4, Math.max(4, window.innerWidth - w - 4)));
      const top = Math.round(clamp(rect.top + minY, 4, Math.max(4, window.innerHeight - h - 4)));
      return { left, top, width: w, height: h, visible: true };
    },
    dispose: () => {
      tvTex.dispose();
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}
