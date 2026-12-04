import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Wii U: console branco baixo e largo com a fenda do disco e luz azul. */
export function criarWiiU(): THREE.Group {
  const g = new THREE.Group();
  const white = 0xf2f2f0, black = 0x15151a, shade = 0xd8d8d6, blue = 0x3fb5ff;
  g.add(rbox(0.172, 0.046, 0.269, 0.01, white, 0, 0.023, 0, 3));
  g.add(rbox(0.17, 0.004, 0.265, 0.01, shade, 0, 0.0475, 0, 2));               // tampo
  g.add(rbox(0.1, 0.004, 0.003, 0.0015, black, 0, 0.034, 0.135));              // fenda do disco
  g.add(rbox(0.012, 0.004, 0.003, 0.0015, blue, 0.07, 0.034, 0.135));          // LED
  g.add(rbox(0.012, 0.006, 0.003, 0.0015, black, -0.07, 0.034, 0.135));        // botão
  for (let i = 0; i < 7; i++) g.add(rbox(0.12, 0.0015, 0.0025, 0.0008, shade, 0, 0.0505, -0.06 + i * 0.012));
  return g;
}
