"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { Search, Play, Pause, Music2, ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { cdnUrl } from "@/lib/media-config";
import YouTubePlayer from "./YouTubePlayer";
import { seriesIcon, seriesInitials, seriesRank } from "./series";

export interface MusicTrack {
  id:              string;
  title:           string;
  arranger:        string | null;
  duration:        string | null;
  sourceGame:      string | null;
  compositionType: string | null;
  youtubeId:       string | null;
  hasPreview:      boolean;
  isRemix:         boolean;
  franchiseName:   string;
  franchiseIcon:   string | null;
}

interface Props {
  tracks: MusicTrack[];
}

const COMP_TYPE_COLORS: Record<string, string> = {
  "Original":    "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  "New Remix":   "bg-purple-500/20 text-purple-300 border-purple-500/30",
  "Melee Remix": "bg-amber-500/20 text-amber-300 border-amber-500/30",
  "SSB4 Remix":  "bg-red-500/20 text-red-300 border-red-500/30",
  "Brawl Remix": "bg-green-500/20 text-green-300 border-green-500/30",
};

function compTypeClass(ct: string | null): string {
  if (!ct) return "bg-slate-500/20 text-slate-400 border-slate-500/30";
  for (const [key, cls] of Object.entries(COMP_TYPE_COLORS)) {
    if (ct.includes(key)) return cls;
  }
  return "bg-slate-500/20 text-slate-400 border-slate-500/30";
}

/** Ícone da série pintado na cor do texto (como na tela do jogo); sem arquivo, mostra as iniciais. */
function SeriesIcon({ name, icon, className }: { name: string | null; icon: string | null; className: string }) {
  if (!icon) return <span className={`flex items-center justify-center font-black tracking-tight ${className}`}>{name ? seriesInitials(name) : "All"}</span>;
  const mask = `url("${icon}") center / contain no-repeat`;
  return <span aria-hidden className={`block ${className}`}><span className="block w-full h-full bg-current" style={{ mask, WebkitMask: mask }} /></span>;
}

const seconds = (d: string | null) => (d ?? "").split(":").reduce((total, part) => total * 60 + (Number(part) || 0), 0);
const hms = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, "0")).join(":");

