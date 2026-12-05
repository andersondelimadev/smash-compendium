import { db } from "@/lib/db";
import { readCandidates, readDecisions } from "@/lib/music-review";
import ReviewList from "./ReviewList";

export const dynamic = "force-dynamic";

export default async function MusicReviewPage() {
  const decisions = readDecisions();
  const all = readCandidates();
  const current = new Map((await db.music.findMany({ where: { id: { in: all.map(r => r.musicId) } }, select: { id: true, youtubeId: true } })).map(m => [m.id, m.youtubeId]));
  // pendentes: sem decisão e ainda com o vídeo antigo (não passa por cima de edição feita em outro lugar)
  const rows = all.filter(r => !decisions[r.musicId] && current.get(r.musicId) === r.oldId);
  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-1 text-2xl font-black">Revisão de vídeos de música</h1>
      <p className="mb-6 text-sm text-slate-400">{rows.length} pendentes de {all.length}. Abra o vídeo, confira se é a faixa certa e aprove ou recuse. Você também pode colar outro link.</p>
      <ReviewList rows={rows} />
    </div>
  );
}
