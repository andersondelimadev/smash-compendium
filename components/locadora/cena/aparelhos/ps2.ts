import type { ConsolePart } from "./builder";

// PlayStation 2 (torre preta vertical com aletas frontais e base com detalhe azul)
export const PS2_LED_POS: readonly [number, number, number] = [0.05, 0.44, 0.26];

export function buildPs2Parts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.025, 0], size: [0.28, 0.05, 0.50], color: 0x1e3a8a },
    { kind: "box", pos: [0, 0.29, 0], size: [0.18, 0.50, 0.46], color: 0x111318 },
    { kind: "box", pos: [-0.045, 0.29, 0.03], size: [0.11, 0.46, 0.44], color: 0x1b1f28 },
    { kind: "box", pos: [0.045, 0.30, 0.232], size: [0.035, 0.28, 0.015], color: 0x2563eb },
  ];
}
