import { db } from "@/lib/db";
import { Metadata } from "next";
import MusicBrowser, { type MusicTrack } from "./MusicBrowser";
import previewIds from "@/lib/music-previews.json";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Músicas",
  description: "Trilha sonora completa do Super Smash Bros. Ultimate — 1076 faixas com arranjos originais.",
};

// faixas com prévia de 10 s (gerada por scripts/admin/generate-music-previews.ts)
const PREVIEWS = new Set<string>(previewIds);

export default async function MusicPage() {
  // Ordem do jogo: o id (cuid) cresce com a ordem em que a lista da wiki foi importada
  // (série por série, faixa por faixa). As duas seções "extras" foram importadas primeiro, mas vão pro fim.
  const all = await db.music.findMany({
    orderBy: { id: "asc" },
    include: { franchise: { select: { name: true, svgIconUrl: true } } },
  });
  const extra = (n: string) => n.startsWith("Tracks not listed") || n.startsWith("Tracks only used");
  const raw = [...all.filter(m => !extra(m.franchise.name)), ...all.filter(m => extra(m.franchise.name))];

  const tracks: MusicTrack[] = raw.map(m => ({
    id:              m.id,
    title:           m.title,
    arranger:        m.arranger      ?? null,
    duration:        m.duration      ?? null,
    sourceGame:      m.sourceGame    ?? null,
    compositionType: m.compositionType ?? null,
    youtubeId:       m.youtubeId     ?? null,
    hasPreview:      PREVIEWS.has(m.id),
    isRemix:         m.isRemix,
    franchiseName:   m.franchise.name,
    franchiseIcon:   m.franchise.svgIconUrl ?? null,
  }));

  return <MusicBrowser tracks={tracks} />;
}
