import type { ConsolePart } from "./builder";

// PlayStation 3 (preto piano arqueado com friso prateado na fenda de disco)
export const PS3_LED_POS: readonly [number, number, number] = [0.24, 0.09, 0.25];

export function buildPs3Parts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.06, 0], size: [0.76, 0.12, 0.52], color: 0x18181b },
    { kind: "cyl", pos: [0, 0.10, 0], radiusTop: 0.36, radiusBottom: 0.38, height: 0.50, color: 0x111115, rot: [Math.PI / 2, 0, 0], segments: 12 },
    { kind: "box", pos: [0, 0.12, 0.22], size: [0.56, 0.024, 0.06], color: 0xd4d4d8 },
  ];
}
