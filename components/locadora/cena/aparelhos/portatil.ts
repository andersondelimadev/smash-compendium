import * as THREE from "three";
import { makeConsoleBadgeTexture } from "../texturas/geradores";
import type { DynamicConsoleHandle } from "./generico";

/** Aparelho portátil genérico sobre suporte inclinado à frente da TV grande. */
export function createHandheldConsole(
  slotPos: readonly [number, number, number],
): DynamicConsoleHandle {
  const group = new THREE.Group();
  group.position.set(slotPos[0], 0.22, slotPos[2]);

  // Base do suporte
  const cradle = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.05, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.6 }),
  );
  cradle.position.y = 0.025;

  // Corpo do portátil inclinado
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.16, 0.02);
  bodyGroup.rotation.x = -0.36;

  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.28, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x343a4c, roughness: 0.44, metalness: 0.14 }),
  );

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.28, 0.19),
    new THREE.MeshStandardMaterial({ color: 0x101c2e, roughness: 0.3, emissive: 0x162b4a }),
  );
  screen.position.set(0, 0.015, 0.037);

  // D-pad à esquerda e botões A/B à direita
  const ctrlMat = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.65 });
  const dpad = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.015), ctrlMat);
  dpad.position.set(-0.19, 0.01, 0.037);

  const btnA = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 10), ctrlMat);
  btnA.rotation.x = Math.PI / 2;
  btnA.position.set(0.205, 0.025, 0.037);
  const btnB = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 10), ctrlMat);
  btnB.rotation.x = Math.PI / 2;
  btnB.position.set(0.175, -0.01, 0.037);

  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.022, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x090a0e, roughness: 0.9 }),
  );
  slot.position.set(0, 0.142, -0.005);

  let badgeTex = makeConsoleBadgeTexture("PORTÁTIL", "#38bdf8");
  const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex });
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.055), badgeMat);
  badge.position.set(0, -0.105, 0.037);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.016), ledMat);
  led.position.set(-0.21, 0.1, 0.037);

  bodyGroup.add(shell, screen, dpad, btnA, btnB, slot, badge, led);
  group.add(cradle, bodyGroup);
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
