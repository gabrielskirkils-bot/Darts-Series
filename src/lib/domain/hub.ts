// "Me" hub overview: the moments a player brags about (design 2026-12-06 player hub).
// Pure: the data layer passes in the same ProfileData the public profile uses.

import { seasonYear, MIN_AVERAGE_DARTS } from "./highlights";
import type { Movement } from "./points";
import {
  playerProfile,
  rankingView,
  type FinishedTournament,
  type ProfileData,
  type ProfileMatch,
} from "./ranking";
import {
  combineTotals,
  headToHead,
  threeDartAverage,
  type WinLoss,
} from "./stats";

export type Opponent = { opponentId: string; won: number; lost: number };

export type HubOverview = {
  lastResult: {
    tournament: FinishedTournament;
    place: number;
    points: number;
    eloChange: number | null;
  } | null;
  ranking: { position: number; movement: Movement } | null;
  headline: {
    t180: number;
    t180Season: number;
    highestCheckout: { value: number; tournament: FinishedTournament } | null;
    bestLeg: number | null;
    bestAverage: { value: number; tournament: FinishedTournament } | null;
  };
  form: {
    last5: ("W" | "L")[];
    recentAverage: number | null;
    seasonAverage: number | null;
  };
  rival: Opponent | null;
  bestAgainst: Opponent | null;
  season: number | null;
};

const FORM_MATCHES = 5;
const FORM_TOURNAMENTS = 3;

function newestFirst(a: FinishedTournament, b: FinishedTournament): number {
  return (
    b.date.localeCompare(a.date) ||
    (b.finishedAt ?? "").localeCompare(a.finishedAt ?? "")
  );
}

/** `today` = "YYYY-MM-DD" in Riga time; it only picks the season. */
export function hubOverview(data: ProfileData, today: string): HubOverview {
  const id = data.playerId;
  const profile = playerProfile(data, { kind: "all" });
  const byId = new Map(data.tournaments.map((t) => [t.id, t]));
  const season = seasonYear(data.tournaments, today);
  const inSeason = (t: FinishedTournament) =>
    season !== null && Number(t.date.slice(0, 4)) === season;

  const last = profile.history[0];
  const lastResult = last
    ? {
        tournament: last.tournament,
        place: last.place,
        points: last.points,
        eloChange: profile.eloChange,
      }
    : null;

  const row = rankingView(data, { kind: "all" }).rows.find(
    (r) => r.playerId === id,
  );
  const ranking = row
    ? { position: row.position, movement: row.movement }
    : null;

  // Own stats per tournament, newest first.
  const mine = data.stats
    .filter((s) => s.playerId === id && byId.has(s.tournamentId))
    .map((s) => ({ tournament: byId.get(s.tournamentId)!, totals: s.totals }))
    .sort((a, b) => newestFirst(a.tournament, b.tournament));

  let highestCheckout: HubOverview["headline"]["highestCheckout"] = null;
  let bestAverage: HubOverview["headline"]["bestAverage"] = null;
  for (const { tournament, totals } of mine) {
    if (
      totals.highestCheckout > 0 &&
      totals.highestCheckout > (highestCheckout?.value ?? 0)
    ) {
      highestCheckout = { value: totals.highestCheckout, tournament };
    }
    const avg =
      totals.darts >= MIN_AVERAGE_DARTS
        ? threeDartAverage(totals.points, totals.darts)
        : null;
    if (avg !== null && avg > (bestAverage?.value ?? -1))
      bestAverage = { value: avg, tournament };
  }

  const all = combineTotals(mine.map((m) => m.totals));
  const seasonTotals = combineTotals(
    mine.filter((m) => inSeason(m.tournament)).map((m) => m.totals),
  );
  const recentTotals = combineTotals(
    mine
      .filter((m) => m.totals.darts > 0)
      .slice(0, FORM_TOURNAMENTS)
      .map((m) => m.totals),
  );

  const played = data.matches
    .filter((m) => byId.has(m.tournamentId) && (m.p1 === id || m.p2 === id))
    .sort(
      (a, b) =>
        newestFirst(byId.get(a.tournamentId)!, byId.get(b.tournamentId)!) ||
        (b.finishedAt ?? "").localeCompare(a.finishedAt ?? ""),
    );
  const last5 = played
    .slice(0, FORM_MATCHES)
    .map((m): "W" | "L" => (m.winnerId === id ? "W" : "L"));

  const { rival, bestAgainst } = opponents(id, played);

  return {
    lastResult,
    ranking,
    headline: {
      t180: all.t180,
      t180Season: seasonTotals.t180,
      highestCheckout,
      bestLeg: all.bestLegDarts,
      bestAverage,
    },
    form: {
      last5,
      recentAverage: threeDartAverage(recentTotals.points, recentTotals.darts),
      seasonAverage: threeDartAverage(seasonTotals.points, seasonTotals.darts),
    },
    rival,
    bestAgainst,
    season,
  };
}

/** `played` must be newest first: ties go to the opponent met most recently. */
function opponents(
  id: string,
  played: readonly ProfileMatch[],
): { rival: Opponent | null; bestAgainst: Opponent | null } {
  const lastMet = new Map<string, number>();
  played.forEach((m, i) => {
    const opp = m.p1 === id ? m.p2 : m.p1;
    if (!lastMet.has(opp)) lastMet.set(opp, i);
  });
  const list: Opponent[] = [...headToHead(id, played)].map(
    ([opponentId, wl]: [string, WinLoss]) => ({
      opponentId,
      ...wl,
    }),
  );
  const recency = (o: Opponent) =>
    lastMet.get(o.opponentId) ?? Number.MAX_SAFE_INTEGER;
  const rival =
    [...list].sort(
      (a, b) => b.won + b.lost - (a.won + a.lost) || recency(a) - recency(b),
    )[0] ?? null;
  const best =
    [...list]
      .filter((o) => o.won > 0)
      .sort(
        (a, b) => b.won - a.won || a.lost - b.lost || recency(a) - recency(b),
      )[0] ?? null;
  return {
    rival,
    bestAgainst:
      best && rival && best.opponentId === rival.opponentId ? null : best,
  };
}
