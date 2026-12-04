import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Helpers dos consoles detalhados. Cada peça vira uma malha cuja cor fica em userData.cor;
 * no fim, tudo é mesclado numa única geometria com cores por vértice (1 draw call por aparelho).
 * Unidades: metros (o ajuste de escala para a cena é feito em index.ts).
 */
export type Cor = number;

function marca(m: THREE.Mesh, cor: Cor): THREE.Mesh {
  m.userData.cor = cor;
  return m;
}

/** Caixa de cantos arredondados centrada em (x, y, z). Poucos segmentos para manter leve. */
export function rbox(
  w: number, h: number, d: number, r: number, cor: Cor,
  x = 0, y = 0, z = 0, seg = 2,
): THREE.Mesh {
  const raio = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const m = marca(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, Math.min(seg, 3), raio)), cor);
  m.position.set(x, y, z);
  return m;
}

export function cyl(
  rt: number, rb: number, h: number, cor: Cor,
  x = 0, y = 0, z = 0, seg = 16,
): THREE.Mesh {
  const m = marca(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, Math.min(seg, 20))), cor);
  m.position.set(x, y, z);
  return m;
}

export function malha(geo: THREE.BufferGeometry, cor: Cor): THREE.Mesh {
  return marca(new THREE.Mesh(geo), cor);
}

/** Corpo extrudado a partir do perfil lateral [[z, y], ...] (z positivo = frente), com largura em x. */
export function corpoPerfil(
  pts: Array<[number, number]>, largura: number, cor: Cor,
  { bisel = 0.004 }: { bisel?: number } = {},
): THREE.Mesh {
  const sh = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? sh.lineTo(-z, y) : sh.moveTo(-z, y)));
  sh.closePath();
  const ge = new THREE.ExtrudeGeometry(sh, {
    depth: largura - 2 * bisel, bevelEnabled: true, bevelSize: bisel, bevelThickness: bisel,
    bevelSegments: 2, curveSegments: 4,
  });
  ge.translate(0, 0, -(largura - 2 * bisel) / 2);
  ge.rotateY(Math.PI / 2);
  return marca(new THREE.Mesh(ge), cor);
}

/** Junta todas as peças do grupo numa só geometria (posição, normal e cor por vértice). */
export function mesclarGrupo(grupo: THREE.Object3D): THREE.BufferGeometry {
  grupo.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [];
  grupo.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    let g = mesh.geometry.clone();
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(mesh.matrixWorld);
    const limpa = new THREE.BufferGeometry();
    limpa.setAttribute("position", g.getAttribute("position"));
    limpa.setAttribute("normal", g.getAttribute("normal"));
    const n = g.getAttribute("position").count;
    limpa.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const c = new THREE.Color(mesh.userData.cor as number);
    const cores = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { cores[i * 3] = c.r; cores[i * 3 + 1] = c.g; cores[i * 3 + 2] = c.b; }
    limpa.setAttribute("color", new THREE.BufferAttribute(cores, 3));
    geos.push(limpa);
    g.dispose();
  });
  const unida = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  return unida ?? new THREE.BoxGeometry(0.2, 0.1, 0.2);
}
