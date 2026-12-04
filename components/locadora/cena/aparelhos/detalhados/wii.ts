import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";
/** Wii: placa branca em pé, fenda do disco com luz azul e base. Metros. */
export function criarWii() {
  const g = new THREE.Group(); g.name = 'Wii';
  const white = 0xf3f3f1;
  const black = 0x15151a;
  const blue = 0x3fb5ff;
  const W = 0.044, H = 0.157, D = 0.215;
  g.add(rbox(0.07, 0.006, 0.12, 0.003, white, 0, 0.003, 0));                    // base / suporte
  g.add(rbox(W, H, D, 0.012, white, 0, 0.006 + H / 2, 0, 6));
  // fenda do disco e luz azul
  g.add(rbox(0.004, 0.09, 0.002, 0.001, black, 0, 0.006 + H * 0.5, D / 2 + 0.0025));
  g.add(rbox(W * 0.5, 0.004, 0.003, 0.0015, blue, 0, 0.006 + H * 0.2, D / 2 + 0.0015));
  // botões na face superior frontal
  g.add(rbox(0.012, 0.003, 0.012, 0.0015, black, 0, 0.006 + H + 0.0005, D * 0.3));
  g.add(rbox(0.01, 0.003, 0.008, 0.0015, black, 0, 0.006 + H + 0.0005, D * 0.4));
  return g;
}
