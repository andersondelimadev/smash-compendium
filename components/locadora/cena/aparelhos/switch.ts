import type { ConsolePart } from "./builder";

// Nintendo Switch (base dock escura com tela e Joy-Cons azul e vermelho)
export const SWITCH_LED_POS: readonly [number, number, number] = [-0.26, 0.07, 0.15];

export function buildSwitchParts(): ConsolePart[] {
  return [
    // Dock na base
    { kind: "box", pos: [0, 0.13, -0.02], size: [0.52, 0.24, 0.16], color: 0x1e2028 },
    // Tela encaixada
    { kind: "box", pos: [0, 0.21, 0], size: [0.46, 0.26, 0.04], color: 0x0f172a },
    // Joy-Con esquerdo azul e direito vermelho
    { kind: "box", pos: [-0.27, 0.21, 0], size: [0.09, 0.26, 0.045], color: 0x0ea5e9 },
    { kind: "box", pos: [0.27, 0.21, 0], size: [0.09, 0.26, 0.045], color: 0xef4444 },
  ];
}
