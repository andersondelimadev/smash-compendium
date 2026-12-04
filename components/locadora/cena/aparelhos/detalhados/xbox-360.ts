import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Xbox 360: branco brilhante, bandeja do disco e botão de ligar redondo. */
export function criarXbox360(): THREE.Group {
  const g = new THREE.Group();
  const white = 0xf0f0ee, shade = 0xd4d4d2, black = 0x15151a, green = 0x5fd16a, grey = 0x9a9ca2;
  g.add(rbox(0.31, 0.077, 0.26, 0.016, white, 0, 0.0385, 0, 4));
  g.add(rbox(0.3, 0.003, 0.25, 0.012, shade, 0, 0.0785, 0, 2));
  g.add(rbox(0.12, 0.016, 0.003, 0.004, black, -0.05, 0.05, 0.131));          // bandeja do disco
  g.add(cyl(0.011, 0.011, 0.004, grey, 0.085, 0.052, 0.131, 20).rotateX(Math.PI / 2));
  g.add(cyl(0.007, 0.007, 0.0035, green, 0.085, 0.052, 0.1335, 16).rotateX(Math.PI / 2));
  g.add(rbox(0.012, 0.009, 0.004, 0.003, grey, 0.115, 0.052, 0.131));
  g.add(rbox(0.05, 0.014, 0.003, 0.003, black, 0.05, 0.022, 0.131));          // USB
  for (let i = 0; i < 9; i++) g.add(rbox(0.2, 0.0015, 0.0025, 0.0008, shade, 0, 0.0805, -0.09 + i * 0.02));
  return g;
}
