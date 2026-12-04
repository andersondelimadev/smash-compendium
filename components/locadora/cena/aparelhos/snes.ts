import * as THREE from "three";
import type { ConsolePart } from "./builder";

export const SNES_LED_POS: readonly [number, number, number] = [-0.22, 0.12, 0.16];

export function buildSnesParts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.055, 0], size: [0.68, 0.11, 0.52], color: 0xbec0cb },
    { kind: "box", pos: [0, 0.115, 0], size: [0.54, 0.04, 0.38], color: 0x8f88a8 },
    { kind: "box", pos: [0, 0.135, -0.02], size: [0.36, 0.024, 0.09], color: 0x16161d },
    { kind: "box", pos: [-0.14, 0.045, 0.265], size: [0.11, 0.035, 0.02], color: 0x262833 },
    { kind: "box", pos: [0.14, 0.045, 0.265], size: [0.11, 0.035, 0.02], color: 0x262833 },
  ];
}

export function createSnesConsole(slotPos: readonly [number, number, number]): {
  group: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
} {
  const snesGroup = new THREE.Group();
  snesGroup.position.set(slotPos[0], 0.22, slotPos[2]);

  const snesBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.11, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xbec0cb, roughness: 0.48, metalness: 0.08 }),
  );
  snesBase.position.y = 0.055;

  const snesTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.04, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x8f88a8, roughness: 0.45, metalness: 0.08 }),
  );
  snesTop.position.y = 0.115;

  const snesSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.024, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x16161d, roughness: 0.9 }),
  );
  snesSlot.position.set(0, 0.135, -0.02);

  // Portas frontais de controle + LED
  const portMat = new THREE.MeshStandardMaterial({ color: 0x262833, roughness: 0.7 });
  for (const px of [-0.14, 0.14]) {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.02), portMat);
    port.position.set(px, 0.045, 0.265);
    snesGroup.add(port);
  }
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.02), ledMat);
  led.position.set(-0.22, 0.12, 0.16);

  snesGroup.add(snesBase, snesTop, snesSlot, led);
  return { group: snesGroup, ledMat };
}
