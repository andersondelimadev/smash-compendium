import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** PSP: preta, tela larga central, direcional e botões nas laterais. */
export function criarPSP(): THREE.Group {
  const g = new THREE.Group();
  const black = 0x1b1b1f, bezel = 0x0c0c0f, screen = 0x23324a, grey = 0x4a4a52, red = 0x9a9a9f;
  const W = 0.17, H = 0.074, D = 0.019;
  const b = new THREE.Group();
  b.add(rbox(W, H, D, 0.008, black, 0, H / 2, 0, 3));
  b.add(rbox(0.1, 0.054, 0.002, 0.002, bezel, 0, 0.037, D / 2 + 0.0004));
  b.add(rbox(0.092, 0.048, 0.002, 0.001, screen, 0, 0.037, D / 2 + 0.0012));
  b.add(rbox(0.016, 0.005, 0.004, 0.002, grey, -0.07, 0.044, D / 2 + 0.0008));
  b.add(rbox(0.005, 0.016, 0.004, 0.002, grey, -0.07, 0.044, D / 2 + 0.0008));
  b.add(cyl(0.006, 0.006, 0.004, grey, -0.07, 0.022, D / 2 + 0.001, 14).rotateX(Math.PI / 2));
  for (const [x, y] of [[0.07, 0.054], [0.078, 0.046], [0.062, 0.046], [0.07, 0.038]] as Array<[number, number]>) b.add(cyl(0.0035, 0.0035, 0.003, red, x, y, D / 2 + 0.001, 10).rotateX(Math.PI / 2));
  b.rotation.x = -0.95; g.add(b);
  g.add(rbox(0.17, 0.006, 0.03, 0.003, black, 0, 0.003, 0.014));
  return g;
}
