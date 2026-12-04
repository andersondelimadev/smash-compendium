import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";
/** PlayStation 2 (modelo original, deitado): preto, bandeja de disco, 2 portas de controle e 2 de memória. Metros. */
export function criarPS2() {
  const g = new THREE.Group(); g.name = 'PS2';
  const black = 0x151518;
  const trim = 0x0a0a0c;
  const grey = 0x3a3a40;
  const blue = 0x3a7bff;
  const W = 0.3;
  g.add(corpoPerfil([[0.09, 0.003], [0.09, 0.062], [0.07, 0.078], [-0.09, 0.078], [-0.09, 0.003]], W, black, { bisel: 0.004 }));
  // bandeja do disco (esquerda) e luz
  g.add(rbox(0.12, 0.014, 0.004, 0.002, trim, -0.045, 0.058, 0.0925));
  g.add(rbox(0.005, 0.005, 0.003, 0.0015, blue, -0.118, 0.058, 0.093));
  // botões de abrir e reset
  g.add(cyl(0.006, 0.006, 0.004, grey, 0.128, 0.064, 0.0905, 16).rotateX(Math.PI / 2));
  g.add(cyl(0.006, 0.006, 0.004, grey, 0.114, 0.064, 0.0905, 16).rotateX(Math.PI / 2));
  // portas de controle e cartão de memória, no painel frontal inferior
  for (const x of [0.03, 0.065]) g.add(rbox(0.025, 0.014, 0.004, 0.002, trim, x, 0.02, 0.0915));
  for (const x of [0.098, 0.128]) g.add(rbox(0.02, 0.01, 0.004, 0.002, trim, x, 0.02, 0.0915));
  // nervuras no tampo (faixa decorativa)
  for (let i = 0; i < 10; i++) g.add(rbox(0.24, 0.0012, 0.0018, 0.0006, trim, 0, 0.0785, -0.06 + i * 0.012));
  for (const [x, z] of [[-.13, -.07], [.13, -.07], [-.13, .07], [.13, .07]]) g.add(cyl(0.008, 0.008, 0.004, trim, x, 0, z, 12));
  return g;
}
