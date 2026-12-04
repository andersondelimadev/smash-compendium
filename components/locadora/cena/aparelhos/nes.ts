import type { ConsolePart } from "./builder";

// NES (caixa cinza clássica com faixa preta frontal e tampa do cartucho)
export const NES_LED_POS: readonly [number, number, number] = [-0.24, 0.08, 0.26];

export function buildNesParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.06, 0], size: [0.76, 0.12, 0.52], color: 0x737882 },
    { kind: "box", pos: [0, 0.17, -0.02], size: [0.78, 0.12, 0.48], color: 0xd0d4dc },
    { kind: "box", pos: [0.16, 0.17, 0.01], size: [0.22, 0.125, 0.50], color: 0x20242c },
    { kind: "box", pos: [-0.08, 0.18, 0.22], size: [0.32, 0.055, 0.02], color: 0x353a44 },
    { kind: "box", pos: [-0.24, 0.08, 0.26], size: [0.12, 0.025, 0.02], color: 0x252830 },
    { kind: "box", pos: [-0.26, 0.04, 0.26], size: [0.06, 0.03, 0.02], color: 0xb91c1c },
  ];
}
