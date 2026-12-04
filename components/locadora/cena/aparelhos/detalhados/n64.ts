import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Nintendo 64: perfil em degraus (frente com portas, corpo traseiro alto) e a corcova do cartucho. Metros. */
export function criarN64() {
  const g = new THREE.Group(); g.name = 'N64';
  const body = 0x36363a;
  const bodyLow = 0x2f2f33;
  const black = 0x0d0d0f;
  const grey = 0x74747a;
  const W = 0.262;

  // perfil lateral do corpo principal
  const perfil: Array<[number, number]> = [[0.095, 0.002], [0.095, 0.032], [0.06, 0.04], [0.045, 0.058], [-0.02, 0.064], [-0.088, 0.058], [-0.095, 0.03], [-0.095, 0.002]];
  g.add(corpoPerfil(perfil, W, body, { bisel: 0.006 }));
  // chanfro frontal mais baixo (onde ficam as portas)
  g.add(rbox(W * 0.99, 0.02, 0.012, 0.004, bodyLow, 0, 0.02, 0.092));

  // corcova do cartucho (cúpula arredondada)
  const hump = rbox(0.118, 0.034, 0.112, 0.022, body, 0, 0.078, -0.02, 8);
  g.add(hump);
  g.add(rbox(0.09, 0.003, 0.018, 0.002, black, 0, 0.0955, -0.02));
  // sulco circundando a corcova
  g.add(rbox(0.126, 0.0025, 0.12, 0.024, black, 0, 0.0645, -0.02, 6));

  // portas de controle (4) com encaixe cinza
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.056;
    g.add(rbox(0.04, 0.022, 0.012, 0.004, black, x, 0.02, 0.099));
    g.add(rbox(0.03, 0.012, 0.004, 0.002, grey, x, 0.02, 0.106));
  }
  // liga/desliga e reset na face superior frontal
  g.add(rbox(0.026, 0.012, 0.024, 0.004, grey, -0.1, 0.066, 0.01));
  g.add(rbox(0.03, 0.009, 0.026, 0.004, grey, 0.1, 0.064, 0.01));
  // ventilação traseira
  for (let i = 0; i < 6; i++) g.add(rbox(0.14, 0.0025, 0.002, 0.001, black, 0, 0.026 + i * 0.006, -0.099));
  for (const [x, z] of [[-.1, -.07], [.1, -.07], [-.1, .07], [.1, .07]]) g.add(cyl(0.009, 0.009, 0.004, black, x, 0, z, 12));
  return g;
}
