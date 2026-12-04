"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import {
  ESTADO_INICIAL,
  transicionarEstado,
  type LocadoraAction,
} from "@/lib/locadora/estado";
import {
  getGrupoForConsole,
  type ConsoleGrupo,
  type ConsoleKey,
  type LocadoraCatalog,
  type LocadoraGame,
} from "@/lib/locadora/games";
import {
  avaliarRebaixamentoFps,
  detectarQualidadeInicial,
  type ModoQualidade,
  type NivelQualidade,
  type TomMadeira,
} from "@/lib/locadora/qualidade";
import HUD, { type TvScreenRect } from "./HUD";
import ListaAlternativa from "./ListaAlternativa";

const LocadoraCena = dynamic(() => import("./LocadoraCena"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 bg-vault-bg flex flex-col items-center justify-center gap-3 text-vault-text">
      <div className="w-10 h-10 rounded-full border-2 border-vault-accent border-t-transparent animate-spin" />
      <p className="text-sm font-mono text-vault-muted">Carregando a locadora 3D...</p>
    </div>
  ),
});

interface Props {
  catalog: LocadoraCatalog;
  demoYoutubeId: string | null;
  initialTomMadeira?: TomMadeira;
}

function detectWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export default function LocadoraCliente({
  catalog,
  demoYoutubeId,
  initialTomMadeira = "mel",
}: Props) {
  const [state, dispatch] = useReducer(transicionarEstado, ESTADO_INICIAL);
  const [modo, setModo] = useState<"carregando" | "3d" | "lista">("carregando");
  const [grupoAtivo, setGrupoAtivo] = useState<ConsoleGrupo>("nintendo_mesa");
  const [modoQualidade, setModoQualidade] = useState<ModoQualidade>("auto");
  const [nivelAuto, setNivelAuto] = useState<NivelQualidade>("alta");
  const [tomMadeira, setTomMadeira] = useState<TomMadeira>(initialTomMadeira);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [hoveredGame, setHoveredGame] = useState<{
    game: LocadoraGame;
    x: number;
    y: number;
  } | null>(null);
  const [hoveredConsole, setHoveredConsole] = useState<{
    key: ConsoleKey;
    label: string;
    x: number;
    y: number;
  } | null>(null);
  const [tvRect, setTvRect] = useState<TvScreenRect | null>(null);

  const stepShelfRef = useRef<((dir: "left" | "right") => void) | null>(null);
  const focusGameIndexRef = useRef<((index: number) => void) | null>(null);

  useEffect(() => {
    const hasWebGL = detectWebGL();
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isTouch =
      typeof window !== "undefined" &&
      ("ontouchstart" in window || navigator.maxTouchPoints > 0);
    const navExt = navigator as Navigator & { deviceMemory?: number };

    const nivelInicial = detectarQualidadeInicial({
      innerWidth: typeof window !== "undefined" ? window.innerWidth : 1280,
      isTouch,
      deviceMemory: navExt.deviceMemory,
      hardwareConcurrency: navigator.hardwareConcurrency,
      prefersReducedMotion: reducedMotion,
    });

    setNivelAuto(nivelInicial);
    setWebglAvailable(hasWebGL);

    if (!hasWebGL) {
      setFallbackReason("WebGL indisponível neste dispositivo — exibindo modo lista.");
      setModo("lista");
    } else if (reducedMotion) {
      setFallbackReason("Preferência de movimento reduzido ativa — iniciado em modo lista.");
      setModo("lista");
    } else {
      // Celulares (< 768 px) abrem direto no 3D em qualidade Econômica
      setFallbackReason(null);
      setModo("3d");
    }
  }, []);

  useEffect(() => {
    if (modo === "lista") return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevBodyOverscroll = body.style.overscrollBehavior;

    window.scrollTo(0, 0);
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [modo]);

  const nivelEfetivo: NivelQualidade =
    modoQualidade === "auto" ? nivelAuto : modoQualidade;

  const activeGames = state.consoleAtivo ? catalog[state.consoleAtivo] : [];

  const handleDispatch = useCallback((action: LocadoraAction) => {
    if (action.type === "SELECIONAR_CONSOLE" || action.type === "TROCAR_CONSOLE_PRATELEIRA") {
      setGrupoAtivo(getGrupoForConsole(action.console));
    }
    dispatch(action);
  }, []);

  const handleHoverGame = useCallback(
    (game: LocadoraGame | null, clientPos: { x: number; y: number } | null) => {
      if (!game || !clientPos) {
        setHoveredGame(null);
      } else {
        setHoveredGame({ game, x: clientPos.x, y: clientPos.y });
      }
    },
    [],
  );

  const handleFpsSample = useCallback(
    (fps: number) => {
      if (modoQualidade !== "auto") return;
      setNivelAuto((curr) => avaliarRebaixamentoFps(curr, fps));
    },
    [modoQualidade],
  );

  const handleContextLost = useCallback(() => {
    setFallbackReason("Contexto WebGL interrompido — exibindo modo lista.");
    setModo("lista");
  }, []);

  const handlePickFocusedBox = useCallback(() => {
    const focused = activeGames[state.indiceFocado];
    if (focused) {
      dispatch({ type: "PEGAR_CAIXA", jogoId: focused.id, indice: state.indiceFocado });
    }
  }, [activeGames, state.indiceFocado]);

  if (modo === "carregando") {
    return (
      <div className="fixed inset-0 z-40 overflow-hidden bg-vault-bg flex flex-col items-center justify-center gap-3 text-vault-text">
        <div className="w-8 h-8 rounded-full border-2 border-vault-accent border-t-transparent animate-spin" />
        <p className="text-xs font-mono text-vault-muted">Preparando locadora...</p>
      </div>
    );
  }

  if (modo === "lista") {
    return (
      <ListaAlternativa
        catalog={catalog}
        demoYoutubeId={demoYoutubeId}
        webglAvailable={webglAvailable}
        fallbackReason={fallbackReason}
        onEnter3D={() => {
          if (webglAvailable) setModo("3d");
        }}
      />
    );
  }

  return (
    <main className="fixed inset-0 z-40 w-full h-full overflow-hidden bg-vault-bg text-vault-text">
      <LocadoraCena
        catalog={catalog}
        state={state}
        grupoAtivo={grupoAtivo}
        nivelQualidade={nivelEfetivo}
        tomMadeira={tomMadeira}
        dispatch={handleDispatch}
        onHoverGame={handleHoverGame}
        onHoverConsole={setHoveredConsole}
        onTvScreenRect={setTvRect}
        onFpsSample={handleFpsSample}
        onContextLost={handleContextLost}
        stepShelfRef={stepShelfRef}
        focusGameIndexRef={focusGameIndexRef}
      />

      <HUD
        state={state}
        catalog={catalog}
        games={activeGames}
        grupoAtivo={grupoAtivo}
        modoQualidade={modoQualidade}
        nivelQualidade={nivelEfetivo}
        tomMadeira={tomMadeira}
        hoveredGame={hoveredGame}
        hoveredConsole={hoveredConsole}
        tvRect={tvRect}
        demoYoutubeId={demoYoutubeId}
        onChangeGrupo={setGrupoAtivo}
        onSelectConsole={(consoleKey: ConsoleKey) => {
          setGrupoAtivo(getGrupoForConsole(consoleKey));
          if (state.fase === "entrada" && consoleKey !== state.consoleAtivo) {
            dispatch({ type: "TROCAR_CONSOLE_PRATELEIRA", console: consoleKey });
          } else {
            dispatch({ type: "SELECIONAR_CONSOLE", console: consoleKey });
          }
        }}
        onOpenGames={() =>
          dispatch({
            type: "SELECIONAR_CONSOLE",
            console: state.consoleAtivo ?? "Super Nintendo Entertainment System",
          })
        }
        onChangeQualidade={setModoQualidade}
        onChangeTomMadeira={setTomMadeira}
        onBackToEntrance={() => dispatch({ type: "VOLTAR_ENTRADA" })}
        onStepShelf={(dir) => stepShelfRef.current?.(dir)}
        onFocusGameIndex={(idx) => focusGameIndexRef.current?.(idx)}
        onPickFocusedBox={handlePickFocusedBox}
        onDropBox={() => dispatch({ type: "SOLTAR_CAIXA" })}
        onInsertCartridge={() => dispatch({ type: "INSERIR_CARTUCHO" })}
        onReturnCartridge={() => dispatch({ type: "DEVOLVER_CARTUCHO" })}
        onSwitchToList={() => {
          setHoveredGame(null);
          setHoveredConsole(null);
          setTvRect(null);
          setModo("lista");
        }}
      />
    </main>
  );
}
