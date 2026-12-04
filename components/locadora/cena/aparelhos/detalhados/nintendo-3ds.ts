import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Nintendo 3DS aberto: tela superior larga, aqua, com analógico e botões. */
export function criar3DS(): THREE.Group {
  const g = new THREE.Group();
  const aqua = 0x44b6d4, black = 0x14161b, screen = 0x090b10, dark = 0x23252c, grey = 0xd9dde2;
  const W = 0.16;
  const baixo = new THREE.Group();
  baixo.add(rbox(W, 0.012, 0.075, 0.005, aqua, 0, 0.006, 0.04, 2));
  baixo.add(rbox(0.066, 0.002, 0.05, 0.002, screen, 0.0, 0.013, 0.04));
  baixo.add(cyl(0.008, 0.008, 0.003, dark, -0.062, 0.0135, 0.04, 14));
  baixo.add(cyl(0.0035, 0.0035, 0.002, grey, 0.056, 0.0135, 0.04, 10));
  baixo.add(cyl(0.0035, 0.0035, 0.002, grey, 0.05, 0.0135, 0.047, 10));
  baixo.add(cyl(0.0035, 0.0035, 0.002, grey, 0.05, 0.0135, 0.033, 10));
  baixo.add(cyl(0.0035, 0.0035, 0.002, grey, 0.044, 0.0135, 0.04, 10));
  g.add(baixo);
  const cima = new THREE.Group();
  cima.position.set(0, 0.012, 0);
  cima.add(rbox(W, 0.01, 0.075, 0.005, aqua, 0, 0.005, -0.0375, 2));
  cima.add(rbox(0.1, 0.002, 0.056, 0.002, screen, 0, 0.0108, -0.0375));
  cima.add(rbox(0.145, 0.0015, 0.066, 0.002, black, 0, 0.0102, -0.0375));
  cima.rotation.x = 1.75;
  g.add(cima);
  return g;
}
