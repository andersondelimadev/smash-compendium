import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";
/** GameCube (índigo): cubo com a tampa circular do disco, alça traseira e quatro portas na frente. Metros. */
export function criarGameCube() {
  const g = new THREE.Group(); g.name = 'GameCube';
  const indigo = 0x4a3d8c;
  const indigoDark = 0x3a2f72;
  const black = 0x111114;
  const silver = 0xb8bac0;
  const W = 0.15, H = 0.11, D = 0.161;
  g.add(rbox(W, H, D, 0.014, indigo, 0, H / 2, 0, 6));
  // tampa circular do disco, ligeiramente rebaixada
  g.add(cyl(0.062, 0.062, 0.003, indigoDark, 0, H, -0.005, 40));
  g.add(cyl(0.055, 0.055, 0.003, silver, 0, H + 0.002, -0.005, 40));
  const ring = malha(new THREE.TorusGeometry(0.058, 0.0018, 8, 40), black); ring.rotation.x = Math.PI / 2; ring.position.set(0, H + 0.0025, -0.005); g.add(ring);
  g.add(cyl(0.012, 0.012, 0.004, black, 0, H + 0.0045, -0.005, 20)); // eixo central
  // botão de abertura e alça
  g.add(rbox(0.026, 0.006, 0.012, 0.003, silver, 0, H + 0.002, 0.066));
  g.add(rbox(0.07, 0.008, 0.022, 0.004, black, 0, H + 0.002, -0.07));           // vão da alça
  g.add(rbox(0.07, 0.014, 0.006, 0.003, indigo, 0, H + 0.008, -0.075));        // alça
  // frente: quatro portas planas e memória
  for (let i = 0; i < 4; i++) g.add(rbox(0.026, 0.008, 0.004, 0.002, black, (i - 1.5) * 0.033, 0.015, D / 2 + 0.0005));
  g.add(rbox(0.02, 0.008, 0.004, 0.002, black, -0.05, 0.075, D / 2 + 0.0005));
  g.add(rbox(0.02, 0.008, 0.004, 0.002, black, 0.05, 0.075, D / 2 + 0.0005));
  g.add(rbox(0.018, 0.006, 0.004, 0.002, silver, 0, 0.082, D / 2 + 0.0005));    // botão de liga
  return g;
}
