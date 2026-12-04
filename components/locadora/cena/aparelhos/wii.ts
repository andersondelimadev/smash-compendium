import type { ConsolePart } from "./builder";

// Wii (branco fino em pé na base inclinada prata com fenda de luz azul)
export const WII_LED_POS: readonly [number, number, number] = [-0.04, 0.44, 0.27];

export function buildWiiParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.02, 0], size: [0.32, 0.04, 0.52], color: 0x94a3b8 },
    { kind: "box", pos: [0, 0.28, 0], size: [0.14, 0.50, 0.46], color: 0xf1f5f9, rot: [-0.08, 0, 0] },
    { kind: "box", pos: [0.02, 0.30, 0.232], size: [0.025, 0.36, 0.02], color: 0x38bdf8, rot: [-0.08, 0, 0] },
  ];
}
