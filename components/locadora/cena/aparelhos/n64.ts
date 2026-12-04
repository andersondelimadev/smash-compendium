import * as THREE from "three";
import type { ConsolePart } from "./builder";

export const N64_LED_POS: readonly [number, number, number] = [0, 0.095, 0.255];

export function buildN64Parts(): ConsolePart[] {
  return [
    { kind: "box", pos: [0, 0.06, 0], size: [0.7, 0.12, 0.5], color: 0x2b2f3c },
    { kind: "cyl", pos: [0, 0.13, 0.06], radiusTop: 0.2, radiusBottom: 0.24, height: 0.05, color: 0x222530, segments: 14 },
    { kind: "box", pos: [0, 0.13, -0.08], size: [0.34, 0.024, 0.09], color: 0x0b0c10 },
    { kind: "box", pos: [-0.21, 0.045, 0.255], size: [0.06, 0.032, 0.02], color: 0x161820 },
    { kind: "box", pos: [-0.07, 0.045, 0.255], size: [0.06, 0.032, 0.02], color: 0x161820 },
    { kind: "box", pos: [0.07, 0.045, 0.255], size: [0.06, 0.032, 0.02], color: 0x161820 },
    { kind: "box", pos: [0.21, 0.045, 0.255], size: [0.06, 0.032, 0.02], color: 0x161820 },
  ];
}

export function createN64Console(slotPos: readonly [number, number, number]): {
  group: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
} {
  const n64Group = new THREE.Group();
  n64Group.position.set(slotPos[0], 0.22, slotPos[2]);

  const n64Body = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.12, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x2b2f3c, roughness: 0.44, metalness: 0.12 }),
  );
  n64Body.position.y = 0.06;

  const n64Bump = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.24, 0.05, 20),
    new THREE.MeshStandardMaterial({ color: 0x222530, roughness: 0.42, metalness: 0.12 }),
  );
  n64Bump.position.set(0, 0.13, 0.06);

  const n64Slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.024, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9 }),
  );
  n64Slot.position.set(0, 0.13, -0.08);

  const portMat = new THREE.MeshStandardMaterial({ color: 0x161820, roughness: 0.7 });
  for (const px of [-0.21, -0.07, 0.07, 0.21]) {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.02), portMat);
    port.position.set(px, 0.045, 0.255);
    n64Group.add(port);
  }
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.02), ledMat);
  led.position.set(0, 0.095, 0.255);

  n64Group.add(n64Body, n64Bump, n64Slot, led);
  n64Group.visible = false;
  return { group: n64Group, ledMat };
}
