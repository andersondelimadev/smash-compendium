import type { ConsolePart } from "./builder";

// Nintendo 3DS (azul-turquesa metálico dobrável com tela superior panorâmica 3D)
export const N3DS_LED_POS: readonly [number, number, number] = [0.21, 0.10, 0.14];

export function build3dsParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.055, 0.06], size: [0.52, 0.065, 0.30], color: 0x0e7490, rot: [-0.14, 0, 0] },
    { kind: "box", pos: [0, 0.095, 0.06], size: [0.22, 0.014, 0.16], color: 0x090d16, rot: [-0.14, 0, 0] },
    { kind: "cyl", pos: [-0.17, 0.095, 0.02], radiusTop: 0.036, radiusBottom: 0.036, height: 0.02, color: 0xd4d4d8 },
    // Tampa preta interna + azul externa com tela superior larga
    { kind: "box", pos: [0, 0.24, -0.14], size: [0.52, 0.29, 0.04], color: 0x111827, rot: [-0.26, 0, 0] },
    { kind: "box", pos: [0, 0.24, -0.16], size: [0.52, 0.29, 0.015], color: 0x0891b2, rot: [-0.26, 0, 0] },
    { kind: "box", pos: [0, 0.24, -0.118], size: [0.34, 0.19, 0.012], color: 0x1e3a8a, rot: [-0.26, 0, 0] },
  ];
}
