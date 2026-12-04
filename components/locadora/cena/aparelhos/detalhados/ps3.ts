import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** PlayStation 3 (slim): preto fosco, fenda do disco prateada. */
export function criarPS3(): THREE.Group {
  const g = new THREE.Group();
  const black = 0x161619, edge = 0x25252a, silver = 0xb9bcc2, blue = 0x3a7bff;
  g.add(rbox(0.29, 0.065, 0.29, 0.01, black, 0, 0.0325, 0, 3));
  g.add(rbox(0.285, 0.003, 0.285, 0.01, edge, 0, 0.066, 0, 2));
  g.add(rbox(0.1, 0.004, 0.003, 0.002, silver, 0.02, 0.04, 0.1455));          // fenda
  g.add(rbox(0.01, 0.004, 0.003, 0.0015, blue, -0.06, 0.04, 0.1455));
  g.add(rbox(0.012, 0.008, 0.004, 0.003, silver, 0.1, 0.032, 0.1455));        // power/eject
  g.add(rbox(0.012, 0.008, 0.004, 0.003, silver, 0.115, 0.032, 0.1455));
  for (let i = 0; i < 8; i++) g.add(rbox(0.2, 0.0015, 0.0025, 0.0008, edge, 0, 0.0675, -0.08 + i * 0.02));
  return g;
}
