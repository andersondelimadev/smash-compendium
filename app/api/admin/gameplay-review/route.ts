import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { revalidateSite } from "@/lib/cache";
import { parseVideoId } from "@/lib/music-review";
import { readGameplayCandidates, saveGameplayDecision } from "@/lib/gameplay-review";

// POST { gameId, action: "approve" | "reject", videoId? }  (videoId opcional: troca pelo link colado)
export async function POST(req: NextRequest) {
  const { gameId, action, videoId } = await req.json() as { gameId?: string; action?: string; videoId?: string };
  const row = readGameplayCandidates().find(r => r.gameId === gameId);
  if (!gameId || !row) return NextResponse.json({ error: "Jogo desconhecido" }, { status: 400 });
  if (action === "reject") { saveGameplayDecision(gameId, "rejected"); return NextResponse.json({ ok: true }); }
  if (action !== "approve") return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  const id = videoId ? parseVideoId(videoId) : row.video.id;
  if (!id) return NextResponse.json({ error: "Link ou ID inválido" }, { status: 400 });
  await db.chronicleEntry.update({ where: { id: gameId }, data: { gameplayYoutubeId: id } });
  saveGameplayDecision(gameId, "approved");
  revalidateSite();
  return NextResponse.json({ ok: true, youtubeId: id });
}
