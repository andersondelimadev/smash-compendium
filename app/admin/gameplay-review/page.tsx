import { db } from "@/lib/db";
import { readGameplayCandidates, readGameplayDecisions } from "@/lib/gameplay-review";
import ReviewList from "./ReviewList";

export const dynamic = "force-dynamic";

export default async function GameplayReviewPage() {
  const decisions = readGameplayDecisions();
  const all = readGameplayCandidates();
  const current = new Map((await db.chronicleEntry.findMany({ where: { id: { in: all.map(r => r.gameId) } }, select: { id: true, gameplayYoutubeId: true } })).map(g => [g.id, g.gameplayYoutubeId]));
  // pendentes: sem decisão e ainda sem vídeo (não passa por cima de edição feita em outro lugar)
  const rows = all.filter(r => !decisions[r.gameId] && !current.get(r.gameId));
  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-1 text-2xl font-black">Revisão de longplays</h1>
      <p className="mb-6 text-sm text-slate-400">{rows.length} pendentes de {all.length}. Abra o vídeo, confira se é o jogo certo (e completo) e aprove ou recuse. Você também pode colar outro link.</p>
      <ReviewList rows={rows} />
    </div>
  );
}
