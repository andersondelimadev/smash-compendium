import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** PlayStation 1: cinza, tampa circular do disco e botões frontais. */
export function criarPS1(): THREE.Group {
  const g = new THREE.Group();
  const grey = 0xb4b4b6, dark = 0x2e2e32, black = 0x151518, shade = 0x9a9a9e;
  const W = 0.27, D = 0.185;
  g.add(rbox(W, 0.05, D, 0.008, grey, 0, 0.025, 0, 3));
  g.add(rbox(W * 0.99, 0.012, D * 0.99, 0.008, shade, 0, 0.056, 0, 2));
  g.add(cyl(0.056, 0.056, 0.01, dark, -0.03, 0.065, -0.005, 36));           // tampa do disco
  g.add(cyl(0.05, 0.05, 0.003, grey, -0.03, 0.0715, -0.005, 36));
  g.add(cyl(0.012, 0.012, 0.004, dark, -0.03, 0.074, -0.005, 20));
  g.add(rbox(0.03, 0.008, 0.012, 0.003, dark, 0.085, 0.064, 0.02));        // abrir
  g.add(rbox(0.014, 0.008, 0.014, 0.003, shade, 0.105, 0.064, 0.05));      // power
  g.add(rbox(0.014, 0.008, 0.014, 0.003, shade, 0.075, 0.064, 0.05));      // reset
  g.add(rbox(0.04, 0.014, 0.004, 0.002, black, -0.06, 0.02, D / 2 + 0.001)); // portas de controle
  g.add(rbox(0.04, 0.014, 0.004, 0.002, black, 0.0, 0.02, D / 2 + 0.001));
  return g;
}
