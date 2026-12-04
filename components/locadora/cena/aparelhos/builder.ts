import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { QualidadeConfig } from "@/lib/locadora/qualidade";

export interface ConsoleBoxPart {
  kind: "box";
  pos: readonly [number, number, number];
  size: readonly [number, number, number];
  color: number;
  rot?: readonly [number, number, number];
}

export interface ConsoleCylPart {
  kind: "cyl";
  pos: readonly [number, number, number];
  radiusTop: number;
  radiusBottom: number;
  height: number;
  color: number;
  rot?: readonly [number, number, number];
  segments?: number;
}

export type ConsolePart = ConsoleBoxPart | ConsoleCylPart;

function applyVertexHex(geo: THREE.BufferGeometry, hex: number) {
  const pos = geo.attributes.position;
  if (!pos) return;
  const col = new THREE.Color(hex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

/**
 * Constrói uma única geometria mesclada com cores por vértice a partir de peças primitivas.
 * Mantém cada console em apenas 1 draw call na prateleira e no pedestal da TV.
 */
export function buildMergedConsoleGeometry(parts: readonly ConsolePart[]): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g =
      part.kind === "box"
        ? new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2])
        : new THREE.CylinderGeometry(
            part.radiusTop,
            part.radiusBottom,
            part.height,
            part.segments ?? 12,
          );
    if (part.rot) {
      g.rotateX(part.rot[0]);
      g.rotateY(part.rot[1]);
      g.rotateZ(part.rot[2]);
    }
    g.translate(part.pos[0], part.pos[1], part.pos[2]);
    applyVertexHex(g, part.color);
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) {
    return new THREE.BoxGeometry(0.4, 0.2, 0.4);
  }
  return merged;
}

export function createSharedConsoleMaterial(
  qualidade: QualidadeConfig,
): THREE.MeshPhysicalMaterial | THREE.MeshLambertMaterial {
  if (qualidade.materialTier === "lambert") {
    return new THREE.MeshLambertMaterial({ vertexColors: true });
  }
  // Plástico com verniz leve (brilho largo e suave, nunca espelhado) para dar corpo aos aparelhos
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.06,
    clearcoat: 0.3,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.5,
  });
}
