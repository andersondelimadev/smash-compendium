import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Game Boy Advance: horizontal, índigo, tela larga ao centro, direcional à esquerda e A/B à direita. */
export function criarGba(): THREE.Group {
  const g = new THREE.Group();
  const body = 0x5a4fa8, bezel = 0x3a3a44, screen = 0x9fb86e, dark = 0x23232a, grey = 0x8a8aa0;
  const W = 0.144, H = 0.082, D = 0.025;
  const b = new THREE.Group();
  b.add(rbox(W, H, D, 0.01, body, 0, H / 2, 0, 3));
  b.add(rbox(0.07, 0.054, 0.003, 0.003, bezel, 0, 0.042, D / 2 - 0.0006));
  b.add(rbox(0.058, 0.04, 0.002, 0.001, screen, 0, 0.042, D / 2 + 0.0012));
  b.add(rbox(0.018, 0.005, 0.004, 0.002, dark, -0.054, 0.042, D / 2 + 0.0008));
  b.add(rbox(0.005, 0.018, 0.004, 0.002, dark, -0.054, 0.042, D / 2 + 0.0008));
  b.add(cyl(0.0068, 0.0068, 0.005, grey, 0.056, 0.04, D / 2 + 0.001, 16).rotateX(Math.PI / 2));
  b.add(cyl(0.0068, 0.0068, 0.005, grey, 0.044, 0.032, D / 2 + 0.001, 16).rotateX(Math.PI / 2));
  for (const x of [-0.048, -0.038]) { const p = rbox(0.012, 0.003, 0.003, 0.0015, dark, x, 0.014, D / 2 + 0.0008); p.rotation.z = 0.5; b.add(p); }
  b.rotation.x = -0.9; g.add(b);
  g.add(rbox(0.144, 0.006, 0.04, 0.003, body, 0, 0.003, 0.012));
  return g;
}
