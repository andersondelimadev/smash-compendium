import type { ConsolePart } from "./builder";

// PlayStation 4 (cunha preta inclinada com fenda central azulada entre as metades)
export const PS4_LED_POS: readonly [number, number, number] = [0, 0.10, 0.24];

export function buildPs4Parts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.055, -0.02], size: [0.72, 0.07, 0.50], color: 0x1e2028, rot: [0, 0, 0] },
    { kind: "box", pos: [0, 0.115, 0.02], size: [0.72, 0.065, 0.48], color: 0x111318, rot: [0.06, 0, 0] },
    { kind: "box", pos: [0, 0.09, 0.25], size: [0.68, 0.018, 0.03], color: 0x2563eb },
  ];
}
