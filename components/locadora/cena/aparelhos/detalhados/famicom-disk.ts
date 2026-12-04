import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Famicom Disk System: Famicom creme e vermelho sobre a unidade de disco escura. */
export function criarFamicomDisk(): THREE.Group {
  const g = new THREE.Group();
  const cream = 0xe3dcc4, red = 0xa11b22, drive = 0x2a2523, dark = 0x1a1a1c, grey = 0x8a8680;
  g.add(rbox(0.27, 0.05, 0.2, 0.006, drive, 0, 0.025, 0, 2));
  g.add(rbox(0.12, 0.006, 0.004, 0.002, dark, 0.02, 0.03, 0.101));                // fenda do disco
  g.add(rbox(0.026, 0.012, 0.004, 0.002, grey, -0.1, 0.03, 0.101));
  g.add(rbox(0.24, 0.045, 0.16, 0.008, cream, 0, 0.0725, -0.01, 2));             // Famicom
  g.add(rbox(0.241, 0.012, 0.161, 0.006, red, 0, 0.06, -0.01, 2));              // faixa vermelha
  g.add(rbox(0.1, 0.003, 0.06, 0.003, dark, 0.04, 0.097, -0.03));                 // vão do cartucho
  g.add(rbox(0.03, 0.008, 0.02, 0.003, red, -0.08, 0.098, 0.04));
  g.add(rbox(0.014, 0.01, 0.014, 0.003, grey, -0.04, 0.098, 0.05));
  return g;
}
