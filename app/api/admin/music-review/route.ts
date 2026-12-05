import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { revalidateSite } from "@/lib/cache";
import { parseVideoId, readCandidates, saveDecision } from "@/lib/music-review";

// POST { musicId, action: "approve" | "reject", videoId? }  (videoId opcional: troca pelo link colado)
export async function POST(req: NextRequest) {
  const { musicId, action, videoId } = await req.json() as { musicId?: string; action?: string; videoId?: string };
  const row = readCandidates().find(r => r.musicId === musicId);
  if (!musicId || !row) return NextResponse.json({ error: "Faixa desconhecida" }, { status: 400 });
  if (action === "reject") { saveDecision(musicId, "rejected"); return NextResponse.json({ ok: true }); }
  if (action !== "approve") return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  const id = videoId ? parseVideoId(videoId) : row.video.id;
  if (!id) return NextResponse.json({ error: "Link ou ID inválido" }, { status: 400 });
  await db.music.update({ where: { id: musicId }, data: { youtubeId: id } });
  saveDecision(musicId, "approved");
  revalidateSite();
  return NextResponse.json({ ok: true, youtubeId: id });
}
