import type { ConsolePart } from "./builder";

// Nintendo GameCube (cubo índigo com tampa de disco, alça traseira e 4 entradas de controle)
export const GAMECUBE_LED_POS: readonly [number, number, number] = [0, 0.41, 0.18];

export function buildGameCubeParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.20, 0], size: [0.54, 0.40, 0.52], color: 0x4c3f91 },
    { kind: "box", pos: [0, 0.20, 0.258], size: [0.50, 0.22, 0.02], color: 0xcbd5e1 },
    { kind: "cyl", pos: [0, 0.405, -0.02], radiusTop: 0.19, radiusBottom: 0.19, height: 0.025, color: 0x1e1b2e },
    // Alça traseira característica
    { kind: "box", pos: [0, 0.35, -0.29], size: [0.32, 0.05, 0.07], color: 0x3b3175 },
    { kind: "box", pos: [-0.14, 0.27, -0.28], size: [0.05, 0.14, 0.05], color: 0x3b3175 },
    { kind: "box", pos: [0.14, 0.27, -0.28], size: [0.05, 0.14, 0.05], color: 0x3b3175 },
  ];
}