export default function MusicBrowser({ tracks }: Props) {
  const [query,       setQuery]       = useState("");
  const [franchise,   setFranchise]   = useState<string | null>(null);
  const [compType,    setCompType]    = useState<string | null>(null);
  const [playing,     setPlaying]     = useState<MusicTrack | null>(null);
  // "youtube" = vídeo inteiro; "preview" = trecho de 10 s hospedado no site
  const [mode,        setMode]        = useState<"youtube" | "preview">("youtube");
  const [notice,      setNotice]      = useState<string | null>(null);
  const [paused,      setPaused]      = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  // séries com faixas, na ordem do jogo
  const series = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const t of tracks) if (!map.has(t.franchiseName)) map.set(t.franchiseName, seriesIcon(t.franchiseName) ?? t.franchiseIcon);
    return [...map].map(([name, icon]) => ({ name, icon })).sort((a, b) => seriesRank(a.name) - seriesRank(b.name) || a.name.localeCompare(b.name));
  }, [tracks]);
  const compTypes = useMemo(() => Array.from(new Set(tracks.map(t => t.compositionType).filter(Boolean) as string[])).sort(), [tracks]);

  /** faixas filtradas, agrupadas por série (todas de uma vez, sem páginas) */
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = tracks.filter(t =>
      (!franchise || t.franchiseName === franchise) &&
      (!compType || t.compositionType === compType) &&
      (!q || t.title.toLowerCase().includes(q) || (t.arranger ?? "").toLowerCase().includes(q) || (t.sourceGame ?? "").toLowerCase().includes(q)));
    return series.map(s => ({ ...s, tracks: match.filter(t => t.franchiseName === s.name) })).filter(g => g.tracks.length);
  }, [tracks, series, query, franchise, compType]);
  const filtered = groups.flatMap(g => g.tracks);
  const stopPreview = useCallback(() => {
    const a = audioRef.current;
    if (a) { a.pause(); a.removeAttribute("src"); a.load(); }
  }, []);

  /** Silencia a trilha ambiente do site (e qualquer outro áudio) antes de tocar uma faixa. */
  const pauseOthers = useCallback(() => {
    document.querySelectorAll("audio").forEach(a => { if (a !== audioRef.current) a.pause(); });
  }, []);

  const playPreview = useCallback((track: MusicTrack, why: string | null = null) => {
    const a = audioRef.current;
    if (!a) return;
    pauseOthers();
    setPlaying(track);
    setMode("preview");
    setNotice(why);
    a.src = cdnUrl(`/audio/previews/${track.id}.mp3`);
    // se o navegador bloquear o início automático, o botão de tocar continua disponível
    a.play().catch(() => setPaused(true));
  }, [pauseOthers]);

  const play = useCallback((track: MusicTrack) => {
    if (!track.youtubeId) { if (track.hasPreview) playPreview(track); return; }
    stopPreview();
    pauseOthers();
    setPlaying(track);
    setMode("youtube");
    setNotice(null);
  }, [playPreview, stopPreview, pauseOthers]);

  /** Plano de reserva: o vídeo falhou, então toca a prévia (se houver). */
  const onVideoError = useCallback(() => {
    if (!playing) return;
    if (playing.hasPreview) playPreview(playing, "Vídeo indisponível: tocando a prévia");
    else setNotice("Vídeo indisponível e sem prévia");
  }, [playing, playPreview]);

  const close = () => { stopPreview(); setPlaying(null); setNotice(null); };

  const playable = filtered.filter(t => t.youtubeId || t.hasPreview);
  const playingIdx = playing ? playable.findIndex(t => t.id === playing.id) : -1;
  const playNext = () => { const t = playable[playingIdx + 1]; if (t) play(t); };
  const playPrev = () => { const t = playable[playingIdx - 1]; if (t) play(t); };
  const withVideo = tracks.filter(t => t.youtubeId).length;
  const selected = series.find(s => s.name === franchise) ?? null;
  const totalSeconds = filtered.reduce((total, t) => total + seconds(t.duration), 0);

  return (
    <div role="main" className="min-h-screen bg-[#070718] text-slate-200 font-mono flex flex-col">

      {/* ── Header ── */}
      <div className="border-b border-cyan-500/10 px-4 md:px-8 py-4 flex items-center gap-4 shrink-0">
        <Link href="/" className="text-[10px] uppercase tracking-widest text-slate-600 hover:text-cyan-400 transition-colors">
          ← Início
        </Link>
        <div className="w-px h-4 bg-slate-700" />
        <Music2 className="w-5 h-5 text-amber-400 shrink-0" />
        <h1 className="text-lg font-bold tracking-widest text-cyan-300 uppercase">Músicas</h1>
        <span className="hidden md:inline text-[10px] text-slate-600 uppercase tracking-widest">Super Smash Bros. Ultimate</span>
        <div className="flex-1" />
        <span className="hidden sm:inline text-[10px] text-slate-600">{withVideo} com link de vídeo · {tracks.filter(t => t.hasPreview).length} com prévia</span>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row lg:items-start">

        {/* ── Escolha da série (como em "Sounds > Music") ── */}
        <aside className="shrink-0 lg:sticky lg:top-0 lg:h-screen lg:w-[400px] flex flex-col bg-gradient-to-b from-[#2433c9] to-[#0d1560] border-b lg:border-b-0 lg:border-r border-cyan-500/20">
          <div className="flex items-center gap-4 p-4 lg:p-5">
            <div className="w-16 h-16 lg:w-24 lg:h-24 shrink-0 bg-white text-[#1b25c4] rounded-sm flex items-center justify-center text-2xl lg:text-3xl shadow-lg">
              <SeriesIcon name={selected?.name ?? null} icon={selected?.icon ?? null} className="w-3/4 h-3/4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm lg:text-base font-bold uppercase tracking-wide text-white leading-tight">{selected?.name ?? "Todas as séries"}</h2>
              <p className="mt-1 text-xs text-blue-100">♪ {filtered.length} · {hms(totalSeconds)}</p>
              <button
                onClick={() => { const first = filtered.find(t => t.youtubeId || t.hasPreview); if (first) play(first); }}
                className="hit-area mt-2 inline-flex items-center gap-2 border border-white/60 text-white text-[10px] uppercase tracking-widest px-3 py-1.5 rounded hover:bg-white/10"
              >
                <Play className="w-3 h-3" /> Tocar
              </button>
            </div>
          </div>

          <div role="group" aria-label="Séries" className="series-grid grid grid-rows-2 grid-flow-col auto-cols-[56px] gap-2 overflow-x-auto px-4 pb-4 lg:grid-rows-none lg:grid-flow-row lg:grid-cols-5 lg:auto-rows-max lg:content-start lg:flex-1 lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto lg:px-5">
            {[{ name: null as string | null, icon: null as string | null }, ...series].map(s => {
              const active = franchise === s.name;
              return (
                <button
                  key={s.name ?? "all"}
                  onClick={() => setFranchise(s.name)}
                  aria-pressed={active}
                  aria-label={s.name ?? "Todas as séries"}
                  title={s.name ?? "Todas as séries"}
                  className={`aspect-square w-full flex items-center justify-center bg-white text-[#1b25c4] text-base rounded-sm border-4 transition-transform hover:scale-105 ${active ? "border-amber-500 shadow-[0_0_0_2px_#000]" : "border-white"}`}
                >
                  <SeriesIcon name={s.name} icon={s.icon} className="w-4/5 h-4/5" />
                </button>
              );
            })}
          </div>
        </aside>

        <div className="flex-1 min-w-0 w-full">
          {/* ── Busca e tipo ── */}
          <div className="px-4 md:px-8 py-4 flex flex-wrap items-center gap-3 border-b border-cyan-500/10">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-600" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                aria-label="Buscar músicas"
                placeholder="Buscar por título, arranjador, jogo..."
                className="w-full bg-transparent border border-cyan-500/15 pl-9 pr-9 py-2 text-xs text-slate-200 placeholder-slate-700 outline-none focus:border-cyan-500/40 rounded"
              />
              {query && (
                <button onClick={() => setQuery("")} aria-label="Limpar busca" className="absolute right-3 top-1/2 -translate-y-1/2">
                  <X className="w-3 h-3 text-slate-600 hover:text-slate-300" />
                </button>
              )}
            </div>
            <select
              value={compType ?? ""}
              onChange={e => setCompType(e.target.value || null)}
              aria-label="Tipo de composição"
              className="bg-[#070718] border border-cyan-500/15 rounded text-xs text-slate-300 px-2 py-2 max-w-full"
            >
              <option value="">Todos os tipos</option>
              {compTypes.map(ct => <option key={ct} value={ct}>{ct}</option>)}
            </select>
            <span className="text-[10px] text-slate-600">{filtered.length} faixas</span>
          </div>
      {/* ── Track list ── */}
      <div className="px-4 md:px-8 py-2" style={{ paddingBottom: playing ? "300px" : "24px" }}>
          {filtered.length === 0 && (
            <p className="text-slate-600 text-sm py-12 text-center">Nenhuma faixa encontrada.</p>
          )}
          {groups.map(group => (
            <section key={group.name} aria-label={group.name}>
              <h3 className="sticky top-0 z-10 flex items-center gap-3 bg-[#070718] border-b border-cyan-500/20 py-2 text-xs font-bold uppercase tracking-widest text-cyan-300">
                <span className="w-7 h-7 shrink-0 flex items-center justify-center bg-white text-[#1b25c4] rounded-sm text-[9px]">
                  <SeriesIcon name={group.name} icon={group.icon} className="w-4/5 h-4/5" />
                </span>
                {group.name}
                <span className="text-[10px] font-normal text-slate-600">♪ {group.tracks.length}</span>
              </h3>
              <div className="flex flex-col divide-y divide-cyan-500/5">
          {group.tracks.map((track, i) => {
            const isPlaying = playing?.id === track.id;
            const canPlay = Boolean(track.youtubeId || track.hasPreview);
            return (
              <div key={track.id} className={`[content-visibility:auto] [contain-intrinsic-size:auto_53px] flex items-center gap-2 rounded transition-colors ${isPlaying ? "bg-cyan-500/8" : "hover:bg-white/3"}`}>
                <button
                  onClick={() => play(track)}
                  disabled={!canPlay}
                  className={`flex flex-1 min-w-0 items-center gap-4 py-3 px-2 text-left group
                    ${isPlaying ? "text-cyan-300" : "text-slate-300"}
                    ${!canPlay ? "opacity-40 cursor-default" : "cursor-pointer"}
                  `}
                >
                  {/* Play icon / index */}
                  <div className="w-8 shrink-0 flex items-center justify-center">
                    {isPlaying ? (
                      <Pause className="w-4 h-4 text-cyan-400" />
                    ) : canPlay ? (
                      <Play className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 transition-colors" />
                    ) : (
                      <span className="text-[10px] text-slate-700">{i + 1}</span>
                    )}
                  </div>

                  {/* Title + source game */}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm truncate font-medium ${isPlaying ? "text-cyan-300" : "text-slate-200"}`}>
                      {track.title}
                    </p>
                    {track.sourceGame && (
                      <p className="text-[10px] text-slate-600 truncate">{track.sourceGame}</p>
                    )}
                  </div>

                  {/* Arranger */}
                  {track.arranger && (
                    <p className="text-[10px] text-slate-600 hidden md:block truncate max-w-[180px] shrink-0">
                      {track.arranger}
                    </p>
                  )}

                  {/* compositionType */}
                  {track.compositionType && (
                    <span className={`text-[9px] uppercase tracking-wider px-2 py-0.5 border rounded hidden lg:block shrink-0 ${compTypeClass(track.compositionType)}`}>
                      {track.compositionType}
                    </span>
                  )}

                  {/* Duration */}
                  {track.duration && (
                    <span className="text-[10px] text-slate-600 w-10 text-right shrink-0">{track.duration}</span>
                  )}
                </button>

                {/* Prévia de 10 s: sempre à mão, mesmo quando há vídeo */}
                <div className="w-14 shrink-0 flex justify-end pr-2">
                  {track.hasPreview && (
                    <button
                      onClick={() => playPreview(track)}
                      aria-label={`Ouvir prévia de 10 segundos de ${track.title}`}
                      title="Prévia de 10 segundos"
                      className="hit-area text-[9px] uppercase tracking-wider px-2 py-1 border border-amber-500/40 text-amber-400 hover:bg-amber-400/10 rounded"
                    >
                      10 s
                    </button>
                  )}
                </div>
              </div>
            );
          })}
              </div>
            </section>
          ))}
      </div>
        </div>
      </div>
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onError={() => { if (audioRef.current?.getAttribute("src")) setNotice("Prévia indisponível no momento"); }}
      />

      {/* ── Vídeo do YouTube (visível enquanto toca) ── */}
      {playing && mode === "youtube" && playing.youtubeId && (
        <div className="fixed right-3 bottom-[76px] z-[60] w-[min(356px,calc(100vw-24px))] h-[200px] border border-cyan-500/30 rounded overflow-hidden shadow-2xl">
          <YouTubePlayer videoId={playing.youtubeId} onError={onVideoError} onEnded={playNext} />
        </div>
      )}

      {/* ── Now Playing bar ── */}
      {playing && (
        <div className="fixed bottom-0 left-0 right-0 z-[60] bg-[#070718] border-t border-cyan-500/20 px-4 md:px-12 py-3 flex items-center gap-4 min-h-[68px]">
          {/* Track info */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-cyan-300 truncate">{playing.title}</p>
            <p className="text-[10px] text-slate-500 truncate" role="status">
              {notice ?? `${mode === "preview" ? "Prévia de 10 s" : "YouTube"} · ${playing.arranger ?? playing.franchiseName}`}
            </p>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 shrink-0">
            {mode === "preview" && (
              <>
                <button
                  onClick={() => { const a = audioRef.current; if (!a) return; if (a.paused) { pauseOthers(); a.play().catch(() => setPaused(true)); } else a.pause(); }}
                  aria-label={paused ? "Tocar prévia" : "Pausar prévia"}
                  className="hit-area text-amber-400 hover:text-amber-300"
                >
                  {paused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                </button>
                {playing.youtubeId && !notice && (
                  <button onClick={() => play(playing)} className="hit-area text-[10px] uppercase tracking-wider text-cyan-400 hover:text-cyan-300">
                    Vídeo
                  </button>
                )}
              </>
            )}
            <button onClick={playPrev} disabled={playingIdx <= 0} aria-label="Faixa anterior" className="hit-area text-slate-500 hover:text-slate-300 disabled:opacity-30">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button onClick={playNext} disabled={playingIdx < 0 || playingIdx >= playable.length - 1} aria-label="Próxima faixa" className="hit-area text-slate-500 hover:text-slate-300 disabled:opacity-30">
              <ChevronRight className="w-5 h-5" />
            </button>
            <button onClick={close} aria-label="Fechar player" className="hit-area text-slate-600 hover:text-slate-400 ml-2">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
