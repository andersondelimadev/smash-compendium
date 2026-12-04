import * as THREE from "three";
import { rbox, cyl, malha, corpoPerfil } from "./comum";

/** Super Nintendo (versão americana). Silhueta por perfil lateral: frente baixa, tampo levemente inclinado e módulo traseiro mais alto. Metros. */
export function criarSNES() {
  const g = new THREE.Group(); g.name = 'SNES';
  const grey = 0xc3c1bc;
  const greyShade = 0xaeaca7;
  const black = 0x1a1a1d;
  const recess = 0x57565c;
  const purple = 0x5a4f92;
  const W = 0.226;

  // perfil lateral (z frente +, y altura)
  const perfil: Array<[number, number]> = [[0.105, 0.002], [0.105, 0.03], [0.09, 0.047], [0.03, 0.054], [0.012, 0.068], [-0.105, 0.07], [-0.105, 0.002]];
  g.add(corpoPerfil(perfil, W, grey, { bisel: 0.005 }));
  // faixa inferior mais escura (sombra do ressalto da base)
  g.add(rbox(W * 1.002, 0.012, 0.209, 0.004, greyShade, 0, 0.008, 0));

  // módulo do cartucho (retângulo escuro no tampo traseiro)
  const yT = 0.0755;
  g.add(rbox(0.128, 0.004, 0.074, 0.006, recess, 0, yT, -0.057));
  g.add(rbox(0.108, 0.003, 0.012, 0.002, black, 0, yT + 0.0022, -0.06));
  for (let i = -4; i <= 4; i++) g.add(rbox(0.0018, 0.003, 0.05, 0.0008, black, i * 0.0125, yT + 0.002, -0.058));
  // faixa de aletas no degrau
  for (let i = 0; i < 5; i++) g.add(rbox(0.12, 0.0015, 0.0018, 0.0007, greyShade, 0, 0.0563 - i * 0.0006, 0.04 + i * 0.0062));

  // controles na área inclinada frontal
  const yC = 0.0505;
  g.add(rbox(0.036, 0.003, 0.016, 0.003, black, -0.076, yC, 0.052));
  g.add(rbox(0.014, 0.008, 0.013, 0.003, purple, -0.082, yC + 0.005, 0.052));
  g.add(rbox(0.03, 0.007, 0.015, 0.0035, purple, 0.07, yC + 0.003, 0.055));            // reset
  g.add(rbox(0.014, 0.011, 0.034, 0.0035, purple, 0.092, yT + 0.004, -0.045));        // eject

  // portas de controle (formato trapezoidal com encaixe interno)
  for (const sx of [-1, 1]) {
    g.add(rbox(0.054, 0.025, 0.012, 0.004, black, sx * 0.048, 0.0235, 0.1055));
    g.add(rbox(0.042, 0.015, 0.004, 0.002, recess, sx * 0.048, 0.0235, 0.112));
  }
  g.add(rbox(0.07, 0.014, 0.004, 0.002, black, 0, 0.04, -0.1075));                     // saída traseira
  for (const [x, z] of [[-.095, -.085], [.095, -.085], [-.095, .085], [.095, .085]]) g.add(cyl(0.008, 0.008, 0.004, black, x, 0, z, 12));
  return g;
}
