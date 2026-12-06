import { readFileSync, writeFileSync, existsSync } from "node:fs";

/** Candidatos de longplay achados por scripts/admin/match-gameplay-youtube.ts (scratch/gameplay-matches.json) e decisões da tela de revisão. */
export type GameplayRow = {
  gameId: string; title: string; consoleName: string;
  video: { id: string; title: string; channel: string };
  seconds: number | null; verdict: string;
};
const MATCHES = "scratch/gameplay-matches.json";
const DECISIONS = "scratch/gameplay-review-decisions.json";

export function readGameplayCandidates(): GameplayRow[] {
  if (!existsSync(MATCHES)) return [];
  const j = JSON.parse(readFileSync(MATCHES, "utf8")) as { sure?: GameplayRow[]; review?: GameplayRow[] };
  return [...(j.sure ?? []), ...(j.review ?? [])];
}
export function readGameplayDecisions(): Record<string, "approved" | "rejected"> {
  return existsSync(DECISIONS) ? JSON.parse(readFileSync(DECISIONS, "utf8")) : {};
}
export function saveGameplayDecision(gameId: string, d: "approved" | "rejected") {
  const all = readGameplayDecisions();
  all[gameId] = d;
  writeFileSync(DECISIONS, JSON.stringify(all, null, 2), "utf8");
}
