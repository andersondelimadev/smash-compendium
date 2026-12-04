import type { ConsolePart } from "./builder";

// Game Boy Advance (horizontal índigo clássico com tela central larga e gatilhos cinza)
export const GBA_LED_POS: readonly [number, number, number] = [0.21, 0.20, 0.09];

export function buildGbaParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.16, 0], size: [0.64, 0.28, 0.11], color: 0x4338ca, rot: [-0.36, 0, 0] },
    { kind: "box", pos: [-0.22, 0.28, -0.04], size: [0.15, 0.045, 0.07], color: 0x94a3b8, rot: [-0.36, 0, 0] },
    { kind: "box", pos: [0.22, 0.28, -0.04], size: [0.15, 0.045, 0.07], color: 0x94a3b8, rot: [-0.36, 0, 0] },
    { kind: "box", pos: [0, 0.17, 0.055], size: [0.34, 0.20, 0.02], color: 0x111827, rot: [-0.36, 0, 0] },
    { kind: "box", pos: [0, 0.17, 0.065], size: [0.26, 0.14, 0.012], color: 0x1e40af, rot: [-0.36, 0, 0] },
  ];
}
