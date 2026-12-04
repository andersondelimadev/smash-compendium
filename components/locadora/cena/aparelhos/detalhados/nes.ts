import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** NES: caixa cinza com a portinhola preta do cartucho, botões e duas portas de controle. */
export function criarNES(): THREE.Group {
  const g = new THREE.Group();
  const grey = 0xc9c7c0, dark = 0x2b2b2e, black = 0x111113, red = 0xb3202a, shade = 0xa9a7a0;
  const W = 0.256, D = 0.2;
  g.add(rbox(W, 0.058, D, 0.006, grey, 0, 0.029, 0, 2));
  g.add(rbox(W * 0.98, 0.028, D * 0.97, 0.006, grey, 0, 0.072, 0, 2));
  g.add(rbox(W * 0.62, 0.003, D * 0.5, 0.004, dark, 0.02, 0.087, -0.02));            // tampo escuro
  g.add(rbox(W * 0.5, 0.032, 0.004, 0.003, black, 0.03, 0.058, D / 2 + 0.002));      // portinhola do cartucho
  g.add(rbox(W * 0.5, 0.004, 0.003, 0.002, red, 0.03, 0.079, D / 2 + 0.003));         // faixa vermelha
  g.add(rbox(0.026, 0.014, 0.004, 0.002, black, -0.1, 0.03, D / 2 + 0.002));          // portas de controle
  g.add(rbox(0.026, 0.014, 0.004, 0.002, black, -0.065, 0.03, D / 2 + 0.002));
  g.add(rbox(0.02, 0.01, 0.01, 0.003, shade, -0.1, 0.082, D / 2 - 0.01));              // power e reset
  g.add(rbox(0.02, 0.01, 0.01, 0.003, shade, -0.072, 0.082, D / 2 - 0.01));
  for (let i = 0; i < 7; i++) g.add(rbox(0.1, 0.0015, 0.002, 0.0008, shade, 0.04, 0.0875, -0.06 + i * 0.01));
  return g;
}
