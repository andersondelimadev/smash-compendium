import type { ConsolePart } from "./builder";

// Xbox 360 (torre branca côncava em pé com bandeja prata e anel verde frontal)
export const XBOX360_LED_POS: readonly [number, number, number] = [0, 0.13, 0.25];

export function buildXbox360Parts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.26, 0], size: [0.20, 0.52, 0.48], color: 0xe2e8f0 },
    { kind: "box", pos: [0, 0.51, 0], size: [0.22, 0.035, 0.50], color: 0xd4d4d8 },
    { kind: "box", pos: [0.03, 0.36, 0.242], size: [0.04, 0.22, 0.015], color: 0x94a3b8 },
    { kind: "cyl", pos: [0, 0.13, 0.242], radiusTop: 0.05, radiusBottom: 0.05, height: 0.02, color: 0x22c55e, rot: [Math.PI / 2, 0, 0] },
  ];
}
