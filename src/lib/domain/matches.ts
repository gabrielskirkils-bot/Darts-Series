// Me → Matches: a player's finished matches grouped by tournament (design 2026-12-06 player hub).

import type { FinishedTournament, ProfileMatch } from "./ranking";
import { threeDartAverage } from "./stats";

export type MatchStat = {
  matchId: string;
  playerId: string;
  points: number;
  darts: number;
};
export type MatchRow = ProfileMatch & {
  average: number | null;
  opponentId: string;
  won: boolean;
};

/** Newest tournament first; inside a tournament, newest match first. Manual results have no average. */
export function myMatches(
  playerId: string,
  matches: readonly ProfileMatch[],
  stats: readonly MatchStat[],
  tournaments: readonly FinishedTournament[],
): { tournament: FinishedTournament; matches: MatchRow[] }[] {
  const own = new Map(
    stats.filter((s) => s.playerId === playerId).map((s) => [s.matchId, s]),
  );
  const groups = new Map<string, MatchRow[]>();
  for (const m of matches) {
    if (m.p1 !== playerId && m.p2 !== playerId) continue;
    const s = m.isManual ? undefined : own.get(m.id);
    const row: MatchRow = {
      ...m,
      opponentId: m.p1 === playerId ? m.p2 : m.p1,
      won: m.winnerId === playerId,
      average: s ? threeDartAverage(s.points, s.darts) : null,
    };
    groups.set(m.tournamentId, [...(groups.get(m.tournamentId) ?? []), row]);
  }
  return [...tournaments]
    .filter((t) => groups.has(t.id))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.finishedAt ?? "").localeCompare(a.finishedAt ?? ""),
    )
    .map((tournament) => ({
      tournament,
      matches: groups
        .get(tournament.id)!
        .sort((a, b) => (b.finishedAt ?? "").localeCompare(a.finishedAt ?? "")),
    }));
}
