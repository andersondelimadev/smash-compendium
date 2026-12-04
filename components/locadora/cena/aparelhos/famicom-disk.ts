import type { ConsolePart } from "./builder";

// Famicom + Disk System (vermelho e creme empilhados com fenda de disquete frontal)
export const FAMICOM_DISK_LED_POS: readonly [number, number, number] = [-0.18, 0.07, 0.26];

export function buildFamicomDiskParts(): ConsolePart[] {
  return [
    // Unidade de disquete vermelha na base
    { kind: "box", pos: [0, 0.075, 0], size: [0.72, 0.15, 0.52], color: 0xa91d24 },
    { kind: "box", pos: [0, 0.075, 0.255], size: [0.46, 0.025, 0.02], color: 0x18181b },
    // Famicom creme e bordô em cima
    { kind: "box", pos: [0, 0.20, 0], size: [0.68, 0.11, 0.46], color: 0xefe5cf },
    { kind: "box", pos: [0, 0.23, 0.02], size: [0.46, 0.07, 0.34], color: 0x991b1b },
    { kind: "box", pos: [0, 0.27, 0.02], size: [0.30, 0.025, 0.06], color: 0xd4a024 },
    { kind: "box", pos: [-0.36, 0.20, 0], size: [0.07, 0.08, 0.32], color: 0x7f1d1d },
    { kind: "box", pos: [0.36, 0.20, 0], size: [0.07, 0.08, 0.32], color: 0x7f1d1d },
  ];
}
