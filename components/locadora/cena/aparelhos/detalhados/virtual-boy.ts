import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Virtual Boy: visor preto com óculos vermelho sobre um tripé. */
export function criarVirtualBoy(): THREE.Group {
  const g = new THREE.Group();
  const black = 0x17171a, red = 0xc2262b, grey = 0x3a3a40;
  g.add(rbox(0.26, 0.095, 0.11, 0.012, black, 0, 0.13, 0, 3));                 // visor
  g.add(rbox(0.19, 0.07, 0.03, 0.012, red, 0, 0.13, 0.065, 3));               // máscara vermelha
  g.add(rbox(0.12, 0.034, 0.012, 0.008, black, 0, 0.13, 0.08, 2));            // visão dos olhos
  g.add(rbox(0.036, 0.012, 0.1, 0.004, grey, 0, 0.074, 0.02));                // haste inferior
  for (const sx of [-1, 1]) {
    const leg = rbox(0.008, 0.075, 0.008, 0.003, grey, sx * 0.05, 0.036, -0.03); leg.rotation.z = sx * 0.25; g.add(leg);
  }
  g.add(rbox(0.12, 0.008, 0.07, 0.003, grey, 0, 0.004, 0));                    // base
  return g;
}
