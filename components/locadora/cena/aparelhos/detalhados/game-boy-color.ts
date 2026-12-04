import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Game Boy Color (roxo translúcido). */
export function criarGameBoyColor(): THREE.Group {
  const g = new THREE.Group();
  const purple = 0x6b4aa8, bezel = 0x4a4f5c, screen = 0x8ab060, dark = 0x2a2a30, mag = 0xb02f66;
  const W = 0.075, H = 0.133, D = 0.027;
  const b = new THREE.Group();
  b.add(rbox(W, H, D, 0.005, purple, 0, H / 2, 0, 2));
  b.add(rbox(0.062, 0.05, 0.003, 0.003, bezel, 0, 0.098, D / 2 - 0.0006));
  b.add(rbox(0.04, 0.036, 0.002, 0.001, screen, 0, 0.098, D / 2 + 0.0012));
  b.add(rbox(0.02, 0.006, 0.004, 0.002, dark, -0.022, 0.05, D / 2 + 0.0008));
  b.add(rbox(0.006, 0.02, 0.004, 0.002, dark, -0.022, 0.05, D / 2 + 0.0008));
  b.add(cyl(0.0075, 0.0075, 0.005, mag, 0.026, 0.046, D / 2 + 0.001, 16).rotateX(Math.PI / 2));
  b.add(cyl(0.0075, 0.0075, 0.005, mag, 0.01, 0.04, D / 2 + 0.001, 16).rotateX(Math.PI / 2));
  for (const x of [-0.011, 0.011]) { const p = rbox(0.014, 0.0035, 0.003, 0.0015, dark, x, 0.024, D / 2 + 0.0008); p.rotation.z = 0.5; b.add(p); }
  b.rotation.x = -0.22; g.add(b);
  g.add(rbox(0.075, 0.008, 0.04, 0.003, purple, 0, 0.004, -0.004));
  return g;
}
