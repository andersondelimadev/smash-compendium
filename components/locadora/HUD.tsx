"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  Gamepad2,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tv,
  Zap,
} from "lucide-react";
import FallbackImg from "@/components/ui/FallbackImg";
import { descreverEstadoAria, type LocadoraState } from "@/lib/locadora/estado";
import {
  CONSOLE_GRUPOS,
  CONSOLE_META,
  buildYoutubeLongplayUrl,
  type ConsoleGrupo,
  type ConsoleKey,
  type LocadoraCatalog,
  type LocadoraGame,
} from "@/lib/locadora/games";
import {
  buscarIndicePorTitulo,
  encontrarIndicePorDecada,
  extrairDecadasDisponiveis,
} from "@/lib/locadora/layout";
import {
  QUALIDADE_CONFIGS,
  type ModoQualidade,
  type NivelQualidade,
  type TomMadeira,
} from "@/lib/locadora/qualidade";

export interface TvScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

interface Props {
  state: LocadoraState;
  catalog: LocadoraCatalog;
  games: LocadoraGame[];
  grupoAtivo: ConsoleGrupo;
  modoQualidade: ModoQualidade;
  nivelQualidade: NivelQualidade;
  tomMadeira: TomMadeira;
  hoveredGame: { game: LocadoraGame; x: number; y: number } | null;
  hoveredConsole: { key: ConsoleKey; label: string; x: number; y: number } | null;
  tvRect: TvScreenRect | null;
  demoYoutubeId: string | null;
  onChangeGrupo: (grupo: ConsoleGrupo) => void;
  onSelectConsole: (consoleKey: ConsoleKey) => void;
  onOpenGames: () => void;
  onChangeQualidade: (modo: ModoQualidade) => void;
  onChangeTomMadeira: (tom: TomMadeira) => void;
  onBackToEntrance: () => void;
  onStepShelf: (dir: "left" | "right") => void;
  onFocusGameIndex: (index: number) => void;
  onPickFocusedBox: () => void;
  onDropBox: () => void;
  onInsertCartridge: () => void;
  onReturnCartridge: () => void;
  onSwitchToList: () => void;
}

