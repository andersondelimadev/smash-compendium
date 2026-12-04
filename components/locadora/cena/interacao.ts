import * as THREE from "three";
import { CONSOLE_GRUPOS, getGrupoForConsole } from "@/lib/locadora/consoles";
import type { LocadoraAction, LocadoraState } from "@/lib/locadora/estado";
import type { ConsoleKey, LocadoraGame } from "@/lib/locadora/games";
import {
  SHELF_BAY_MAX_X,
  SHELF_BAY_MIN_X,
  SHELF_ROWS,
  clamp,
  type ShelfLayout,
} from "@/lib/locadora/layout";
import type { BoxEntry } from "./caixas";

export interface InteractionsParams {
  domElement: HTMLCanvasElement;
  camera: THREE.Camera;
  getConsoleHitTargets: () => THREE.Object3D[];
  prefersReducedMotion: boolean;
  getState: () => LocadoraState;
  getEntries: () => BoxEntry[];
  getLayout: () => ShelfLayout;
  getTargetScrollX: () => number;
  setTargetScrollX: (x: number) => void;
  setHoveredIndex: (idx: number | null) => void;
  setParallaxTarget: (ndcX: number, ndcY: number) => void;
  onHoverGame: (
    game: LocadoraGame | null,
    clientPos: { x: number; y: number } | null,
  ) => void;
  onHoverConsole: (
    info: { key: ConsoleKey; label: string; x: number; y: number } | null,
  ) => void;
  dispatch: (action: LocadoraAction) => void;
  requestRender: () => void;
}

