import type { ConsolePart } from "./builder";

// Game & Watch (portátil ultrafino dourado/creme com moldura escovada prata e botões vermelhos)
export const GAME_AND_WATCH_LED_POS: readonly [number, number, number] = [0.22, 0.14, 0.06];

export function buildGameAndWatchParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.13, 0], size: [0.58, 0.26, 0.055], color: 0xb48a46, rot: [-0.32, 0, 0] },
    { kind: "box", pos: [0, 0.135, 0.026], size: [0.52, 0.20, 0.015], color: 0xd6d3d1, rot: [-0.32, 0, 0] },
    { kind: "box", pos: [0, 0.135, 0.034], size: [0.30, 0.15, 0.01], color: 0x9ca3af, rot: [-0.32, 0, 0] },
    { kind: "box", pos: [-0.19, 0.12, 0.038], size: [0.05, 0.05, 0.014], color: 0x991b1b, rot: [-0.32, 0, 0] },
    { kind: "box", pos: [0.19, 0.12, 0.038], size: [0.05, 0.05, 0.014], color: 0x991b1b, rot: [-0.32, 0, 0] },
  ];
}