export default function HUD({
  state,
  catalog,
  games,
  grupoAtivo,
  modoQualidade,
  nivelQualidade,
  tomMadeira,
  hoveredGame,
  hoveredConsole,
  tvRect,
  demoYoutubeId,
  onChangeGrupo,
  onSelectConsole,
  onOpenGames,
  onChangeQualidade,
  onChangeTomMadeira,
  onBackToEntrance,
  onStepShelf,
  onFocusGameIndex,
  onPickFocusedBox,
  onDropBox,
  onInsertCartridge,
  onReturnCartridge,
  onSwitchToList,
}: Props) {
  const [searchTerm, setSearchTerm] = useState("");
  const [showConsoleDrawer, setShowConsoleDrawer] = useState(false);

  const focusedGame = games[state.indiceFocado] ?? null;
  const selectedGame =
    (state.jogoSelecionadoId
      ? games.find((g) => g.id === state.jogoSelecionadoId)
      : null) ?? null;

  const consoleMeta = state.consoleAtivo ? CONSOLE_META[state.consoleAtivo] : null;
  const ariaMessage = descreverEstadoAria(state, selectedGame, focusedGame);
  const effectiveYoutubeId = selectedGame
    ? selectedGame.gameplayYoutubeId ?? demoYoutubeId
    : null;

  const activeGroupInfo =
    CONSOLE_GRUPOS.find((g) => g.id === grupoAtivo) ?? CONSOLE_GRUPOS[0]!;

  const decadas = useMemo(() => extrairDecadasDisponiveis(games), [games]);

  const searchMatchesCount = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return 0;
    return games.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        (g.titleJp?.toLowerCase().includes(q) ?? false),
    ).length;
  }, [games, searchTerm]);

  const safeTvRect: TvScreenRect | null = tvRect
    ? {
        ...tvRect,
        width: Math.max(200, tvRect.width),
        height: Math.max(200, tvRect.height),
      }
    : null;

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    const idx = buscarIndicePorTitulo(games, value);
    if (idx >= 0) {
      onFocusGameIndex(idx);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 select-none font-body">
      <div role="status" aria-live="polite" className="sr-only">
        {ariaMessage}
      </div>

      {/* Barra superior */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 bg-vault-bg/90 backdrop-blur-md border border-vault-border rounded-xl px-2.5 sm:px-3 py-1.5 shadow-lg">
          <Link
            href="/"
            aria-label="Smash Compendium — início"
            className="inline-flex items-center gap-1.5 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent rounded"
          >
            <Zap className="h-4 w-4 text-amber-400" strokeWidth={2.5} />
            <span className="hidden sm:inline font-black italic tracking-tight text-white text-xs">
              SMASH<span className="text-amber-400">COMPENDIUM</span>
            </span>
          </Link>

          <span className="text-vault-border" aria-hidden="true">
            |
          </span>

          <Link
            href="/chronicles"
            className="inline-flex items-center gap-1 text-xs font-mono text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent rounded px-1 py-0.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chronicles</span>
          </Link>

          {consoleMeta && (
            <>
              <span className="text-vault-border" aria-hidden="true">
                ·
              </span>
              <span
                className="text-[11px] sm:text-xs font-display font-bold uppercase tracking-wider"
                style={{ color: consoleMeta.neonColor }}
              >
                {consoleMeta.label}
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Seletor de qualidade (Auto / Alta / Média / Econômica) */}
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-vault-bg/90 backdrop-blur-md border border-vault-border text-[11px] font-mono text-slate-200 shadow-lg">
            <SlidersHorizontal className="w-3.5 h-3.5 text-vault-accent hidden sm:inline" />
            <span className="sr-only sm:not-sr-only text-vault-muted">Qualidade:</span>
            <select
              aria-label="Qualidade gráfica 3D"
              value={modoQualidade}
              onChange={(e) => onChangeQualidade(e.target.value as ModoQualidade)}
              className="bg-transparent text-slate-100 font-bold focus:outline-none cursor-pointer"
            >
              <option value="auto" className="bg-vault-bg text-white">
                Auto ({QUALIDADE_CONFIGS[nivelQualidade].label})
              </option>
              <option value="alta" className="bg-vault-bg text-white">
                Alta
              </option>
              <option value="media" className="bg-vault-bg text-white">
                Média
              </option>
              <option value="economica" className="bg-vault-bg text-white">
                Econômica
              </option>
            </select>
          </label>

          {/* Alternador ao vivo do tom da madeira (Escuro / Mel) */}
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-vault-bg/90 backdrop-blur-md border border-vault-border text-[11px] font-mono text-slate-200 shadow-lg">
            <span className="sr-only sm:not-sr-only text-vault-muted">Madeira:</span>
            <select
              aria-label="Tom da madeira"
              value={tomMadeira}
              onChange={(e) => onChangeTomMadeira(e.target.value as TomMadeira)}
              className="bg-transparent text-slate-100 font-bold focus:outline-none cursor-pointer"
            >
              <option value="escuro" className="bg-vault-bg text-white">
                Escuro
              </option>
              <option value="mel" className="bg-vault-bg text-white">
                Mel
              </option>
            </select>
          </label>

          {state.fase === "prateleira" && (
            <>
              <button
                type="button"
                onClick={() => setShowConsoleDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-vault-bg/90 backdrop-blur-md border border-vault-border hover:border-vault-accent text-[11px] font-mono font-bold text-slate-100 shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-vault-accent" />
                Consoles (21)
              </button>
              <button
                type="button"
                onClick={onBackToEntrance}
                className="px-2.5 py-1.5 rounded-xl bg-vault-bg/90 backdrop-blur-md border border-vault-border text-[11px] font-mono text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
              >
                Entrada
              </button>
            </>
          )}

          {state.fase === "tv_ligada" && (
            <button
              type="button"
              onClick={onReturnCartridge}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-vault-accent text-slate-950 font-display font-bold text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Devolver o cartucho (Esc)
            </button>
          )}

          <button
            type="button"
            onClick={onSwitchToList}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-vault-bg/90 backdrop-blur-md border border-vault-border hover:border-vault-accent text-[11px] font-mono font-bold uppercase tracking-wider text-slate-100 shadow-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
          >
            <List className="w-3.5 h-3.5 text-vault-accent" />
            <span className="hidden sm:inline">Ver como lista</span>
            <span className="sm:hidden">Lista</span>
          </button>
        </div>
      </header>

      {/* Painel rápido para trocar entre os 21 consoles direto da prateleira */}
      {state.fase === "prateleira" && showConsoleDrawer && (
        <div className="pointer-events-auto self-center mt-1.5 w-full max-w-3xl bg-vault-bg/95 backdrop-blur-md border border-vault-border rounded-2xl p-3 shadow-2xl space-y-2 z-30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {CONSOLE_GRUPOS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onChangeGrupo(g.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase border ${
                    g.id === grupoAtivo
                      ? "bg-vault-accent text-slate-950 border-vault-accent"
                      : "bg-vault-surface text-slate-300 border-vault-border"
                  }`}
                >
                  {g.label} ({g.consoles.length})
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowConsoleDrawer(false)}
              className="text-[11px] font-mono text-vault-muted hover:text-white px-2 py-1"
            >
              Fechar
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeGroupInfo.consoles.map((key) => {
              const spec = CONSOLE_META[key];
              const isSelected = key === state.consoleAtivo;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setShowConsoleDrawer(false);
                    onSelectConsole(key);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-display font-bold transition-colors ${
                    isSelected
                      ? "bg-vault-surface text-white border-vault-accent"
                      : "bg-vault-surface/60 text-slate-300 border-vault-border hover:border-slate-500"
                  }`}
                >
                  {spec.label}{" "}
                  <span className="font-mono text-[10px] text-vault-muted">
                    ({catalog[key].length})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Barra da prateleira: busca por título + pulo por década + jogo em foco */}
      {state.fase === "prateleira" && focusedGame && (
        <div className="self-center mt-1.5 pointer-events-auto flex flex-col items-center gap-1.5 max-w-full">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 bg-vault-bg/90 backdrop-blur-md border border-vault-border rounded-2xl px-3 sm:px-4 py-1.5 shadow-2xl max-w-full">
            <div className="text-center sm:text-left">
              <p className="text-[10px] font-mono uppercase tracking-wider text-vault-muted">
                Em foco ({state.indiceFocado + 1}/{games.length})
              </p>
              <p className="text-xs sm:text-sm font-display font-bold text-white truncate max-w-[180px] sm:max-w-[280px]">
                {focusedGame.title}
              </p>
            </div>
            <button
              type="button"
              onClick={onPickFocusedBox}
              className="px-3 py-1.5 rounded-xl bg-vault-accent text-slate-950 text-xs font-display font-bold uppercase tracking-wider hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Pegar caixa (Enter)
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 bg-vault-bg/85 backdrop-blur-md border border-vault-border rounded-xl px-2.5 py-1 shadow-lg">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-vault-muted absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Buscar título..."
                aria-label="Buscar jogo na prateleira"
                className="w-36 sm:w-44 pl-7 pr-2 py-1 text-xs bg-vault-surface border border-vault-border rounded-lg text-slate-100 placeholder:text-vault-muted focus:outline-none focus:ring-2 focus:ring-vault-accent"
              />
            </div>
            {searchTerm.trim() !== "" && (
              <span className="text-[10px] font-mono text-amber-300 px-1">
                {searchMatchesCount} achado(s)
              </span>
            )}
            {decadas.length > 1 && (
              <div className="flex items-center gap-1" aria-label="Pular por década">
                {decadas.map((dec) => (
                  <button
                    key={dec}
                    type="button"
                    onClick={() => {
                      const idx = encontrarIndicePorDecada(games, dec);
                      if (idx >= 0) onFocusGameIndex(idx);
                    }}
                    className="px-2 py-0.5 rounded bg-vault-surface border border-vault-border hover:border-vault-accent text-[10px] font-mono text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                  >
                    {String(dec).slice(2)}s
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tooltip do console ou caixa sob o ponteiro */}
      {state.fase === "entrada" && hoveredConsole && (
        <div
          role="tooltip"
          style={{
            left: Math.max(12, Math.min(hoveredConsole.x + 14, window.innerWidth - 240)),
            top: Math.max(64, hoveredConsole.y + 18),
          }}
          className="fixed z-30 pointer-events-none max-w-[220px] rounded-lg bg-vault-bg/95 border border-vault-accent/70 px-3 py-1.5 shadow-2xl"
        >
          <p className="font-display font-bold text-xs text-white leading-snug">
            {hoveredConsole.label}
          </p>
          <p className="text-[10px] font-mono text-vault-accent mt-0.5">
            {catalog[hoveredConsole.key].length} jogos · Clique para ver na estante
          </p>
        </div>
      )}

      {(state.fase === "prateleira" || state.fase === "entrada") && hoveredGame && (
        <div
          role="tooltip"
          style={{
            left: Math.max(12, Math.min(hoveredGame.x + 14, window.innerWidth - 260)),
            top: Math.max(64, hoveredGame.y - 36),
          }}
          className="fixed z-30 pointer-events-none max-w-[240px] rounded-lg bg-vault-bg/95 border border-vault-accent/70 px-3 py-2 shadow-2xl"
        >
          <p className="font-display font-bold text-xs text-white leading-snug">
            {hoveredGame.game.title}
          </p>
          <p className="text-[10px] font-mono text-vault-accent mt-0.5">
            {hoveredGame.game.releaseDateNtsc ?? hoveredGame.game.releaseDateJp ?? "Sem data"}
          </p>
        </div>
      )}

      {/* Área central / overlays por estado */}
      <div className="flex-1 relative flex items-center justify-center">
        {state.fase === "prateleira" && (
          <div className="w-full flex items-center justify-between px-0.5 sm:px-2">
            <button
              type="button"
              onClick={() => onStepShelf("left")}
              aria-label="Mover prateleira para a esquerda"
              className="pointer-events-auto p-2 sm:p-3 rounded-full bg-vault-bg/80 backdrop-blur-md border border-vault-border hover:border-vault-accent text-slate-200 hover:text-vault-accent shadow-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onStepShelf("right")}
              aria-label="Mover prateleira para a direita"
              className="pointer-events-auto p-2 sm:p-3 rounded-full bg-vault-bg/80 backdrop-blur-md border border-vault-border hover:border-vault-accent text-slate-200 hover:text-vault-accent shadow-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Painel da caixa na mão (pousada sobre a mesa) */}
        {state.fase === "caixa_na_mao" && selectedGame && (
          <aside
            aria-label="Detalhes do jogo selecionado"
            className="pointer-events-auto absolute right-0 bottom-1 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2 w-full sm:w-80 bg-vault-surface/95 backdrop-blur-md border border-vault-border rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3.5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] font-mono font-bold uppercase tracking-wider"
                  style={{ color: consoleMeta?.neonColor ?? "#e8a020" }}
                >
                  {consoleMeta?.label}
                </span>
                {selectedGame.japaneseOnly && (
                  <span className="bg-vault-accent text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded">
                    Só Japão
                  </span>
                )}
              </div>
              <h2 className="text-lg font-display font-bold text-white leading-tight mt-1">
                {selectedGame.title}
              </h2>
              {selectedGame.titleJp && (
                <p className="text-xs text-slate-400 mt-1">{selectedGame.titleJp}</p>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs font-mono bg-vault-bg/75 border border-vault-border rounded-xl p-3">
              <div>
                <dt className="text-vault-muted text-[10px] uppercase">EUA</dt>
                <dd className="text-amber-400 font-bold mt-0.5">
                  {selectedGame.releaseDateNtsc ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-vault-muted text-[10px] uppercase">Japão</dt>
                <dd className="text-slate-200 font-bold mt-0.5">
                  {selectedGame.releaseDateJp ?? "—"}
                </dd>
              </div>
            </dl>

            {(selectedGame.wikiUrl || selectedGame.wikiUrlJp) && (
              <div className="flex gap-2">
                {selectedGame.wikiUrl && (
                  <a
                    href={selectedGame.wikiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-cyan-500/40 text-cyan-300 text-[11px] font-mono font-bold hover:bg-cyan-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                  >
                    WIKI EUA
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {selectedGame.wikiUrlJp && (
                  <a
                    href={selectedGame.wikiUrlJp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-cyan-500/40 text-cyan-300 text-[11px] font-mono font-bold hover:bg-cyan-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                  >
                    WIKI JP
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={onInsertCartridge}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-vault-accent text-slate-950 font-display font-bold text-sm uppercase tracking-wide hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Disc3 className="w-4 h-4" />
                {consoleMeta?.tipo === "portatil" ? "Inserir no portátil" : "Inserir no console"}
              </button>
              <button
                type="button"
                onClick={onDropBox}
                className="w-full py-2 px-3 rounded-xl border border-vault-border text-xs font-mono text-slate-300 hover:text-white hover:border-slate-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
              >
                Voltar para prateleira (Esc)
              </button>
            </div>
          </aside>
        )}

        {/* Tela da TV ligada (16:9 alinhada ao tubo 3D) */}
        {state.fase === "tv_ligada" && selectedGame && (
          <div
            style={
              safeTvRect && safeTvRect.visible
                ? {
                    position: "fixed",
                    left: `${safeTvRect.left}px`,
                    top: `${safeTvRect.top}px`,
                    width: `${safeTvRect.width}px`,
                    height: `${safeTvRect.height}px`,
                  }
                : undefined
            }
            className={
              safeTvRect && safeTvRect.visible
                ? "pointer-events-auto z-30 rounded-lg overflow-hidden bg-[#060912] border-2 border-sky-400/40 shadow-[0_0_40px_rgba(91,141,217,0.35)]"
                : "pointer-events-auto z-30 w-[min(92vw,900px)] aspect-video min-h-[200px] rounded-xl overflow-hidden bg-[#060912] border-2 border-sky-400/40 shadow-2xl"
            }
          >
            {effectiveYoutubeId ? (
              <iframe
                src={`https://www.youtube.com/embed/${effectiveYoutubeId}?rel=0`}
                title={`Gameplay de ${selectedGame.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full min-w-[200px] min-h-[200px] border-0"
              />
            ) : (
              <div className="w-full h-full p-2.5 sm:p-6 flex flex-col justify-between bg-gradient-to-br from-[#0b1022] via-[#090d1a] to-[#05070e] text-slate-100 overflow-y-auto">
                <div className="flex gap-3 sm:gap-5 items-center my-auto">
                  <div className="w-24 sm:w-44 h-20 sm:h-36 shrink-0 rounded-md border border-vault-border bg-[#090b14] p-1.5 flex items-center justify-center overflow-hidden shadow-lg">
                    {selectedGame.coverUrl || selectedGame.coverLocalUrl ? (
                      <FallbackImg
                        src={(selectedGame.coverUrl ?? selectedGame.coverLocalUrl)!}
                        localSrc={selectedGame.coverLocalUrl ?? undefined}
                        alt={selectedGame.title}
                        className="max-w-full max-h-full w-auto h-auto object-contain"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-2 text-center text-xs font-display font-bold text-slate-300">
                        {selectedGame.title}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
                    <div className="flex items-center gap-2">
                      <Tv className="w-4 h-4 text-sky-400 shrink-0" />
                      <span className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
                        {consoleMeta?.label}
                      </span>
                      {selectedGame.japaneseOnly && (
                        <span className="bg-vault-accent text-slate-950 text-[10px] font-bold px-1.5 py-0.5 rounded">
                          Só Japão
                        </span>
                      )}
                    </div>
                    <h2 className="font-display font-bold text-base sm:text-2xl text-white leading-tight">
                      {selectedGame.title}
                    </h2>
                    {selectedGame.titleJp && (
                      <p className="text-xs sm:text-sm text-slate-400 truncate">
                        {selectedGame.titleJp}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-x-5 gap-y-1 pt-0.5 text-[11px] sm:text-xs font-mono">
                      <span>
                        <span className="text-vault-muted">EUA: </span>
                        <strong className="text-amber-400">
                          {selectedGame.releaseDateNtsc ?? "—"}
                        </strong>
                      </span>
                      <span>
                        <span className="text-vault-muted">JP: </span>
                        <strong className="text-slate-200">
                          {selectedGame.releaseDateJp ?? "—"}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-2 space-y-2">
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] sm:text-xs text-amber-200">
                    Vídeo de gameplay ainda não cadastrado
                  </div>

                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    <a
                      href={buildYoutubeLongplayUrl(
                        selectedGame.title,
                        consoleMeta?.label ?? "",
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-red-600/20 border border-red-500/50 text-red-200 text-[11px] sm:text-xs font-mono font-bold hover:bg-red-600/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                    >
                      Buscar longplay no YouTube <ExternalLink className="w-3 h-3" />
                    </a>
                    {selectedGame.wikiUrl && (
                      <a
                        href={selectedGame.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-cyan-500/45 text-cyan-300 text-[11px] sm:text-xs font-mono font-bold hover:bg-cyan-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                      >
                        WIKI EUA <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {selectedGame.wikiUrlJp && (
                      <a
                        href={selectedGame.wikiUrlJp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-cyan-500/45 text-cyan-300 text-[11px] sm:text-xs font-mono font-bold hover:bg-cyan-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                      >
                        WIKI JP <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rodapé compacto com seletor agrupado dos 21 consoles na entrada (sem tag footer para manter contraste dos botões) */}
      <div role="region" aria-label="Controles da locadora" className="flex flex-col items-center gap-1.5">
        {state.fase === "entrada" && (
          <div className="pointer-events-auto w-full max-w-7xl bg-vault-bg/95 backdrop-blur-md border border-vault-border rounded-2xl px-3 py-2 shadow-2xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Famílias de consoles">
                {CONSOLE_GRUPOS.map((g) => {
                  const isGroupSelected = g.id === grupoAtivo;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      role="tab"
                      aria-selected={isGroupSelected}
                      onClick={() => onChangeGrupo(g.id)}
                      style={
                        isGroupSelected
                          ? { backgroundColor: "#e8a020", color: "#090b12", borderColor: "#e8a020" }
                          : undefined
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent ${
                        isGroupSelected
                          ? "font-extrabold shadow"
                          : "bg-vault-surface text-slate-300 border-vault-border hover:border-slate-500"
                      }`}
                    >
                      <span className="hidden sm:inline">{g.label}</span>
                      <span className="sm:hidden">{g.shortLabel}</span> ({g.consoles.length})
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-[10px] font-mono text-vault-muted">
                  Clique num console na prateleira ou abaixo (1–8 · Enter para abrir jogos)
                </span>
                <button
                  type="button"
                  onClick={onOpenGames}
                  className="px-2.5 py-1 rounded-lg bg-vault-accent text-slate-950 font-display font-bold text-[11px] uppercase tracking-wider hover:brightness-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Ver jogos
                </button>
              </div>
            </div>

            <div className="flex overflow-x-auto sm:flex-wrap sm:justify-center gap-1.5 pb-0.5">
              {activeGroupInfo.consoles.map((key, idx) => {
                const spec = CONSOLE_META[key];
                const count = catalog[key].length;
                const isActive = key === state.consoleAtivo;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSelectConsole(key)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-display font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent ${
                      isActive
                        ? "bg-vault-surface text-white shadow-md"
                        : "bg-vault-surface/75 hover:bg-vault-surface text-slate-200"
                    }`}
                    style={{ borderColor: isActive ? spec.neonColor : "#2b2f48" }}
                  >
                    <span className="font-mono text-[10px] text-vault-muted">{idx + 1}.</span>
                    <span>{spec.label}</span>
                    <span className="font-mono text-[10px] text-vault-muted">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {state.fase === "inserindo" && (
          <div className="bg-vault-bg/90 backdrop-blur-md border border-vault-accent/60 rounded-full px-5 py-2 text-xs font-mono text-amber-300 shadow-lg">
            Inserindo cartucho no aparelho...
          </div>
        )}

        {state.fase === "devolvendo" && (
          <div className="bg-vault-bg/90 backdrop-blur-md border border-vault-border rounded-full px-5 py-2 text-xs font-mono text-slate-300 shadow-lg">
            Devolvendo cartucho para a prateleira...
          </div>
        )}
      </div>
    </div>
  );
}