/** Gerencia ponteiro (clique, arraste, toque, hover), roda do mouse e atalhos de teclado. */
export function attachInteractions(params: InteractionsParams): { detach: () => void } {
  const {
    domElement,
    camera,
    getConsoleHitTargets,
    prefersReducedMotion,
    getState,
    getEntries,
    getLayout,
    getTargetScrollX,
    setTargetScrollX,
    setHoveredIndex,
    setParallaxTarget,
    onHoverGame,
    onHoverConsole,
    dispatch,
    requestRender,
  } = params;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let dragging = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let pointerMoved = false;

  const updatePointerNdc = (clientX: number, clientY: number) => {
    const rect = domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragging = true;
    pointerMoved = false;
    dragStartX = e.clientX;
    dragStartScroll = getTargetScrollX();
  };

  const onPointerMove = (e: PointerEvent) => {
    const s = getState();
    updatePointerNdc(e.clientX, e.clientY);

    if (!prefersReducedMotion && s.fase !== "tv_ligada" && e.pointerType === "mouse") {
      setParallaxTarget(pointerNdc.x, pointerNdc.y);
      requestRender();
    }

    const layout = getLayout();
    const boxEntries = getEntries();

    if (dragging && s.fase === "prateleira") {
      const dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 5) {
        pointerMoved = true;
        const speed = e.pointerType === "touch" ? 0.011 : 0.007;
        setTargetScrollX(clamp(dragStartScroll - dx * speed, layout.minScrollX, layout.maxScrollX));
        onHoverGame(null, null);
        requestRender();
        return;
      }
    }

    if (e.pointerType !== "mouse") return;

    raycaster.setFromCamera(pointerNdc, camera);

    if (s.fase === "entrada") {
      const consoleHits = raycaster.intersectObjects(getConsoleHitTargets(), false);
      const hitConsole = consoleHits[0];
      const shelfKey = hitConsole?.object.userData.consoleShelfKey as ConsoleKey | undefined;
      if (shelfKey) {
        const label = (hitConsole?.object.userData.label as string | undefined) ?? shelfKey;
        domElement.style.cursor = "pointer";
        onHoverGame(null, null);
        onHoverConsole({ key: shelfKey, label, x: e.clientX, y: e.clientY });
        requestRender();
        return;
      }
      onHoverConsole(null);

      if (boxEntries.length > 0) {
        const boxHits = raycaster.intersectObjects(
          boxEntries.map((b) => b.coverMesh),
          false,
        );
        const boxHit = boxHits[0];
        if (boxHit && typeof boxHit.object.userData.boxIndex === "number") {
          const entry = boxEntries[boxHit.object.userData.boxIndex as number];
          if (entry && boxHit.point.x >= SHELF_BAY_MIN_X && boxHit.point.x <= SHELF_BAY_MAX_X) {
            domElement.style.cursor = "pointer";
            onHoverGame(entry.game, { x: e.clientX, y: e.clientY });
            return;
          }
        }
      }
      domElement.style.cursor = "default";
      onHoverGame(null, null);
      return;
    }
    onHoverConsole(null);

    if (s.fase === "prateleira" && boxEntries.length > 0) {
      const meshes = boxEntries.map((b) => b.coverMesh);
      const hits = raycaster.intersectObjects(meshes, false);
      const hit = hits[0];
      if (hit && typeof hit.object.userData.boxIndex === "number") {
        const idx = hit.object.userData.boxIndex as number;
        const entry = boxEntries[idx];
        if (entry && hit.point.x >= SHELF_BAY_MIN_X && hit.point.x <= SHELF_BAY_MAX_X) {
          setHoveredIndex(idx);
          domElement.style.cursor = "pointer";
          onHoverGame(entry.game, { x: e.clientX, y: e.clientY });
          return;
        }
      }
      setHoveredIndex(null);
      domElement.style.cursor = dragging ? "grabbing" : "grab";
      onHoverGame(null, null);
      return;
    }

    domElement.style.cursor = "default";
  };

  const onPointerUp = (e: PointerEvent) => {
    const wasClick = dragging && !pointerMoved;
    dragging = false;
    if (!wasClick) return;

    const s = getState();
    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);

    if (s.fase === "entrada") {
      const consoleHits = raycaster.intersectObjects(getConsoleHitTargets(), false);
      const shelfKey = consoleHits[0]?.object.userData.consoleShelfKey as ConsoleKey | undefined;
      if (shelfKey) {
        onHoverConsole(null);
        dispatch({ type: "TROCAR_CONSOLE_PRATELEIRA", console: shelfKey });
        return;
      }

      const lowerEntries = getEntries();
      if (lowerEntries.length > 0 && s.consoleAtivo) {
        const boxHits = raycaster.intersectObjects(
          lowerEntries.map((b) => b.coverMesh),
          false,
        );
        const boxHit = boxHits[0];
        if (
          boxHit &&
          typeof boxHit.object.userData.boxIndex === "number" &&
          boxHit.point.x >= SHELF_BAY_MIN_X &&
          boxHit.point.x <= SHELF_BAY_MAX_X
        ) {
          onHoverGame(null, null);
          dispatch({ type: "SELECIONAR_CONSOLE", console: s.consoleAtivo });
          return;
        }
      }
      return;
    }

    const boxEntries = getEntries();
    if (s.fase === "prateleira" && boxEntries.length > 0) {
      const meshes = boxEntries.map((b) => b.coverMesh);
      const hits = raycaster.intersectObjects(meshes, false);
      const hit = hits[0];
      const idx = hit?.object.userData.boxIndex as number | undefined;
      if (
        typeof idx === "number" &&
        hit &&
        hit.point.x >= SHELF_BAY_MIN_X &&
        hit.point.x <= SHELF_BAY_MAX_X
      ) {
        const entry = boxEntries[idx];
        if (entry) {
          dispatch({ type: "PEGAR_CAIXA", jogoId: entry.game.id, indice: idx });
        }
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (getState().fase !== "prateleira") return;
    e.preventDefault();
    const layout = getLayout();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    setTargetScrollX(clamp(getTargetScrollX() + delta * 0.004, layout.minScrollX, layout.maxScrollX));
    requestRender();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const s = getState();
    const boxEntries = getEntries();
    const layout = getLayout();

    if (s.fase === "entrada") {
      const activeKey: ConsoleKey = s.consoleAtivo ?? "Super Nintendo Entertainment System";
      const grupoId = getGrupoForConsole(activeKey);
      const groupConsoles =
        CONSOLE_GRUPOS.find((g) => g.id === grupoId)?.consoles ?? CONSOLE_GRUPOS[0]!.consoles;

      if (e.key >= "1" && e.key <= "8") {
        const idx = Number(e.key) - 1;
        const target = groupConsoles[idx];
        if (target) {
          e.preventDefault();
          dispatch({ type: "TROCAR_CONSOLE_PRATELEIRA", console: target });
        }
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const curIdx = groupConsoles.indexOf(activeKey);
        if (curIdx >= 0) {
          e.preventDefault();
          const step = e.key === "ArrowRight" ? 1 : -1;
          const nextIdx = (curIdx + step + groupConsoles.length) % groupConsoles.length;
          dispatch({ type: "TROCAR_CONSOLE_PRATELEIRA", console: groupConsoles[nextIdx]! });
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        dispatch({ type: "SELECIONAR_CONSOLE", console: activeKey });
      }
      return;
    }

    if (s.fase === "prateleira") {
      if (e.key === "Escape") {
        e.preventDefault();
        dispatch({ type: "VOLTAR_ENTRADA" });
        return;
      }
      if (e.key === "Enter") {
        const focused = boxEntries[s.indiceFocado];
        if (focused) {
          e.preventDefault();
          dispatch({ type: "PEGAR_CAIXA", jogoId: focused.game.id, indice: s.indiceFocado });
        }
        return;
      }

      let delta = 0;
      if (e.key === "ArrowRight") delta = SHELF_ROWS;
      else if (e.key === "ArrowLeft") delta = -SHELF_ROWS;
      else if (e.key === "ArrowDown") delta = 1;
      else if (e.key === "ArrowUp") delta = -1;

      if (delta !== 0 && boxEntries.length > 0) {
        e.preventDefault();
        const nextIdx = clamp(s.indiceFocado + delta, 0, boxEntries.length - 1);
        const slot = layout.slots[nextIdx];
        if (slot) {
          setTargetScrollX(clamp(slot.x, layout.minScrollX, layout.maxScrollX));
        }
        dispatch({ type: "FOCAR_JOGO", indice: nextIdx, total: boxEntries.length });
        requestRender();
      }
      return;
    }

    if (s.fase === "caixa_na_mao") {
      if (e.key === "Escape") {
        e.preventDefault();
        dispatch({ type: "SOLTAR_CAIXA" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        dispatch({ type: "INSERIR_CARTUCHO" });
      }
      return;
    }

    if (s.fase === "tv_ligada" && e.key === "Escape") {
      e.preventDefault();
      dispatch({ type: "DEVOLVER_CARTUCHO" });
    }
  };

  domElement.addEventListener("pointerdown", onPointerDown);
  domElement.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  domElement.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);

  return {
    detach: () => {
      domElement.removeEventListener("pointerdown", onPointerDown);
      domElement.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      domElement.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
