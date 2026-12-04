import type { ConsolePart } from "./builder";

// Virtual Boy (visor vermelho angular com ocular preta apoiado sobre tripé de duas pernas)
export const VIRTUAL_BOY_LED_POS: readonly [number, number, number] = [0, 0.31, 0.18];

export function buildVirtualBoyParts(): ConsolePart[] {
  return [
    // Pernas do tripé preto
    { kind: "box", pos: [-0.14, 0.12, 0.06], size: [0.03, 0.28, 0.03], color: 0x18181b, rot: [0.22, 0, -0.35] },
    { kind: "box", pos: [0.14, 0.12, 0.06], size: [0.03, 0.28, 0.03], color: 0x18181b, rot: [0.22, 0, 0.35] },
    { kind: "box", pos: [0, 0.12, -0.11], size: [0.035, 0.28, 0.035], color: 0x18181b, rot: [-0.35, 0, 0] },
    // Visor vermelho principal
    { kind: "box", pos: [0, 0.32, 0], size: [0.46, 0.22, 0.32], color: 0xc81e1e },
    { kind: "box", pos: [0, 0.31, 0.17], size: [0.34, 0.16, 0.08], color: 0x111115 },
    { kind: "box", pos: [0, 0.43, -0.02], size: [0.22, 0.05, 0.22], color: 0x991b1b },
  ];
}
