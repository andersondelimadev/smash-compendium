import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Nintendo DS Lite aberto: duas telas empilhadas, branco, com direcional e ABXY. */
export function criarDS(): THREE.Group {
  const g = new THREE.Group();
  const white = 0xf0f0ee, screen = 0x0b0e14, bezel = 0x2a2d35, dark = 0x2a2a30, grey = 0xb4b4b8;
  const W = 0.133;
  const baixo = new THREE.Group();   // metade de baixo (deitada)
  baixo.add(rbox(W, 0.012, 0.073, 0.005, white, 0, 0.006, 0.04, 2));
  baixo.add(rbox(0.058, 0.002, 0.044, 0.002, screen, 0, 0.013, 0.04));
  baixo.add(rbox(0.018, 0.003, 0.005, 0.002, dark, -0.048, 0.0135, 0.04));
  baixo.add(rbox(0.005, 0.003, 0.018, 0.002, dark, -0.048, 0.0135, 0.04));
  for (const [x, z] of [[0.045, 0.04], [0.04, 0.047], [0.04, 0.033], [0.035, 0.04]] as Array<[number, number]>) baixo.add(cyl(0.0035, 0.0035, 0.002, grey, x, 0.0135, z, 10));
  g.add(baixo);
  const cima = new THREE.Group();     // tampa inclinada para trás
  cima.position.set(0, 0.012, 0.0);
  cima.add(rbox(W, 0.01, 0.073, 0.005, white, 0, 0.005, -0.0365, 2));
  cima.add(rbox(0.058, 0.002, 0.044, 0.002, screen, 0, 0.0108, -0.0365));
  cima.add(rbox(0.07, 0.0015, 0.05, 0.002, bezel, 0, 0.0102, -0.0365));
  cima.rotation.x = 1.75;             // quase em pé, levemente inclinada
  g.add(cima);
  return g;
}
