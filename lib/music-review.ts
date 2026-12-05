import { readFileSync, writeFileSync, existsSync } from "node:fs";

/** Candidatos que a busca automática não gravou (scratch/youtube-matches.json) e decisões já tomadas na tela de revisão. */
export type ReviewRow = {
  musicId: string; title: string; oldId: string | null;
  video: { id: string; title: string; channel: string };
  seconds: number | null; diff: number | null; why: string;
};
const MATCHES = "scratch/youtube-matches.json";
const DECISIONS = "scratch/youtube-review-decisions.json";

export function readCandidates(): ReviewRow[] {
  if (!existsSync(MATCHES)) return [];
  return (JSON.parse(readFileSync(MATCHES, "utf8")) as { review: ReviewRow[] }).review;
}
export function readDecisions(): Record<string, "approved" | "rejected"> {
  return existsSync(DECISIONS) ? JSON.parse(readFileSync(DECISIONS, "utf8")) : {};
}
export function saveDecision(musicId: string, d: "approved" | "rejected") {
  const all = readDecisions();
  all[musicId] = d;
  writeFileSync(DECISIONS, JSON.stringify(all, null, 2), "utf8");
}
/** ID de vídeo do YouTube a partir de um ID puro ou de um link. */
export function parseVideoId(s: string): string | null {
  const m = s.trim().match(/^([\w-]{11})$|(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
  return m ? (m[1] ?? m[2] ?? null) : null;
}
