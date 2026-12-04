import type { ConsolePart } from "./builder";

// Game Boy Color (roxo atômico vertical com lente preta e botões coloridos)
export const GAME_BOY_COLOR_LED_POS: readonly [number, number, number] = [-0.12, 0.33, 0.10];

export function buildGameBoyColorParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.22, 0], size: [0.33, 0.44, 0.12], color: 0x6d28d9, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0, 0.30, 0.05], size: [0.25, 0.18, 0.025], color: 0x18181b, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0, 0.30, 0.062], size: [0.18, 0.13, 0.012], color: 0x3b82f6, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [-0.08, 0.12, 0.085], size: [0.07, 0.025, 0.02], color: 0x1e1b2e, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0.08, 0.13, 0.082], size: [0.038, 0.038, 0.02], color: 0xef4444, rot: [-0.28, 0, 0] },
  ];
}
