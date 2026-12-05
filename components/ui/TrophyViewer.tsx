"use client";

import { useState, useEffect, useRef } from "react";
import VirtualList from "./VirtualList";
import SkeletonImage, { Skeleton } from "@/components/ui/SkeletonImage";
import { usePreloadImages } from "@/hooks/usePreloadImages";
import { imgFallback } from "./imgFallback";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import RelatedItemsGrid from "./RelatedItemsGrid";
import type { CollectibleListItem, CollectibleDetail } from "@/lib/collectible-types";
import { useCollectibleDetails } from "@/hooks/useCollectibleDetails";
import AssociatedCards from "./AssociatedCards";
import LocalVideoGif from "./LocalVideoGif";
import ClipVideo from "./ClipVideo";
import { FULL_VIDEOS, cdnUrl, fullImageUrl, boxArtLocalUrl, thumbUrl } from "@/lib/media-config";
import { LangSelector, type Lang } from "./FighterDataZone";
import { pickCollectibleDescription } from "@/lib/collectible-lang";

import FallbackImg from "@/components/ui/FallbackImg";
export type { ChronicleLink } from "@/lib/collectible-types";

/** Item composto usado na renderização: dados da lista + detalhe (valores vazios até o detalhe chegar). */
export type TrophyItem = CollectibleListItem & Omit<CollectibleDetail, "id">;

const EMPTY_DETAIL: Omit<CollectibleDetail, "id"> = {
  nameJp: null, descriptionEn: null, descriptionPt: null, descriptionJp: null, descriptionJpEn: null,
  sourceGame: null, svgIconUrl: null, franchiseId: null,
  videoStartSec: null, videoEndSec: null, videoStartSec2: null, videoEndSec2: null,
  fighterBioVideoStartSec: null, fighterBioVideoEndSec: null,
  relatedItems: [], chronicleLinks: [],
};

const mergeItem = (list: CollectibleListItem, detail?: CollectibleDetail): TrophyItem =>
  ({ ...list, ...EMPTY_DETAIL, ...(detail ?? {}), id: list.id });

// Parse "Super Mario Bros. (NES) / New Super Mario Bros. (NDS)" → ["Super Mario Bros. (NES)", ...]
// Splits only on " / " (space-slash-space) to avoid breaking "Pokémon Red/Blue"
// "SMASH" is a sentinel for fighter trophies (moves, no game origin) — hidden from UI
function parseSourceGames(raw: string | null): string[] {
  if (!raw || raw.toUpperCase() === "SMASH") return [];
  return raw.split(/\s+\/\s+/).map(s => s.trim()).filter(Boolean);
}

// Strip platform suffix for search query: "Super Mario Bros. (NES)" → "Super Mario Bros."
function gameSearchTitle(entry: string): string {
  return entry.replace(/\s*\([^)]+\)\s*$/, "").trim();
}

const SIDEBAR_SIZE = 14;

interface Props {
  trophies:       CollectibleListItem[];
  initialIndex?:  number;
  initialDetail?: CollectibleDetail | null;
}

