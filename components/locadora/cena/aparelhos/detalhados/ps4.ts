import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** PlayStation 4: cunha preta, tampo em duas metades com a faixa de luz entre elas. */
export function criarPS4(): THREE.Group {
  const g = new THREE.Group();
  const black = 0x1a1a1e, top = 0x232328, blue = 0x4a8cff;
  g.add(corpoPerfil([[0.15, 0.002], [0.15, 0.03], [0.13, 0.048], [-0.15, 0.052], [-0.15, 0.002]], 0.275, black, { bisel: 0.004 }));
  g.add(rbox(0.27, 0.003, 0.14, 0.004, top, 0, 0.052, 0.07, 2));             // metade frontal do tampo
  g.add(rbox(0.27, 0.003, 0.14, 0.004, top, 0, 0.0555, -0.07, 2));            // metade traseira (mais alta)
  g.add(rbox(0.27, 0.0025, 0.006, 0.001, blue, 0, 0.0545, 0.0, 2));           // faixa de luz
  g.add(rbox(0.1, 0.004, 0.003, 0.002, 0x08080a, 0.02, 0.028, 0.15));
  return g;
}
