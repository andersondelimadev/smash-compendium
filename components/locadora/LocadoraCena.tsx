"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { LocadoraAction, LocadoraState } from "@/lib/locadora/estado";
import {
  CONSOLE_KEYS,
  type ConsoleGrupo,
  type ConsoleKey,
  type LocadoraCatalog,
  type LocadoraGame,
} from "@/lib/locadora/games";
import {
  CONSOLE_SLOT_POS,
  HAND_BOX_TABLE_POS,
  SHELF_BAY_CENTER_X,
  SHELF_ROWS,
  calcularPoseCamera,
  clamp,
  easeInOutCubic,
} from "@/lib/locadora/layout";
import {
  QUALIDADE_CONFIGS,
  type NivelQualidade,
  type TomMadeira,
} from "@/lib/locadora/qualidade";
import type { TvScreenRect } from "./HUD";
import { createConsoleRig, createConsoleShelf } from "./cena/aparelhos";
import { createBoxesController } from "./cena/caixas";
import { createCameraController } from "./cena/camera";
import { attachInteractions } from "./cena/interacao";
import { buildMoveis } from "./cena/moveis";
import { createRenderer } from "./cena/renderizador";
import { buildSala } from "./cena/sala";
import { buildTv } from "./cena/tv";

interface Props {
  catalog: LocadoraCatalog;
  state: LocadoraState;
  grupoAtivo: ConsoleGrupo;
  nivelQualidade: NivelQualidade;
  tomMadeira: TomMadeira;
  dispatch: (action: LocadoraAction) => void;
  onHoverGame: (
    game: LocadoraGame | null,
    clientPos: { x: number; y: number } | null,
  ) => void;
  onHoverConsole: (
    info: { key: ConsoleKey; label: string; x: number; y: number } | null,
  ) => void;
  onTvScreenRect: (rect: TvScreenRect | null) => void;
  onFpsSample?: (fps: number) => void;
  onContextLost?: () => void;
  stepShelfRef: MutableRefObject<((dir: "left" | "right") => void) | null>;
  focusGameIndexRef: MutableRefObject<((index: number) => void) | null>;
}

interface LocadoraDebugSnapshot {
  canvasCount: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  woodTextureMB: number;
  estimatedTextureMB: number;
  fase: string;
  consoleAtivo: string | null;
  qualidade: NivelQualidade;
  tomMadeira: TomMadeira;
}

declare global {
  interface Window {
    __LOCADORA_DEBUG__?: LocadoraDebugSnapshot;
  }
}

