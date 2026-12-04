import type { ConsolePart } from "./builder";

// Game Boy clássico (bloco bege vertical com tela verde-oliva e botões vinho)
export const GAME_BOY_LED_POS: readonly [number, number, number] = [-0.14, 0.34, 0.12];

export function buildGameBoyParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.24, 0], size: [0.36, 0.48, 0.14], color: 0xd4cfc2, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0, 0.32, 0.055], size: [0.28, 0.20, 0.03], color: 0x4b5563, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0, 0.32, 0.068], size: [0.20, 0.14, 0.015], color: 0x6b8e3d, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [-0.09, 0.13, 0.095], size: [0.08, 0.025, 0.02], color: 0x1e1e24, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0.09, 0.14, 0.092], size: [0.04, 0.04, 0.02], color: 0x9f1239, rot: [-0.28, 0, 0] },
  ];
}
