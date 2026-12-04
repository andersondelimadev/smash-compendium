"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Box, ExternalLink, MonitorPlay, Search, Tv, X, Zap } from "lucide-react";
import FallbackImg from "@/components/ui/FallbackImg";
import {
  CONSOLE_GRUPOS,
  CONSOLE_META,
  buildYoutubeLongplayUrl,
  type ConsoleGrupo,
  type ConsoleKey,
  type LocadoraCatalog,
  type LocadoraGame,
} from "@/lib/locadora/games";

interface Props {
  catalog: LocadoraCatalog;
  demoYoutubeId: string | null;
  webglAvailable: boolean;
  fallbackReason: string | null;
  onEnter3D: () => void;
}

export default function ListaAlternativa({
  catalog,
  demoYoutubeId,
  webglAvailable,
  fallbackReason,
  onEnter3D,
}: Props) {
  const [activeGrupo, setActiveGrupo] = useState<ConsoleGrupo>("nintendo_mesa");
  const [activeConsole, setActiveConsole] = useState<ConsoleKey>(
    "Super Nintendo Entertainment System",
  );
  const [query, setQuery] = useState("");
  const [selectedGame, setSelectedGame] = useState<LocadoraGame | null>(null);

  const games = catalog[activeConsole];
  const meta = CONSOLE_META[activeConsole];
  const grupoInfo = CONSOLE_GRUPOS.find((g) => g.id === activeGrupo) ?? CONSOLE_GRUPOS[0]!;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return games;
    return games.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        (g.titleJp?.toLowerCase().includes(q) ?? false),
    );
  }, [games, query]);

  const effectiveYoutubeId = selectedGame
    ? selectedGame.gameplayYoutubeId ?? demoYoutubeId
    : null;

  return (
    <main className="min-h-screen bg-vault-bg text-vault-text flex flex-col font-body">
      {/* Cabeçalho */}
      <header className="sticky top-0 z-30 bg-vault-bg/95 backdrop-blur-md border-b border-vault-border shadow-xl">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <Link
                href="/"
                aria-label="Smash Compendium — início"
                className="inline-flex items-center gap-2 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent rounded"
              >
                <Zap className="h-4 w-4 text-amber-400" strokeWidth={2.5} />
                <span className="font-black italic tracking-tight text-white text-sm">
                  SMASH<span className="text-amber-400">COMPENDIUM</span>
                </span>
              </Link>
              <Link
                href="/chronicles"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-vault-muted hover:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent rounded px-1.5 py-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Chronicles
              </Link>
            </div>

            <button
              type="button"
              onClick={onEnter3D}
              disabled={!webglAvailable}
              title={
                webglAvailable
                  ? "Abrir a cena 3D da locadora"
                  : "Seu navegador não possui suporte a WebGL"
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-vault-accent/60 bg-vault-accent/15 text-vault-accent text-xs font-mono font-bold uppercase tracking-wider hover:bg-vault-accent/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
            >
              <Box className="w-4 h-4" />
              Ver a locadora
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl md:text-2xl font-display font-bold text-slate-100 uppercase tracking-tight">
                Locadora Chronicles — Modo Lista (21 Consoles)
              </h1>
              {fallbackReason && (
                <p className="text-xs text-vault-muted mt-0.5">{fallbackReason}</p>
              )}
            </div>
            <span className="text-xs font-mono text-vault-muted bg-vault-surface border border-vault-border px-2.5 py-1 rounded">
              {filtered.length} de {games.length} jogos
            </span>
          </div>

          {/* Grupos (Nintendo Mesa, Portáteis, PlayStation & Xbox) + Busca */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Famílias de consoles">
              {CONSOLE_GRUPOS.map((g) => {
                const isGroupActive = g.id === activeGrupo;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setActiveGrupo(g.id);
                      if (!g.consoles.includes(activeConsole) && g.consoles[0]) {
                        setActiveConsole(g.consoles[0]);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold uppercase tracking-wider border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent ${
                      isGroupActive
                        ? "bg-vault-accent text-slate-950 border-vault-accent"
                        : "bg-vault-surface/60 text-slate-300 border-vault-border hover:border-slate-500"
                    }`}
                  >
                    {g.label} ({g.consoles.length})
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-vault-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Filtrar em ${meta.shortName}...`}
                aria-label={`Filtrar jogos de ${meta.label}`}
                className="w-full pl-9 pr-3 py-2 text-sm bg-vault-surface border border-vault-border rounded-lg text-slate-100 placeholder:text-vault-muted focus:outline-none focus:ring-2 focus:ring-vault-accent"
              />
            </div>
          </div>

          {/* Abas dos consoles do grupo ativo */}
          <div
            className="flex overflow-x-auto gap-2 pb-1"
            role="tablist"
            aria-label="Consoles da família selecionada"
          >
            {grupoInfo.consoles.map((key) => {
              const cMeta = CONSOLE_META[key];
              const isActive = key === activeConsole;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveConsole(key)}
                  className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-display font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent ${
                    isActive
                      ? "bg-vault-surface border-vault-accent text-white"
                      : "bg-vault-surface/40 border-vault-border text-slate-400 hover:text-slate-200 hover:border-slate-600"
                  }`}
                >
                  {cMeta.logoPath && (
                    <Image
                      src={cMeta.logoPath}
                      alt={cMeta.label}
                      width={24}
                      height={16}
                      className="object-contain brightness-0 invert opacity-90"
                    />
                  )}
                  <span>{cMeta.label}</span>
                  <span className="text-[10px] font-mono text-vault-muted">
                    ({catalog[key].length})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Grade de jogos */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 md:px-6 py-6">
        {filtered.length === 0 ? (
          <div className="text-center py-20 text-vault-muted">
            Nenhum jogo encontrado para &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {filtered.map((game) => {
              const coverSrc = game.coverUrl ?? game.coverLocalUrl;
              return (
                <article
                  key={game.id}
                  className="flex flex-col bg-vault-surface/50 border border-vault-border rounded-lg p-2.5 hover:border-vault-accent/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedGame(game)}
                    className="relative h-[220px] w-full rounded overflow-hidden bg-[#090b14] border border-vault-border p-2 flex items-center justify-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                  >
                    {coverSrc ? (
                      <FallbackImg
                        src={coverSrc}
                        localSrc={game.coverLocalUrl ?? undefined}
                        alt={game.title}
                        className="max-h-full max-w-full w-auto h-auto object-contain group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-slate-800 to-slate-950 rounded-sm">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-vault-accent mb-1">
                          {meta.shortName}
                        </span>
                        <span className="font-display font-bold text-slate-200 text-sm leading-snug">
                          {game.title}
                        </span>
                      </div>
                    )}
                    {game.japaneseOnly && (
                      <span className="absolute top-2 right-2 bg-vault-accent text-slate-950 text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                        Só Japão
                      </span>
                    )}
                  </button>

                  <h2
                    className="mt-2 px-0.5 font-display font-bold text-white text-sm leading-snug line-clamp-2 min-h-[2.35rem]"
                    title={game.title}
                  >
                    {game.title}
                  </h2>

                  <div className="mt-2 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedGame(game)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-vault-accent/15 border border-vault-accent/40 text-vault-accent text-[11px] font-mono font-bold uppercase tracking-wider hover:bg-vault-accent/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                    >
                      <Tv className="w-3.5 h-3.5" />
                      Ver na TV
                    </button>

                    <div className="flex gap-1">
                      {game.wikiUrl ? (
                        <a
                          href={game.wikiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1 text-[10px] font-mono font-bold uppercase py-1.5 border border-cyan-500/40 text-cyan-400 hover:bg-cyan-400/10 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                        >
                          WIKI EUA
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ) : (
                        <span className="flex-1 text-center text-[10px] font-mono uppercase py-1.5 border border-slate-800 text-slate-600 rounded">
                          WIKI EUA
                        </span>
                      )}

                      {game.wikiUrlJp ? (
                        <a
                          href={game.wikiUrlJp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1 text-[10px] font-mono font-bold uppercase py-1.5 border border-cyan-500/40 text-cyan-400 hover:bg-cyan-400/10 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
                        >
                          WIKI JP
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      ) : (
                        <span className="flex-1 text-center text-[10px] font-mono uppercase py-1.5 border border-slate-800 text-slate-600 rounded">
                          WIKI JP
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 px-0.5 text-xs space-y-1">
                    {game.titleJp && (
                      <p className="text-[11px] text-slate-400 truncate" title={game.titleJp}>
                        {game.titleJp}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-vault-muted">EUA</span>
                      <span className="text-amber-400 font-semibold">
                        {game.releaseDateNtsc ?? "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-vault-muted">JP</span>
                      <span className="text-slate-300">{game.releaseDateJp ?? "—"}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal da TV / Ficha do jogo */}
      {selectedGame && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lista-tv-titulo"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedGame(null)}
        >
          <div
            className="w-full max-w-2xl bg-vault-surface border-2 border-vault-border rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-vault-border bg-vault-bg/70">
              <div className="flex items-center gap-2">
                <MonitorPlay className="w-4 h-4 text-vault-accent" />
                <h2 id="lista-tv-titulo" className="font-display font-bold text-base text-white">
                  {selectedGame.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                aria-label="Fechar ficha do jogo"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-vault-border/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-accent"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6">
              {effectiveYoutubeId ? (
                <div className="space-y-3">
                  <div className="aspect-video w-full min-h-[220px] rounded-lg overflow-hidden border border-vault-border bg-black">
                    <iframe
                      src={`https://www.youtube.com/embed/${effectiveYoutubeId}?rel=0`}
                      title={`Gameplay de ${selectedGame.title}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <p className="text-xs text-vault-muted">
                    Exibindo vídeo de demonstração (`?demo={effectiveYoutubeId}`).
                  </p>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  <div className="w-full sm:w-52 h-44 sm:h-48 shrink-0 rounded-lg overflow-hidden border border-vault-border bg-[#090b14] p-2 flex items-center justify-center">
                    {selectedGame.coverUrl || selectedGame.coverLocalUrl ? (
                      <FallbackImg
                        src={(selectedGame.coverUrl ?? selectedGame.coverLocalUrl)!}
                        localSrc={selectedGame.coverLocalUrl ?? undefined}
                        alt={selectedGame.title}
                        className="max-w-full max-h-full w-auto h-auto object-contain"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-3 text-center text-sm font-display font-bold text-slate-300">
                        {selectedGame.title}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-3">
                    <div>
                      <p className="text-xs font-mono uppercase tracking-wider text-vault-accent">
                        {meta.label}
                      </p>
                      <h3 className="text-xl font-display font-bold text-white">
                        {selectedGame.title}
                      </h3>
                      {selectedGame.titleJp && (
                        <p className="text-sm text-slate-400 mt-0.5">{selectedGame.titleJp}</p>
                      )}
                    </div>

                    <dl className="grid grid-cols-2 gap-2 text-xs font-mono bg-vault-bg/70 p-3 rounded-lg border border-vault-border">
                      <div>
                        <dt className="text-vault-muted">Lançamento EUA</dt>
                        <dd className="text-amber-400 font-bold">
                          {selectedGame.releaseDateNtsc ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-vault-muted">Lançamento JP</dt>
                        <dd className="text-slate-200 font-bold">
                          {selectedGame.releaseDateJp ?? "—"}
                        </dd>
                      </div>
                    </dl>

                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                      Vídeo de gameplay ainda não cadastrado.
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={buildYoutubeLongplayUrl(selectedGame.title, meta.label)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-600/20 border border-red-500/50 text-red-200 text-xs font-mono font-bold hover:bg-red-600/30"
                      >
                        Buscar longplay no YouTube <ExternalLink className="w-3 h-3" />
                      </a>
                      {selectedGame.wikiUrl && (
                        <a
                          href={selectedGame.wikiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-cyan-500/50 text-cyan-300 text-xs font-mono font-bold hover:bg-cyan-500/10"
                        >
                          WIKI EUA <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {selectedGame.wikiUrlJp && (
                        <a
                          href={selectedGame.wikiUrlJp}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-cyan-500/50 text-cyan-300 text-xs font-mono font-bold hover:bg-cyan-500/10"
                        >
                          WIKI JP <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