export default function LocadoraCena({
  catalog,
  state,
  grupoAtivo,
  nivelQualidade,
  tomMadeira,
  dispatch,
  onHoverGame,
  onHoverConsole,
  onTvScreenRect,
  onFpsSample,
  onContextLost,
  stepShelfRef,
  focusGameIndexRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<LocadoraState>(state);
  const catalogRef = useRef<LocadoraCatalog>(catalog);
  const grupoRef = useRef<ConsoleGrupo>(grupoAtivo);
  const dispatchRef = useRef(dispatch);
  const onHoverRef = useRef(onHoverGame);
  const onHoverConsoleRef = useRef(onHoverConsole);
  const onTvRectRef = useRef(onTvScreenRect);
  const onFpsRef = useRef(onFpsSample);
  const onContextLostRef = useRef(onContextLost);

  stateRef.current = state;
  catalogRef.current = catalog;
  grupoRef.current = grupoAtivo;
  dispatchRef.current = dispatch;
  onHoverRef.current = onHoverGame;
  onHoverConsoleRef.current = onHoverConsole;
  onTvRectRef.current = onTvScreenRect;
  onFpsRef.current = onFpsSample;
  onContextLostRef.current = onContextLost;

  const consoleCounts = useMemo(() => {
    const map = {} as Record<ConsoleKey, number>;
    for (const key of CONSOLE_KEYS) {
      map[key] = catalog[key].length;
    }
    return map;
  }, [catalog]);
  const countsRef = useRef(consoleCounts);
  countsRef.current = consoleCounts;

  const syncStateRef = useRef<((prev: LocadoraState, next: LocadoraState) => void) | null>(null);
  const syncGrupoRef = useRef<((grupo: ConsoleGrupo) => void) | null>(null);
  const prevStateRef = useRef<LocadoraState>(state);

  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    syncStateRef.current?.(prev, state);
  }, [state]);

  useEffect(() => {
    syncGrupoRef.current?.(grupoAtivo);
  }, [grupoAtivo]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    const qualidade = QUALIDADE_CONFIGS[nivelQualidade];
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let currentScrollX = 0;
    let targetScrollX = 0;
    let hoveredIndex: number | null = null;
    let lastTvRectStr = "";
    let handBoxSpinTime = 0;
    let elapsedSec = 0;

    const actionAnim = {
      kind: "none" as "none" | "inserindo" | "devolvendo",
      elapsed: 0,
      duration: 1.0,
      boxIndex: -1,
    };
    const shelfSwapAnim = {
      active: false,
      elapsed: 0,
      duration: 0.22,
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b120d);

    let camCtrl: ReturnType<typeof createCameraController>;
    let tvBundle: ReturnType<typeof buildTv>;
    let consoleShelf: ReturnType<typeof createConsoleShelf>;

    const renderBundle = createRenderer(container, qualidade, {
      onResize: (w, h) => {
        if (disposed) return;
        camCtrl.camera.aspect = w / h;
        camCtrl.camera.updateProjectionMatrix();
        consoleShelf.setState(
          stateRef.current.consoleAtivo ?? "Super Nintendo Entertainment System",
          grupoRef.current,
          countsRef.current,
          camCtrl.camera.aspect,
        );
        const pose = calcularPoseCamera(
          stateRef.current.fase,
          stateRef.current.consoleAtivo,
          currentScrollX,
          null,
          camCtrl.camera.aspect,
        );
        camCtrl.snapToPose(pose);
        if (stateRef.current.fase === "tv_ligada") {
          emitTvRectIfNeeded();
        }
      },
      onFpsSample: (fps) => onFpsRef.current?.(fps),
      onContextLost: () => onContextLostRef.current?.(),
    });

    const { renderer, requestRender } = renderBundle;
    const sala = buildSala(scene, renderer, qualidade, countsRef.current, tomMadeira);
    const moveis = buildMoveis(
      scene,
      {
        baseboardMat: sala.baseboardMat,
        leafMat: sala.leafMat,
        woodSet: sala.woodSet,
        contactShadowTex: sala.contactShadowTex,
        tomMadeira,
      },
      qualidade,
    );
    tvBundle = buildTv(
      scene,
      {
        smallPotMat: sala.smallPotMat,
        leafMat: sala.leafMat,
        stoneTex: moveis.stoneTex,
        contactShadowTex: sala.contactShadowTex,
      },
      qualidade,
    );
    const consoleRig = createConsoleRig(
      scene,
      tvBundle.tvGroup,
      moveis.cabWoodMat,
      sala.contactShadowTex,
      qualidade,
    );
    consoleShelf = createConsoleShelf(
      scene,
      moveis.cabWoodMat,
      sala.contactShadowTex,
      qualidade,
    );

    const boxesCtrl = createBoxesController(
      scene,
      renderer,
      sala.contactShadowTex,
      qualidade,
      {
        onTextureReady: requestRender,
        onClearCartridgeLabel: () => consoleRig.setCartridgeLabel(null),
      },
    );

    const initialPose = calcularPoseCamera(
      stateRef.current.fase,
      stateRef.current.consoleAtivo,
      0,
      null,
      renderBundle.width / Math.max(1, renderBundle.height),
    );
    camCtrl = createCameraController(
      renderBundle.width,
      renderBundle.height,
      initialPose,
      prefersReducedMotion,
    );
    renderBundle.setupPipeline(scene, camCtrl.camera);

    const emitTvRectIfNeeded = () => {
      const projected =
        stateRef.current.fase === "tv_ligada"
          ? tvBundle.projectTvRect(camCtrl.camera, renderer.domElement)
          : null;
      const serialized = projected ? JSON.stringify(projected) : "";
      if (serialized !== lastTvRectStr) {
        lastTvRectStr = serialized;
        onTvRectRef.current(projected);
      }
    };

    const initialConsole =
      stateRef.current.consoleAtivo ?? "Super Nintendo Entertainment System";
    const syncConsoleDisplay = (consoleKey: ConsoleKey, grupo: ConsoleGrupo) => {
      consoleShelf.setState(consoleKey, grupo, countsRef.current, camCtrl.camera.aspect);
      sala.setLivingScrollInfo(consoleKey, catalogRef.current[consoleKey]);
      requestRender();
    };
    syncConsoleDisplay(initialConsole, grupoRef.current);
    const built = boxesCtrl.buildShelfForConsole(
      catalogRef.current[initialConsole],
      initialConsole,
      stateRef.current.jogoSelecionadoId,
      stateRef.current.indiceFocado,
    );
    currentScrollX = built.initialScrollX;
    targetScrollX = built.initialScrollX;

    // Se remontou por troca de qualidade já focado em um índice avançado, centraliza nele
    const initLayout = boxesCtrl.getLayout();
    const initFocusedSlot = initLayout.slots[stateRef.current.indiceFocado];
    if (stateRef.current.fase === "prateleira" && initFocusedSlot) {
      const sx = clamp(initFocusedSlot.x, initLayout.minScrollX, initLayout.maxScrollX);
      currentScrollX = sx;
      targetScrollX = sx;
      boxesCtrl.boxesSlidingGroup.position.x = SHELF_BAY_CENTER_X - sx;
      boxesCtrl.updateVisibleBoxTextures(
        initialConsole,
        sx,
        stateRef.current.jogoSelecionadoId,
        stateRef.current.indiceFocado,
      );
    }

    consoleRig.setActiveConsole(initialConsole);

    // Restaura a caixa selecionada na mesa caso tenha remontado por troca de qualidade/tom da madeira
    if (
      (stateRef.current.fase === "caixa_na_mao" || stateRef.current.fase === "tv_ligada") &&
      stateRef.current.jogoSelecionadoId
    ) {
      const selEntry = boxesCtrl
        .getEntries()
        .find((b) => b.game.id === stateRef.current.jogoSelecionadoId);
      if (selEntry) {
        if (stateRef.current.fase === "caixa_na_mao") {
          scene.add(selEntry.group);
          boxesCtrl.setEntryClipped(selEntry, false);
          selEntry.group.visible = true;
          selEntry.group.position.set(
            HAND_BOX_TABLE_POS[0],
            HAND_BOX_TABLE_POS[1] + 0.08,
            HAND_BOX_TABLE_POS[2],
          );
          selEntry.group.rotation.set(0, -0.22, 0);
        } else {
          selEntry.group.visible = false;
          sala.tvGlow.intensity = 3.2;
          tvBundle.setLedActive(true);
        }
      }
    }

    const calcTextureBytes = (tex: THREE.Texture | null | undefined): number => {
      if (!tex || !tex.image) return 0;
      const img = tex.image as { width?: number; height?: number };
      const w = img.width || 0;
      const h = img.height || 0;
      if (!w || !h) return 0;
      const mipFactor = tex.generateMipmaps ? 4 / 3 : 1;
      return w * h * 4 * mipFactor;
    };

    const measureGpuTextureMB = () => {
      const seen = new Set<string>();
      let totalBytes = 0;
      const addTex = (t: THREE.Texture | null | undefined) => {
        if (!t || seen.has(t.uuid)) return;
        seen.add(t.uuid);
        totalBytes += calcTextureBytes(t);
      };

      const woodBytes =
        calcTextureBytes(sala.woodSet.map) +
        calcTextureBytes(sala.woodSet.normalMap) +
        calcTextureBytes(sala.woodSet.roughnessMap);

      scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.Points)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          const matAny = m as unknown as Record<string, THREE.Texture | null | undefined>;
          for (const key of [
            "map",
            "normalMap",
            "bumpMap",
            "roughnessMap",
            "emissiveMap",
          ]) {
            addTex(matAny[key]);
          }
        }
      });

      return {
        woodTextureMB: +(woodBytes / (1024 * 1024)).toFixed(2),
        estimatedTextureMB: +(totalBytes / (1024 * 1024)).toFixed(2),
      };
    };

    const updateDebugSnapshot = () => {
      if (process.env.NODE_ENV !== "production") {
        const mem = measureGpuTextureMB();
        window.__LOCADORA_DEBUG__ = {
          canvasCount: container.querySelectorAll("canvas").length,
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          woodTextureMB: mem.woodTextureMB,
          estimatedTextureMB: mem.estimatedTextureMB,
          fase: stateRef.current.fase,
          consoleAtivo: stateRef.current.consoleAtivo,
          qualidade: nivelQualidade,
          tomMadeira,
        };
      }
    };

    renderBundle.setFrameHandler((dt) => {
      elapsedSec += dt;
      const s = stateRef.current;
      const boxEntries = boxesCtrl.getEntries();

      let keepAnimating = camCtrl.step(
        dt,
        s.fase,
        elapsedSec,
        qualidade.ambientAnimations,
      );

      // Vida na sala nos níveis Média/Alta (pausa em tv_ligada para não competir com o vídeo)
      if (qualidade.ambientAnimations && !prefersReducedMotion && s.fase !== "tv_ligada") {
        sala.stepAmbient(elapsedSec);
        moveis.stepAmbient(elapsedSec);
        consoleRig.pulseLed(elapsedSec);
        keepAnimating = true;
      }

      if (consoleShelf.update(dt, prefersReducedMotion)) {
        keepAnimating = true;
      }

      if (shelfSwapAnim.active) {
        if (prefersReducedMotion) {
          shelfSwapAnim.active = false;
          boxesCtrl.boxesSlidingGroup.position.y = 0;
        } else {
          shelfSwapAnim.elapsed += dt;
          const p = Math.min(1, shelfSwapAnim.elapsed / shelfSwapAnim.duration);
          const easeOut = 1 - Math.pow(1 - p, 3);
          boxesCtrl.boxesSlidingGroup.position.y = (1 - easeOut) * -0.075;
          if (p >= 1) {
            shelfSwapAnim.active = false;
            boxesCtrl.boxesSlidingGroup.position.y = 0;
          } else {
            keepAnimating = true;
          }
        }
      }

      if (s.fase === "prateleira") {
        const diff = targetScrollX - currentScrollX;
        if (Math.abs(diff) > 0.002) {
          currentScrollX += diff * Math.min(1, dt * 10);
          boxesCtrl.boxesSlidingGroup.position.x = SHELF_BAY_CENTER_X - currentScrollX;
          if (s.consoleAtivo) {
            boxesCtrl.updateVisibleBoxTextures(
              s.consoleAtivo,
              currentScrollX,
              s.jogoSelecionadoId,
              s.indiceFocado,
            );
          }
          keepAnimating = true;
        } else if (diff !== 0) {
          currentScrollX = targetScrollX;
          boxesCtrl.boxesSlidingGroup.position.x = SHELF_BAY_CENTER_X - currentScrollX;
          if (s.consoleAtivo) {
            boxesCtrl.updateVisibleBoxTextures(
              s.consoleAtivo,
              currentScrollX,
              s.jogoSelecionadoId,
              s.indiceFocado,
            );
          }
        }
      }

      if (s.fase === "tv_ligada" && !camCtrl.isTransitioning()) {
        emitTvRectIfNeeded();
      }

      const focusedEntry = s.fase === "prateleira" ? boxEntries[s.indiceFocado] : undefined;
      if (focusedEntry && focusedEntry.group.parent === boxesCtrl.boxesSlidingGroup) {
        boxesCtrl.focusRing.visible = true;
        boxesCtrl.focusRing.position.copy(focusedEntry.group.position);
        boxesCtrl.focusRing.scale.set(
          focusedEntry.slot.width + 0.03,
          focusedEntry.slot.height + 0.03,
          focusedEntry.slot.depth + 0.03,
        );
      } else {
        boxesCtrl.focusRing.visible = false;
      }

      for (const entry of boxEntries) {
        const isSelected = s.jogoSelecionadoId === entry.game.id;
        if (isSelected && (s.fase === "caixa_na_mao" || actionAnim.kind !== "none")) {
          continue;
        }
        const wantHover = s.fase === "prateleira" && hoveredIndex === entry.slot.index ? 1 : 0;
        if (Math.abs(wantHover - entry.hoverAmt) > 0.01) {
          entry.hoverAmt += (wantHover - entry.hoverAmt) * Math.min(1, dt * 14);
          keepAnimating = true;
        } else {
          entry.hoverAmt = wantHover;
        }
        entry.group.position.set(
          entry.slot.x,
          entry.slot.y + entry.hoverAmt * 0.06,
          entry.slot.z + entry.hoverAmt * 0.12,
        );
        entry.group.rotation.set(0, 0, 0);
        entry.group.scale.setScalar(1);
      }

      if (s.fase === "caixa_na_mao" && s.jogoSelecionadoId) {
        const sel = boxEntries.find((b) => b.game.id === s.jogoSelecionadoId);
        if (sel) {
          handBoxSpinTime += dt;
          const targetPos = new THREE.Vector3(...HAND_BOX_TABLE_POS);
          sel.group.position.lerp(targetPos, Math.min(1, dt * 8));
          sel.group.scale.lerp(new THREE.Vector3(1.22, 1.22, 1.22), Math.min(1, dt * 8));
          sel.group.rotation.x = THREE.MathUtils.lerp(
            sel.group.rotation.x,
            -0.22,
            Math.min(1, dt * 8),
          );
          sel.group.rotation.y = Math.sin(handBoxSpinTime * 0.85) * 0.45;
          keepAnimating = true;
        }
      }

      if (actionAnim.kind === "inserindo") {
        actionAnim.elapsed += dt;
        const p = Math.min(1, actionAnim.elapsed / actionAnim.duration);
        const sel = boxEntries[actionAnim.boxIndex];
        if (sel) {
          const shrink = Math.max(0.01, 1 - easeInOutCubic(Math.min(1, p * 2.2)));
          sel.group.scale.setScalar(shrink);
          if (p > 0.45) sel.group.visible = false;
        }

        consoleRig.cartridgeGroup.visible = true;
        if (p < 0.72) {
          const arcT = easeInOutCubic(p / 0.72);
          consoleRig.cartridgeGroup.position.set(
            THREE.MathUtils.lerp(HAND_BOX_TABLE_POS[0], CONSOLE_SLOT_POS[0], arcT),
            THREE.MathUtils.lerp(HAND_BOX_TABLE_POS[1] + 0.15, CONSOLE_SLOT_POS[1] + 0.34, arcT) +
              Math.sin(arcT * Math.PI) * 0.35,
            THREE.MathUtils.lerp(HAND_BOX_TABLE_POS[2], CONSOLE_SLOT_POS[2], arcT),
          );
          consoleRig.cartridgeGroup.rotation.x = THREE.MathUtils.lerp(0.35, 0, arcT);
        } else {
          const slideT = easeInOutCubic((p - 0.72) / 0.28);
          consoleRig.cartridgeGroup.position.set(
            CONSOLE_SLOT_POS[0],
            THREE.MathUtils.lerp(CONSOLE_SLOT_POS[1] + 0.34, CONSOLE_SLOT_POS[1] + 0.04, slideT),
            CONSOLE_SLOT_POS[2],
          );
        }

        tvBundle.drawStaticFrame();
        sala.tvGlow.intensity = 3.8;
        tvBundle.setLedActive(true);
        keepAnimating = true;

        if (p >= 1) {
          actionAnim.kind = "none";
          tvBundle.setIdleScreen();
          dispatchRef.current({ type: "ANIMACAO_INSERCAO_CONCLUIDA" });
        }
      }

      if (actionAnim.kind === "devolvendo") {
        actionAnim.elapsed += dt;
        const p = Math.min(1, actionAnim.elapsed / actionAnim.duration);
        const sel = boxEntries[actionAnim.boxIndex];

        if (p < 0.42) {
          const liftT = easeInOutCubic(p / 0.42);
          consoleRig.cartridgeGroup.visible = true;
          consoleRig.cartridgeGroup.position.set(
            CONSOLE_SLOT_POS[0],
            THREE.MathUtils.lerp(CONSOLE_SLOT_POS[1] + 0.04, CONSOLE_SLOT_POS[1] + 0.48, liftT),
            CONSOLE_SLOT_POS[2],
          );
        } else {
          consoleRig.cartridgeGroup.visible = false;
        }

        if (sel) {
          sel.group.visible = true;
          const backT = easeInOutCubic(Math.max(0, (p - 0.2) / 0.8));
          const worldTargetX = SHELF_BAY_CENTER_X - currentScrollX + sel.slot.x;
          sel.group.scale.setScalar(THREE.MathUtils.lerp(0.7, 1, backT));
          sel.group.position.set(
            THREE.MathUtils.lerp(HAND_BOX_TABLE_POS[0], worldTargetX, backT),
            THREE.MathUtils.lerp(HAND_BOX_TABLE_POS[1], sel.slot.y, backT),
            THREE.MathUtils.lerp(HAND_BOX_TABLE_POS[2], sel.slot.z, backT),
          );
          sel.group.rotation.set(0, 0, 0);
        }

        sala.tvGlow.intensity = 0;
        tvBundle.setLedActive(false);
        keepAnimating = true;

        if (p >= 1) {
          actionAnim.kind = "none";
          consoleRig.cartridgeGroup.visible = false;
          if (sel) {
            boxesCtrl.boxesSlidingGroup.add(sel.group);
            boxesCtrl.setEntryClipped(sel, true);
            sel.group.visible = true;
            sel.group.scale.setScalar(1);
            sel.group.position.set(sel.slot.x, sel.slot.y, sel.slot.z);
          }
          dispatchRef.current({ type: "ANIMACAO_DEVOLUCAO_CONCLUIDA" });
        }
      }

      renderBundle.renderFrame(scene, camCtrl.camera);
      updateDebugSnapshot();
      return keepAnimating;
    });

    const startStateCamera = (duration: number) => {
      const s = stateRef.current;
      const selEntry = s.jogoSelecionadoId
        ? boxesCtrl.getEntries().find((b) => b.game.id === s.jogoSelecionadoId)
        : undefined;
      const pose = calcularPoseCamera(
        s.fase,
        s.consoleAtivo,
        currentScrollX,
        selEntry?.slot ?? null,
        camCtrl.camera.aspect,
      );
      camCtrl.startTransition(pose, duration);
      requestRender();
    };

    syncGrupoRef.current = (grupo: ConsoleGrupo) => {
      consoleShelf.setState(
        stateRef.current.consoleAtivo ?? "Super Nintendo Entertainment System",
        grupo,
        countsRef.current,
        camCtrl.camera.aspect,
      );
      requestRender();
    };

    syncStateRef.current = (prev: LocadoraState, next: LocadoraState) => {
      if (disposed) return;

      if (next.consoleAtivo && next.consoleAtivo !== prev.consoleAtivo) {
        const res = boxesCtrl.buildShelfForConsole(
          catalogRef.current[next.consoleAtivo],
          next.consoleAtivo,
          next.jogoSelecionadoId,
          next.indiceFocado,
        );
        currentScrollX = res.initialScrollX;
        targetScrollX = res.initialScrollX;
        consoleRig.setActiveConsole(next.consoleAtivo);
        syncConsoleDisplay(next.consoleAtivo, grupoRef.current);
        if (!prefersReducedMotion) {
          shelfSwapAnim.active = true;
          shelfSwapAnim.elapsed = 0;
          boxesCtrl.boxesSlidingGroup.position.y = -0.075;
        }
      }

      const entries = boxesCtrl.getEntries();
      const layout = boxesCtrl.getLayout();

      if (prev.fase === "caixa_na_mao" && next.fase === "prateleira" && prev.jogoSelecionadoId) {
        const returned = entries.find((b) => b.game.id === prev.jogoSelecionadoId);
        if (returned) {
          boxesCtrl.boxesSlidingGroup.add(returned.group);
          boxesCtrl.setEntryClipped(returned, true);
          returned.group.visible = true;
          returned.group.scale.setScalar(1);
          returned.group.rotation.set(0, 0, 0);
          returned.group.position.set(returned.slot.x, returned.slot.y, returned.slot.z);
        }
      }

      if (next.fase === "entrada") {
        consoleRig.cartridgeGroup.visible = false;
        sala.tvGlow.intensity = 0;
        tvBundle.setLedActive(false);
        lastTvRectStr = "";
        onTvRectRef.current(null);
        if (prev.fase !== "entrada") {
          startStateCamera(0.8);
        } else {
          requestRender();
        }
        return;
      }

      if (next.fase === "prateleira") {
        const focusedSlot = layout.slots[next.indiceFocado];
        if (focusedSlot && Math.abs(focusedSlot.x - targetScrollX) > 1.35) {
          targetScrollX = clamp(focusedSlot.x, layout.minScrollX, layout.maxScrollX);
        }
        lastTvRectStr = "";
        onTvRectRef.current(null);
        if (prev.fase !== "prateleira" || prev.consoleAtivo !== next.consoleAtivo) {
          startStateCamera(0.78);
        } else {
          requestRender();
        }
        return;
      }

      if (next.fase === "caixa_na_mao") {
        handBoxSpinTime = 0;
        onHoverRef.current(null, null);
        const sel = entries.find((b) => b.game.id === next.jogoSelecionadoId);
        if (sel && sel.group.parent === boxesCtrl.boxesSlidingGroup) {
          const worldPos = new THREE.Vector3();
          sel.group.getWorldPosition(worldPos);
          scene.add(sel.group);
          sel.group.position.copy(worldPos);
          boxesCtrl.setEntryClipped(sel, false);
        }
        startStateCamera(0.68);
        return;
      }

      if (next.fase === "inserindo") {
        boxesCtrl.setTableShadowVisible(false);
        const idx = entries.findIndex((b) => b.game.id === next.jogoSelecionadoId);
        const sel = idx >= 0 ? entries[idx] : undefined;
        consoleRig.setCartridgeLabel(sel?.coverMat.map ?? null);

        actionAnim.kind = "inserindo";
        actionAnim.elapsed = 0;
        actionAnim.duration = 1.15;
        actionAnim.boxIndex = idx;
        startStateCamera(0.8);
        return;
      }

      if (next.fase === "tv_ligada") {
        sala.tvGlow.intensity = 3.8;
        tvBundle.setLedActive(true);
        startStateCamera(0.62);
        return;
      }

      if (next.fase === "devolvendo") {
        const idx = entries.findIndex((b) => b.game.id === next.jogoSelecionadoId);
        lastTvRectStr = "";
        onTvRectRef.current(null);
        actionAnim.kind = "devolvendo";
        actionAnim.elapsed = 0;
        actionAnim.duration = 0.95;
        actionAnim.boxIndex = idx;
        startStateCamera(0.9);
      }
    };

    stepShelfRef.current = (dir: "left" | "right") => {
      const entries = boxesCtrl.getEntries();
      const layout = boxesCtrl.getLayout();
      if (stateRef.current.fase !== "prateleira" || entries.length === 0) return;
      const stepCols = dir === "right" ? 1 : -1;
      const nextIdx = clamp(
        stateRef.current.indiceFocado + stepCols * SHELF_ROWS,
        0,
        entries.length - 1,
      );
      const slot = layout.slots[nextIdx];
      if (slot) {
        targetScrollX = clamp(slot.x, layout.minScrollX, layout.maxScrollX);
      }
      dispatchRef.current({ type: "FOCAR_JOGO", indice: nextIdx, total: entries.length });
      requestRender();
    };

    focusGameIndexRef.current = (index: number) => {
      const entries = boxesCtrl.getEntries();
      const layout = boxesCtrl.getLayout();
      if (stateRef.current.fase !== "prateleira" || entries.length === 0) return;
      const safeIdx = clamp(index, 0, entries.length - 1);
      const slot = layout.slots[safeIdx];
      if (slot) {
        targetScrollX = clamp(slot.x, layout.minScrollX, layout.maxScrollX);
      }
      dispatchRef.current({ type: "FOCAR_JOGO", indice: safeIdx, total: entries.length });
      requestRender();
    };

    const interactions = attachInteractions({
      domElement: renderer.domElement,
      camera: camCtrl.camera,
      getConsoleHitTargets: consoleShelf.getHitTargets,
      prefersReducedMotion,
      getState: () => stateRef.current,
      getEntries: boxesCtrl.getEntries,
      getLayout: boxesCtrl.getLayout,
      getTargetScrollX: () => targetScrollX,
      setTargetScrollX: (x) => {
        targetScrollX = x;
      },
      setHoveredIndex: (idx) => {
        if (hoveredIndex !== idx) {
          hoveredIndex = idx;
          requestRender();
        }
      },
      setParallaxTarget: camCtrl.setParallaxTarget,
      onHoverGame: (game, pos) => onHoverRef.current(game, pos),
      onHoverConsole: (info) => {
        consoleShelf.setHovered(info?.key ?? null);
        onHoverConsoleRef.current(info);
      },
      dispatch: (action) => dispatchRef.current(action),
      requestRender,
    });

    requestRender();

    return () => {
      disposed = true;
      syncStateRef.current = null;
      syncGrupoRef.current = null;
      stepShelfRef.current = null;
      focusGameIndexRef.current = null;

      interactions.detach();
      boxesCtrl.dispose();
      consoleShelf.dispose();
      consoleRig.dispose();
      sala.dispose();
      moveis.dispose();
      tvBundle.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });

      renderBundle.dispose();
      onHoverRef.current(null, null);
      onHoverConsoleRef.current(null);
      onTvRectRef.current(null);
      if (process.env.NODE_ENV !== "production") {
        delete window.__LOCADORA_DEBUG__;
      }
    };
  }, [stepShelfRef, focusGameIndexRef, nivelQualidade, tomMadeira]);

  return <div ref={containerRef} className="w-full h-full touch-none" />;
}
