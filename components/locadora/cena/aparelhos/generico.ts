import * as THREE from "three";
import { makeConsoleBadgeTexture } from "../texturas/geradores";

export interface DynamicConsoleHandle {
  group: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
  setConsoleLabel: (label: string, accentColor: string) => void;
  dispose: () => void;
}

/** Console de mesa genérico procedural para aparelhos ainda sem modelo próprio. */
export function createGenericConsole(
  slotPos: readonly [number, number, number],
): DynamicConsoleHandle {
  const group = new THREE.Group();
  group.position.set(slotPos[0], 0.22, slotPos[2]);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.13, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x222633, roughness: 0.45, metalness: 0.18 }),
  );
  body.position.y = 0.065;

  const topDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.02, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x303647, roughness: 0.42, metalness: 0.2 }),
  );
  topDeck.position.y = 0.135;

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.024, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x0a0b10, roughness: 0.9 }),
  );
  slot.position.set(0, 0.145, -0.02);

  let badgeTex = makeConsoleBadgeTexture("CONSOLE", "#e8a020");
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex });
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.11), badgeMat);
  badge.position.set(0, 0.075, 0.252);

  const portMat = new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.8 });
  for (const px of [-0.27, 0.27]) {
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.02), portMat);
    port.position.set(px, 0.045, 0.252);
    group.add(port);
  }

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.02), ledMat);
  led.position.set(0.28, 0.11, 0.252);

  group.add(body, topDeck, slot, badge, led);
  group.visible = false;

  return {
    group,
    ledMat,
    setConsoleLabel: (label, accentColor) => {
      const next = makeConsoleBadgeTexture(label, accentColor);
      badgeMat.map = next;
      badgeMat.needsUpdate = true;
      badgeTex.dispose();
      badgeTex = next;
    },
    dispose: () => {
      badgeTex.dispose();
    },
  };
}
