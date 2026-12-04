import type { ConsolePart } from "./builder";

// PlayStation Portable (preto brilhante largo com tela widescreen central e bordas prateadas)
export const PSP_LED_POS: readonly [number, number, number] = [0.28, 0.16, 0.08];

export function buildPspParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.16, 0], size: [0.72, 0.30, 0.09], color: 0x111318, rot: [-0.32, 0, 0] },
    { kind: "cyl", pos: [-0.32, 0.16, 0], radiusTop: 0.145, radiusBottom: 0.145, height: 0.088, color: 0x181b22, rot: [Math.PI / 2 - 0.32, 0, 0] },
    { kind: "cyl", pos: [0.32, 0.16, 0], radiusTop: 0.145, radiusBottom: 0.145, height: 0.088, color: 0x181b22, rot: [Math.PI / 2 - 0.32, 0, 0] },
    { kind: "box", pos: [0, 0.165, 0.046], size: [0.40, 0.22, 0.016], color: 0x1e293b, rot: [-0.32, 0, 0] },
    { kind: "box", pos: [0, 0.12, -0.05], size: [0.46, 0.03, 0.02], color: 0xcbd5e1, rot: [-0.32, 0, 0] },
  ];
}
