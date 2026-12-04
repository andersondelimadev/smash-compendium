import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";
/** Game Boy original (DMG): cinza, moldura escura, tela verde, direcional e botões. Metros. Fica deitado de costas inclinado. */
export function criarGameBoy() {
  const g = new THREE.Group(); g.name = 'GameBoy';
  const grey = 0xc9c8c2;
  const bezel = 0x6b6f78;
  const screen = 0x9bb36a;
  const dark = 0x2a2a30;
  const mag = 0x9b1f55;
  const W = 0.09, H = 0.148, D = 0.032;
  const body = new THREE.Group();
  body.add(rbox(W, H, D, 0.006, grey, 0, H / 2, 0, 5));
  body.add(rbox(0.074, 0.056, 0.003, 0.003, bezel, 0, 0.108, D / 2 - 0.0006));
  body.add(rbox(0.046, 0.04, 0.002, 0.001, screen, 0, 0.108, D / 2 + 0.0012));
  // direcional (cruz)
  body.add(rbox(0.022, 0.007, 0.004, 0.002, dark, -0.026, 0.056, D / 2 + 0.0008));
  body.add(rbox(0.007, 0.022, 0.004, 0.002, dark, -0.026, 0.056, D / 2 + 0.0008));
  // A e B
  body.add(cyl(0.0085, 0.0085, 0.005, mag, 0.03, 0.052, D / 2 + 0.001, 20).rotateX(Math.PI / 2));
  body.add(cyl(0.0085, 0.0085, 0.005, mag, 0.012, 0.045, D / 2 + 0.001, 20).rotateX(Math.PI / 2));
  // start e select inclinados
  for (const x of [-0.013, 0.013]) { const p = rbox(0.016, 0.004, 0.003, 0.0015, dark, x, 0.026, D / 2 + 0.0008); p.rotation.z = 0.5; body.add(p); }
  // grade do alto-falante
  for (let i = 0; i < 6; i++) { const l = rbox(0.002, 0.026, 0.002, 0.001, dark, 0.026 + i * 0.0045, 0.012, D / 2 + 0.0006); l.rotation.z = -0.5; body.add(l); }
  body.rotation.x = -0.22;             // inclinado para trás, apoiado na base
  g.add(body);
  g.add(rbox(0.09, 0.008, 0.045, 0.003, grey, 0, 0.004, -0.004)); // pé de apoio
  return g;
}
