import type { ConsolePart } from "./builder";

// Wii U (console branco arredondado largo + GamePad apoiado ao lado)
export const WIIU_LED_POS: readonly [number, number, number] = [-0.28, 0.08, 0.24];

export function buildWiiUParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [-0.10, 0.07, -0.02], size: [0.58, 0.13, 0.48], color: 0xf1f5f9 },
    { kind: "box", pos: [-0.10, 0.08, 0.222], size: [0.34, 0.02, 0.015], color: 0x1e293b },
    // GamePad ao lado
    { kind: "box", pos: [0.30, 0.16, 0.12], size: [0.34, 0.22, 0.045], color: 0xf8fafc, rot: [-0.32, -0.25, 0] },
    { kind: "box", pos: [0.30, 0.165, 0.145], size: [0.22, 0.13, 0.01], color: 0x0f172a, rot: [-0.32, -0.25, 0] },
  ];
}
