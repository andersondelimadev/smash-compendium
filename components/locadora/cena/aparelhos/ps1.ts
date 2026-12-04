import type { ConsolePart } from "./builder";

// PlayStation 1 (cinza clássico com tampa circular de CD no topo e portas frontais)
export const PS1_LED_POS: readonly [number, number, number] = [-0.26, 0.09, 0.22];

export function buildPs1Parts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.06, 0], size: [0.72, 0.12, 0.50], color: 0xa1a5ad },
    { kind: "cyl", pos: [0, 0.125, -0.01], radiusTop: 0.20, radiusBottom: 0.21, height: 0.02, color: 0x8b909a, segments: 14 },
    { kind: "cyl", pos: [-0.24, 0.125, 0.14], radiusTop: 0.045, radiusBottom: 0.045, height: 0.018, color: 0x717680 },
    { kind: "cyl", pos: [0.24, 0.125, 0.14], radiusTop: 0.045, radiusBottom: 0.045, height: 0.018, color: 0x717680 },
    { kind: "box", pos: [-0.14, 0.055, 0.255], size: [0.18, 0.035, 0.02], color: 0x4b5563 },
    { kind: "box", pos: [0.14, 0.055, 0.255], size: [0.18, 0.035, 0.02], color: 0x4b5563 },
  ];
}
