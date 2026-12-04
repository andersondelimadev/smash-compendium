import * as THREE from "three";
import type { ConsoleKey } from "@/lib/locadora/games";
import { mesclarGrupo } from "./comum";
import { criarGameBoy } from "./gameboy";
import { criarGameCube } from "./gamecube";
import { criarN64 } from "./n64";
import { criarPS2 } from "./ps2";
import { criarSNES } from "./snes";
import { criarSwitch } from "./switch";
import { criarWii } from "./wii";
import { criarFamicomDisk } from "./famicom-disk";
import { criarGameAndWatch } from "./game-and-watch";
import { criarGba } from "./game-boy-advance";
import { criarGameBoyColor } from "./game-boy-color";
import { criar3DS } from "./nintendo-3ds";
import { criarDS } from "./nintendo-ds";
import { criarNES } from "./nes";
import { criarPS1 } from "./ps1";
import { criarPS3 } from "./ps3";
import { criarPS4 } from "./ps4";
import { criarPSP } from "./psp";
import { criarVirtualBoy } from "./virtual-boy";
import { criarWiiU } from "./wii-u";
import { criarXbox360 } from "./xbox-360";

/** Consoles com modelo detalhado (em metros). Os demais seguem com o modelo simples de peças. */
const DETALHADOS: Partial<Record<ConsoleKey, () => THREE.Object3D>> = {
  "Super Nintendo Entertainment System": criarSNES,
  "Nintendo 64": criarN64,
  "Nintendo GameCube": criarGameCube,
  Wii: criarWii,
  "Nintendo Switch": criarSwitch,
  "Game Boy": criarGameBoy,
  "PlayStation 2": criarPS2,
  "Nintendo Entertainment System": criarNES,
  "Famicom Disk System": criarFamicomDisk,
  "Wii U": criarWiiU,
  "Game Boy Color": criarGameBoyColor,
  "Game Boy Advance": criarGba,
  "Nintendo DS": criarDS,
  "Nintendo 3DS": criar3DS,
  "PlayStation Portable": criarPSP,
  "Virtual Boy": criarVirtualBoy,
  "Game & Watch": criarGameAndWatch,
  "PlayStation 1": criarPS1,
  "PlayStation 3": criarPS3,
  "PlayStation 4": criarPS4,
  "Xbox 360": criarXbox360,
};

export interface DetalhadoAjustado {
  geometry: THREE.BufferGeometry;
  ledPos: readonly [number, number, number];
}

/**
 * Gera a geometria detalhada de um console, já na escala e na posição do modelo simples
 * que ele substitui (mesma "pegada" no chão), e uma posição de LED no canto frontal.
 * Retorna null se o console não tem versão detalhada.
 */
export function construirDetalhado(
  key: ConsoleKey,
  antiga: THREE.BufferGeometry,
): DetalhadoAjustado | null {
  const fabrica = DETALHADOS[key];
  if (!fabrica) return null;
  const geo = mesclarGrupo(fabrica());
  geo.computeBoundingBox();
  antiga.computeBoundingBox();
  const novo = geo.boundingBox!.clone();
  const velho = antiga.boundingBox!.clone();
  const tn = novo.getSize(new THREE.Vector3());
  // Escala pelo tamanho real (3 unidades por metro; SNES ≈ 0,68), com piso para portáteis ficarem legíveis
  const tamanhoReal = Math.max(tn.x, tn.z);
  const alvo = Math.min(1, Math.max(0.5, tamanhoReal * 3));
  const escala = alvo / tamanhoReal;
  const cn = novo.getCenter(new THREE.Vector3());
  const cv = velho.getCenter(new THREE.Vector3());
  geo.translate(-cn.x, -novo.min.y, -cn.z);
  geo.scale(escala, escala, escala);
  geo.translate(cv.x, velho.min.y, cv.z);
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const t = b.getSize(new THREE.Vector3());
  return {
    geometry: geo,
    ledPos: [cv.x - t.x * 0.32, b.min.y + t.y * 0.45, b.max.z + 0.004],
  };
}