export default function TrophyViewer({ trophies, initialIndex = 0, initialDetail = null }: Props) {
  const [index, setIndex]         = useState(initialIndex);
  const [direction, setDirection] = useState<"next" | "prev" | null>(null);
  const [query, setQuery]         = useState("");
  const [lang, setLang]           = useState<Lang>("EN");
  const activeRef     = useRef<HTMLButtonElement>(null);
  const lastCurrentRef = useRef<CollectibleListItem | null>(null);

  const filtered = query.trim()
    ? trophies.filter(t =>
        t.name.toLowerCase().includes(query.toLowerCase()) ||
        String(t.orderIndex ?? "").includes(query) ||
        (t.franchiseName ?? "").toLowerCase().includes(query.toLowerCase())
      )
    : trophies;

  const noResults  = query.trim().length > 0 && filtered.length === 0;
  const safeIndex  = Math.min(index, Math.max(0, filtered.length - 1));
  const listCurrent   = filtered[safeIndex];
  // When search yields no results, keep displaying the last valid trophy
  const listDisplayed = listCurrent ?? lastCurrentRef.current ?? trophies[0];

  // Detalhe (descrições, vídeos, jogos de origem...) vem sob demanda; vizinhos são pré-carregados.
  const details = useCollectibleDetails(
    listDisplayed?.id,
    [filtered[safeIndex + 1]?.id, filtered[safeIndex - 1]?.id, filtered[safeIndex + 2]?.id],
    initialDetail,
  );
  const detailReady = !!listDisplayed && !!details[listDisplayed.id];
  const current   = listCurrent   ? mergeItem(listCurrent,   details[listCurrent.id])   : undefined;
  const displayed = listDisplayed ? mergeItem(listDisplayed, details[listDisplayed.id]) : undefined;

  usePreloadImages([filtered[safeIndex - 1], filtered[safeIndex + 1], filtered[safeIndex + 2]].map(t => fullImageUrl(t?.assetRenderUrl)));

  useEffect(() => {
    if (listCurrent) lastCurrentRef.current = listCurrent;
  }, [listCurrent]);

  // O usuário solicitou um scroll com todos os itens, então não precisamos mais cortar a lista.
  // Renderiza todos os itens filtrados na sidebar scrollable.

  // Scroll active into view
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [safeIndex]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight" && safeIndex < filtered.length - 1) {
        setDirection("next"); setIndex(safeIndex + 1);
      } else if (e.key === "ArrowLeft" && safeIndex > 0) {
        setDirection("prev"); setIndex(safeIndex - 1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [safeIndex, filtered.length]);

  // URL sync — update ?trophy=<id> without navigation
  useEffect(() => {
    if (!current) return;
    const url = new URL(window.location.href);
    url.searchParams.set("trophy", current.id);
    window.history.replaceState(null, "", url.toString());
  }, [current?.id]);

  const goNext = () => { if (safeIndex < filtered.length - 1) { setDirection("next"); setIndex(safeIndex + 1); } };
  const goPrev = () => { if (safeIndex > 0)                   { setDirection("prev"); setIndex(safeIndex - 1); } };
  const goTo   = (i: number) => {
    setDirection(i > safeIndex ? "next" : i < safeIndex ? "prev" : null);
    setIndex(i);
  };

  // Click during search → jump to that trophy's real position in full list
  const jumpToFull = () => {
    if (!query.trim() || !current) return;
    const fullIndex = trophies.findIndex(t => t.id === current.id);
    if (fullIndex !== -1) { setDirection(null); setIndex(fullIndex); setQuery(""); }
  };

  const isSearchActive = query.trim().length > 0;
  const games = parseSourceGames(displayed?.sourceGame ?? null);

  if (!displayed) return null;

  const num = displayed.orderIndex ? `#${String(displayed.orderIndex).padStart(3, "0")}` : "—";

  return (
    <div className="flex flex-col gap-5 py-2 xl:gap-3 xl:py-0">

      {/* ── Barra de busca ── */}
      <div className="relative w-full max-w-md mx-auto">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={e => { setQuery(e.target.value); setIndex(0); setDirection(null); }}
          onKeyDown={e => { if (e.key === "Enter") jumpToFull(); }}
          placeholder="Nome, número ou franquia..."
          className="w-full bg-slate-900/80 border border-vault-border/50 rounded-lg pl-10 pr-9 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-vault-accent/50 focus:ring-1 focus:ring-vault-accent/20 transition-colors font-mono"
        />
        {query && (
          <button
            onClick={() => { setQuery(""); setIndex(0); setDirection(null); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* ── Sem resultados ── */}
      {noResults && (
        <div className="flex items-center justify-center gap-2 text-xs font-mono text-slate-600">
          <Search className="w-3.5 h-3.5 opacity-40" />
          <span>Nenhum troféu encontrado para &ldquo;{query}&rdquo;</span>
        </div>
      )}

      {/* ── Progresso ── */}
      {!noResults && filtered.length > 0 && (
        <div className="flex items-center justify-center gap-3 text-xs font-mono text-slate-600">
          <span className="text-vault-accent w-12 text-right tabular-nums">{safeIndex + 1}</span>
          <div className="w-36 h-[2px] bg-slate-800 relative rounded-full overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-vault-accent/50 transition-all duration-150"
              style={{ width: `${((safeIndex + 1) / filtered.length) * 100}%` }}
            />
          </div>
          <span className="w-12 tabular-nums">{filtered.length}</span>
        </div>
      )}

      {/* ── Layout principal: lista | troféu | info ── */}
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_280px] xl:grid-cols-[260px_1fr_460px] gap-3 md:gap-5 items-start xl:items-stretch">

        {/* ── ESQUERDA: sidebar ── */}
        <div className="hidden md:block xl:relative">
        <VirtualList
            count={filtered.length}
            rowHeight={48}
            activeIndex={safeIndex}
            className="hidden md:block bg-slate-900/40 rounded-xl border border-vault-border/30 p-1.5 max-h-[700px] xl:absolute xl:inset-0 xl:max-h-none overflow-y-auto scrollbar-thin scrollbar-thumb-vault-accent/30 scrollbar-track-transparent"
            renderRow={(filteredIdx) => {
              const t = filtered[filteredIdx]!;
            const isActive    = filteredIdx === safeIndex;
            return (
              <button
                key={t.id}
                onClick={() => (isSearchActive && isActive) ? jumpToFull() : goTo(filteredIdx)}
                title={isSearchActive && isActive ? "Clique para ir à posição na lista completa" : t.name}
                className={`h-[46px] flex items-center gap-2 px-2 py-1.5 rounded-lg text-left w-full transition-all ${
                  isActive
                    ? "bg-vault-accent/15 border border-vault-accent/30"
                    : "hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                <div className="relative w-8 h-8 shrink-0 rounded bg-slate-900/60 overflow-hidden">
                  {t.assetRenderUrl && (
                    <img src={thumbUrl(t.assetRenderUrl)} alt={t.name} width={32} height={32} loading="lazy" decoding="async" onError={imgFallback(t.assetRenderUrl)} className="absolute inset-0 h-full w-full object-contain" />
                  )}
                </div>
                <div className="min-w-0 flex-1 flex items-center justify-between">
                  <div className="min-w-0">
                    <p className={`text-[11px] font-medium truncate leading-tight ${isActive ? "text-slate-100" : "text-slate-500"}`}>
                      {t.name}
                    </p>
                    {t.orderIndex != null && (
                      <p className={`text-[9px] font-mono ${isActive ? "text-vault-accent" : "text-slate-700"}`}>
                        #{t.orderIndex}
                      </p>
                    )}
                  </div>
                  {t.smashGameVersion === "SSB4_3DS" && (
                    <span className="text-[10px] font-bold text-red-500 ml-2 shrink-0">(3DS)</span>
                  )}
                  {t.smashGameVersion === "SSB4_WIIU" && (
                    <span className="text-[10px] font-bold text-red-500 ml-2 shrink-0">(WII U)</span>
                  )}
                </div>
                {isSearchActive && isActive && (
                  <span className="text-[9px] text-vault-accent/60 shrink-0">↩</span>
                )}
              </button>
            );
            }}
          />
        </div>

        {/* ── CENTRO: troféu + navegação ── */}
        <div className="flex flex-col items-center gap-3">

          {/* Setas de navegação */}
          <div className="flex items-center gap-2 w-full">
            <button
              onClick={goPrev}
              disabled={safeIndex === 0}
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full border border-slate-800 text-slate-600 hover:text-vault-accent hover:border-vault-accent/50 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
              aria-label="Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex-1 flex gap-2 min-w-0">
              <span className="flex-1 text-[10px] font-mono text-slate-700 truncate text-right">
                {safeIndex > 0 ? filtered[safeIndex - 1]?.name : ""}
              </span>
              <span className="flex-1 text-[10px] font-mono text-slate-700 truncate text-left">
                {safeIndex < filtered.length - 1 ? filtered[safeIndex + 1]?.name : ""}
              </span>
            </div>
            <button
              onClick={goNext}
              disabled={safeIndex === filtered.length - 1}
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full border border-slate-800 text-slate-600 hover:text-vault-accent hover:border-vault-accent/50 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
              aria-label="Próximo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Troféu com efeitos de spirit — key força remount na navegação */}
          <div
            key={safeIndex}
            onClick={isSearchActive ? jumpToFull : undefined}
            className={`flex flex-col items-center gap-2 xl:grid xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:items-start xl:gap-x-5 xl:gap-y-2 xl:w-full ${direction ? `spirit-enter-${direction}` : ""} ${isSearchActive ? "cursor-pointer" : ""}`}
          >
            {/* SSB4 Both: mostra 3DS + WiiU lado a lado */}
            {displayed.smashGameVersion === "SSB4" && displayed.assetRender2Url ? (
              <div className="flex gap-4 items-end justify-center xl:col-start-2 xl:row-start-1">
                {/* 3DS */}
                <div className="flex flex-col items-center gap-1">
                  <div className="relative w-44 h-44 md:w-56 md:h-56 flex items-center justify-center">
                    <div className="spirit-rays absolute inset-0 pointer-events-none opacity-60" />
                    <div className="spirit-glow absolute inset-0 pointer-events-none opacity-60" />
                    <div className="absolute inset-0 pointer-events-none overflow-visible">
                      <span className="spirit-star ss-1" /><span className="spirit-star ss-3" />
                      <span className="spirit-star ss-5" /><span className="spirit-star ss-9" />
                      <span className="spirit-orb so-1"  /><span className="spirit-orb so-4"  />
                      <span className="spirit-orb so-7"  /><span className="spirit-orb so-10" />
                      <span className="spirit-rise sr-1" /><span className="spirit-rise sr-3" />
                    </div>
                    <SkeletonImage
                      src={displayed.assetRender2Url}
                      alt={`${displayed.name} (3DS)`}
                      fill
                      className="object-contain p-1 relative z-10"
                      sizes="224px"
                      priority
                    />
                  </div>
                  <span className="text-[9px] font-mono text-slate-600 uppercase tracking-widest">3DS</span>
                </div>

                {/* WiiU */}
                <div className="flex flex-col items-center gap-1">
                  <div className="relative w-44 h-44 md:w-56 md:h-56 flex items-center justify-center">
                    <div className="spirit-rays absolute inset-0 pointer-events-none opacity-60" />
                    <div className="spirit-glow absolute inset-0 pointer-events-none opacity-60" />
                    <div className="absolute inset-0 pointer-events-none overflow-visible">
                      <span className="spirit-star ss-2" /><span className="spirit-star ss-6" />
                      <span className="spirit-star ss-8" /><span className="spirit-star ss-11" />
                      <span className="spirit-orb so-2"  /><span className="spirit-orb so-5"  />
                      <span className="spirit-orb so-8"  /><span className="spirit-orb so-11" />
                      <span className="spirit-rise sr-2" /><span className="spirit-rise sr-4" />
                    </div>
                    {displayed.assetRenderUrl ? (
                      <SkeletonImage
                        src={displayed.assetRenderUrl}
                        alt={`${displayed.name} (Wii U)`}
                        fill
                        className="object-contain p-1 relative z-10"
                        sizes="224px"
                        priority
                      />
                    ) : (
                      <span className="text-3xl opacity-10 relative z-10">?</span>
                    )}
                  </div>
                  <span className="text-[9px] font-mono text-slate-600 uppercase tracking-widest">Wii U</span>
                </div>
              </div>
            ) : (
              /* Single image — Melee, Brawl, SSB4_3DS, SSB4_WIIU, SSB4 sem imagem dupla */
              <div className="relative w-56 h-56 md:w-64 md:h-64 xl:w-56 xl:h-56 xl:col-start-2 xl:row-start-1 xl:justify-self-center flex items-center justify-center shrink-0">
                {displayed.svgIconUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img loading="lazy" decoding="async"
                    src={displayed.svgIconUrl}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 w-full h-full object-contain opacity-[0.07] scale-90 pointer-events-none"
                  />
                )}
                <div className="spirit-rays absolute inset-0 pointer-events-none" />
                <div className="spirit-glow absolute inset-0 pointer-events-none" />
                <div className="absolute inset-0 pointer-events-none overflow-visible">
                  <span className="spirit-star ss-1"  /><span className="spirit-star ss-2"  />
                  <span className="spirit-star ss-3"  /><span className="spirit-star ss-4"  />
                  <span className="spirit-star ss-5"  /><span className="spirit-star ss-6"  />
                  <span className="spirit-star ss-7"  /><span className="spirit-star ss-8"  />
                  <span className="spirit-star ss-9"  /><span className="spirit-star ss-10" />
                  <span className="spirit-star ss-11" /><span className="spirit-star ss-12" />
                  <span className="spirit-orb so-1"   /><span className="spirit-orb so-2"   />
                  <span className="spirit-orb so-3"   /><span className="spirit-orb so-4"   />
                  <span className="spirit-orb so-5"   /><span className="spirit-orb so-6"   />
                  <span className="spirit-orb so-7"   /><span className="spirit-orb so-8"   />
                  <span className="spirit-orb so-9"   /><span className="spirit-orb so-10"  />
                  <span className="spirit-orb so-11"  /><span className="spirit-orb so-12"  />
                  <span className="spirit-rise sr-1"  /><span className="spirit-rise sr-2"  />
                  <span className="spirit-rise sr-3"  /><span className="spirit-rise sr-4"  />
                </div>
                {displayed.assetRenderUrl ? (
                  <SkeletonImage
                    src={displayed.assetRenderUrl}
                    alt={displayed.name}
                    fill
                    className="object-contain p-1 relative z-10"
                    sizes="256px"
                    priority
                  />
                ) : (
                  <span className="text-5xl opacity-10 relative z-10">?</span>
                )}
              </div>
            )}

            {/* Vídeos: coluna da esquerda, um em cima do outro (telas grandes) */}
            <div className="contents xl:flex xl:flex-col xl:gap-3 xl:col-start-1 xl:row-start-1 xl:row-span-3 xl:w-full">
            {/* Vídeo 360 do troféu se existir (WebM) */}
            {displayed.assetRender2Url && displayed.assetRender2Url.endsWith('.webm') && (
              <div data-video-box className="relative w-full max-w-[360px] md:max-w-[440px] xl:max-w-[470px] h-auto flex justify-center mt-2 mb-2 xl:my-0">
                <ClipVideo
                  src={cdnUrl(displayed.assetRender2Url)}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-auto object-contain rounded-xl border-2 border-vault-accent/40 shadow-xl shadow-vault-accent/20 bg-slate-900/50"
                />
              </div>
            )}

            {/* Local Video Player — trophy rotation */}
            {(() => {
              const isSharedSsb4 = displayed.smashGameVersion === 'SSB4';
              const wiiuSrc = FULL_VIDEOS[displayed.smashGameVersion] ?? "";
              const ds3Src  = FULL_VIDEOS.SSB4_3DS ?? "";

              // Clipe Wii U (ou vídeo único para jogos sem versão dupla)
              const wiiuClip = displayed.videoStartSec != null && displayed.videoEndSec != null && wiiuSrc ? (
                <div data-video-box className="relative w-full xl:max-w-[470px] aspect-video flex justify-center mt-6 rounded-xl overflow-hidden border border-cyan-500/20 shadow-xl bg-black/50">
                  {isSharedSsb4 && <span className="absolute top-2 left-2 z-10 text-xs font-bold bg-black/70 text-yellow-300 px-2 py-0.5 rounded">Wii U</span>}
                  <LocalVideoGif src={wiiuSrc} startSec={displayed.videoStartSec} endSec={displayed.videoEndSec}
                    onError={(v) => { const p = v.closest('[data-video-box]') as HTMLElement; if (p) p.style.display = 'none'; }} />
                </div>
              ) : null;

              // Clipe 3DS (só para troféus SSB4 compartilhados com videoStartSec2)
              const ds3Clip = isSharedSsb4 && displayed.videoStartSec2 != null && displayed.videoEndSec2 != null ? (
                <div data-video-box className="relative w-full xl:max-w-[470px] aspect-video flex justify-center mt-3 rounded-xl overflow-hidden border border-red-500/20 shadow-xl bg-black/50">
                  <span className="absolute top-2 left-2 z-10 text-xs font-bold bg-black/70 text-red-300 px-2 py-0.5 rounded">3DS</span>
                  <LocalVideoGif src={ds3Src} startSec={displayed.videoStartSec2} endSec={displayed.videoEndSec2}
                    onError={(v) => { const p = v.closest('[data-video-box]') as HTMLElement; if (p) p.style.display = 'none'; }} />
                </div>
              ) : null;

              return <>{wiiuClip}{ds3Clip}</>;
            })()}

            {/* Melee only: ZoomZike fighter showcase — só exibe se o troféu não tem timestamp próprio */}
            {displayed.smashGameVersion === "SSBM" && displayed.videoStartSec == null && displayed.fighterBioVideoStartSec != null && displayed.fighterBioVideoEndSec != null && (
              <div data-video-box className="relative w-full xl:max-w-[470px] aspect-video flex justify-center mt-3 rounded-xl overflow-hidden border border-vault-accent/20 shadow-xl bg-black/50">
                <LocalVideoGif
                  src={FULL_VIDEOS.SSBM ?? ""}
                  startSec={displayed.fighterBioVideoStartSec}
                  endSec={displayed.fighterBioVideoEndSec}
                  onError={(v) => { const p = v.closest('[data-video-box]') as HTMLElement; if (p) p.style.display = 'none'; }}
                />
              </div>
            )}

            </div>

            {/* Nome + número */}
            <div className="text-center xl:col-start-2 xl:row-start-2">
              <p className="text-xl font-bold text-slate-100 leading-tight">
                {displayed.name}
                {displayed.smashGameVersion === "SSB4_3DS" && <span className="text-red-500 ml-2 text-lg">(3DS)</span>}
                {displayed.smashGameVersion === "SSB4_WIIU" && <span className="text-red-500 ml-2 text-lg">(WII U)</span>}
              </p>
              {displayed.nameJp && (
                <p className="text-xs text-slate-500 mt-0.5">{displayed.nameJp}</p>
              )}
              <p className="text-xs font-mono mt-1 flex items-center justify-center gap-2">
                <span className="text-vault-accent">{num}</span>
                {displayed.franchiseName && (
                  <span className="text-slate-600">{displayed.franchiseName}</span>
                )}
              </p>
              {isSearchActive && !noResults && (
                <p className="text-[10px] font-mono text-vault-accent/50 mt-1">↩ clique para ir à posição</p>
              )}
            </div>

            <div className="w-full xl:col-start-2 xl:row-start-3"><RelatedItemsGrid items={displayed.relatedItems} /></div>
          </div>
        </div>

        {/* ── DIREITA: descrição ── */}
        <div className="flex flex-col gap-3 pt-1">
          {!detailReady ? (
            <>
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </>
          ) : (
          <>
          {displayed.descriptionEn && (
            <>
              <div className="flex justify-end">
                <LangSelector lang={lang} setLang={setLang} />
              </div>
              <div className="bg-slate-900/50 rounded-xl border border-vault-border/30 p-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-vault-accent/70 block mb-1.5">
                  Descrição
                </span>
                <p className="text-sm text-slate-300 leading-snug">
                  {pickCollectibleDescription(displayed, lang) ?? (
                    <span className="italic text-slate-600">Ainda não traduzido para este idioma.</span>
                  )}
                </p>
              </div>
            </>
          )}

          {/* Jogos de origem — GameCards com capa se disponível */}
          {displayed.chronicleLinks.length > 0 ? (
            <div className="flex flex-col gap-2 mt-2">
              {displayed.chronicleLinks.map(link => (
                <GameCard
                  key={link.id}
                  title={link.titleNtsc}
                  coverUrl={link.boxArtUrl}
                  wikiUrl={link.wikiUrl}
                />
              ))}
            </div>
          ) : games.length > 0 && (
            <div className="flex flex-col gap-2 mt-2">
              {games.map((g, gi) => (
                <a
                  key={gi}
                  href={`/chronicles?q=${encodeURIComponent(gameSearchTitle(g))}`}
                  className="flex items-center gap-1.5 bg-slate-900/60 border border-vault-border/40 hover:border-vault-accent/50 hover:bg-slate-900/80 rounded-lg px-3 py-1.5 transition-all group max-w-sm"
                  title={`Ver ${g} no Chronicles`}
                >
                  <span className="text-[10px] font-mono text-slate-400 group-hover:text-slate-200 transition-colors">{g}</span>
                  <span className="text-[9px] text-vault-accent/40 group-hover:text-vault-accent/80 transition-colors">↗</span>
                </a>
              ))}
            </div>
          )}

          {!displayed.descriptionEn && displayed.chronicleLinks.length === 0 && games.length === 0 && (
            <p className="text-xs text-slate-700 italic text-center mt-8">Sem informações adicionais</p>
          )}
          </>
          )}
        </div>
      </div>

      {detailReady && displayed.franchiseId && (
        <AssociatedCards
          compact
          currentId={displayed.id}
          name={displayed.name}
          franchiseId={displayed.franchiseId}
        />
      )}
    </div>
  );
}

function GameCard({
  title,
  coverUrl,
  wikiUrl,
}: {
  title:    string;
  coverUrl: string | null;
  wikiUrl:  string | null;
}) {
  const inner = (
    <div className={`flex gap-3 items-center rounded-xl border p-3 transition-all ${
      wikiUrl
        ? "bg-slate-900/60 border-vault-border/40 hover:border-vault-accent/50 hover:bg-slate-900/80"
        : "bg-slate-900/40 border-vault-border/20"
    }`}>
      {coverUrl && (
        <div className="relative shrink-0 w-14 aspect-[3/4] bg-slate-900 rounded overflow-hidden border border-vault-border/40 shadow-md">
          <FallbackImg src={coverUrl} localSrc={boxArtLocalUrl(coverUrl, "sm")} alt="" className="absolute inset-0 w-full h-full object-cover object-top" />
        </div>
      )}
      <div className="min-w-0">
        <p className="text-sm text-slate-300 font-medium leading-tight">{title}</p>
        {wikiUrl && (
          <span className="text-[10px] text-vault-accent/60 mt-1 block">↗ Wikipedia</span>
        )}
      </div>
    </div>
  );

  return wikiUrl ? (
    <a href={wikiUrl} target="_blank" rel="noopener noreferrer" className="block max-w-sm">
      {inner}
    </a>
  ) : (
    <div className="max-w-sm">{inner}</div>
  );
}
