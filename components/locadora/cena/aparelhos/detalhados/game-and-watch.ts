import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Game & Watch: prateleira prateada com tela LCD, direcional e dois botões. */
export function criarGameAndWatch(): THREE.Group {
  const g = new THREE.Group();
  const silver = 0xc9c9ce, gold = 0xb9a35a, lcd = 0xaeb29a, dark = 0x232328, red = 0xb62a30;
  const W = 0.075, H = 0.113, D = 0.016;
  const b = new THREE.Group();
  b.add(rbox(W, H, D, 0.004, silver, 0, H / 2, 0, 2));
  b.add(rbox(0.06, 0.05, 0.002, 0.002, dark, 0, 0.082, D / 2 + 0.0004));
  b.add(rbox(0.05, 0.04, 0.002, 0.001, lcd, 0, 0.082, D / 2 + 0.0012));
  b.add(rbox(W, 0.006, 0.0025, 0.001, gold, 0, 0.052, D / 2 + 0.0008));
  b.add(rbox(0.016, 0.005, 0.004, 0.002, dark, -0.02, 0.03, D / 2 + 0.001));
  b.add(rbox(0.005, 0.016, 0.004, 0.002, dark, -0.02, 0.03, D / 2 + 0.001));
  b.add(cyl(0.0055, 0.0055, 0.004, red, 0.02, 0.034, D / 2 + 0.001, 14).rotateX(Math.PI / 2));
  b.add(cyl(0.0055, 0.0055, 0.004, red, 0.03, 0.024, D / 2 + 0.001, 14).rotateX(Math.PI / 2));
  b.rotation.x = -0.25; g.add(b);
  g.add(rbox(0.075, 0.008, 0.035, 0.003, silver, 0, 0.004, -0.003));
  return g;
}
