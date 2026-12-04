import type { ConsolePart } from "./builder";

// Nintendo DS (prata dobrável aberto com duas telas)
export const DS_LED_POS: readonly [number, number, number] = [0.21, 0.14, 0.12];

export function buildDsParts(): ConsolePart[] {
  return [
    // Base inferior com tela sensível ao toque
    { kind: "box", pos: [0, 0.06, 0.06], size: [0.54, 0.07, 0.32], color: 0xcbd5e1, rot: [-0.15, 0, 0] },
    { kind: "box", pos: [0, 0.10, 0.06], size: [0.24, 0.015, 0.18], color: 0x0f172a, rot: [-0.15, 0, 0] },
    // Dobradiça central
    { kind: "cyl", pos: [0, 0.10, -0.08], radiusTop: 0.035, radiusBottom: 0.035, height: 0.54, color: 0x64748b, rot: [0, 0, Math.PI / 2] },
    // Tampa superior aberta com segunda tela
    { kind: "box", pos: [0, 0.25, -0.15], size: [0.54, 0.30, 0.045], color: 0xdbe2ea, rot: [-0.28, 0, 0] },
    { kind: "box", pos: [0, 0.25, -0.125], size: [0.26, 0.18, 0.015], color: 0x0f172a, rot: [-0.28, 0, 0] },
  ];
}
