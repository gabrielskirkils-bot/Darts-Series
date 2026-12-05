// TV highlights (SPEC 4.13): today's top 3 per stat and the season's highlights.
// Pure: the data layer passes in per-player totals and the ranking data.

import { rankingView, tournamentEloChange, type RankingData } from "./ranking";
import { threeDartAverage, type StatTotals } from "./stats";

// ---------------------------------------------------------------
// Today's top 3
// ---------------------------------------------------------------

/** One place on a podium. Tied values share the position ("1, 1, 3"). */
export type PodiumEntry = { playerId: string; value: number; position: number };

export type DayCategory = "average" | "highestCheckout" | "bestLeg" | "t180" | "t26" | "t41";

export const DAY_CATEGORIES: readonly DayCategory[] = ["average", "highestCheckout", "bestLeg", "t180", "t26", "t41"];

const dayValue: Record<DayCategory, (t: StatTotals) => number | null> = {
  average: (t) => threeDartAverage(t.points, t.darts),
  highestCheckout: (t) => t.highestCheckout,
  bestLeg: (t) => t.bestLegDarts,
  t180: (t) => t.t180,
  t26: (t) => t.t26,
  t41: (t) => t.t41,
};

/** Lower is better only for the best leg (fewest darts). */
const lowerIsBetter = (c: DayCategory) => c === "bestLeg";

/**
 * Best `size` entries by value (zero and missing values left out), ties sharing a position.
 * Equal values are ordered by player id so the list is stable between refreshes.
 */
export function podium(
  values: readonly { playerId: string; value: number | null }[],
  { lowest = false, size = 3 }: { lowest?: boolean; size?: number } = {},
): PodiumEntry[] {
  const sorted = values
    .filter((v): v is { playerId: string; value: number } => v.value !== null && v.value > 0)
    .sort((a, b) => (lowest ? a.value - b.value : b.value - a.value) || a.playerId.localeCompare(b.playerId))
    .slice(0, size);
  return sorted.map((v) => ({ ...v, position: sorted.findIndex((w) => w.value === v.value) + 1 }));
}

/** Today's top 3 for each TV category from the tournament's per-player totals. */
export function dayTopThree(stats: Readonly<Record<string, StatTotals>>): Record<DayCategory, PodiumEntry[]> {
  const entries = Object.entries(stats).filter(([, t]) => t.darts > 0);
  return Object.fromEntries(
    DAY_CATEGORIES.map((c) => [
      c,
      podium(
        entries.map(([playerId, t]) => ({ playerId, value: dayValue[c](t) })),
        { lowest: lowerIsBetter(c) },
      ),
    ]),
  ) as Record<DayCategory, PodiumEntry[]>;
}

// ---------------------------------------------------------------
// Beers (Phase 3): fun only, never part of points, Elo or stats
// ---------------------------------------------------------------

/** Beers per player in one tournament (only opted-in players have rows). */
export type BeerCount = { tournamentId: string; playerId: string; beers: number };

/** Beers per player in `tournamentId`. */
export function beersByPlayer(beers: readonly BeerCount[], tournamentId: string): Record<string, number> {
  const result: Record<string, number> = {};
  for (const b of beers) {
    if (b.tournamentId === tournamentId) result[b.playerId] = (result[b.playerId] ?? 0) + b.beers;
  }
  return result;
}

/** Today's top 3 drinkers. */
export function beerPodium(counts: Readonly<Record<string, number>>): PodiumEntry[] {
  return podium(Object.entries(counts).map(([playerId, value]) => ({ playerId, value })));
}

// ---------------------------------------------------------------
// Season highlights (season = calendar year)
// ---------------------------------------------------------------

/**
 * The season the TV shows: the newest year with a finished tournament, up to the year of
 * `date` (the current tournament). So the first event of a new year still shows last season.
 */
export function seasonYear(tournaments: RankingData["tournaments"], date: string): number | null {
  const current = Number(date.slice(0, 4));
  const years = tournaments.map((t) => Number(t.date.slice(0, 4))).filter((y) => y <= current);
  return years.length ? Math.max(...years) : null;
}

/** Every player tied for the best value; empty when nobody has a value above zero. */
export type Highlight = { playerIds: string[]; value: number };

export type SeasonHighlights = {
  year: number;
  tournaments: number;
  /** Points leader and the gap to the next player (null if alone). */
  leader: (Highlight & { gap: number | null }) | null;
  eloClimber: Highlight | null;
  highestCheckout: Highlight | null;
  /** Best 3-dart average in one tournament (at least `MIN_AVERAGE_DARTS` darts). */
  bestDayAverage: Highlight | null;
  t180: Highlight | null;
  bestLeg: Highlight | null;
  podiums: Highlight | null;
  t26: Highlight | null;
  t41: Highlight | null;
  /** Most beers over the season (opted-in players only). */
  beerChampion: Highlight | null;
};

/** A day average only counts with this many darts (about two full legs). */
export const MIN_AVERAGE_DARTS = 30;

function best(values: ReadonlyMap<string, number>, lowest = false): Highlight | null {
  let top: number | null = null;
  for (const v of values.values()) {
    if (v <= 0) continue;
    if (top === null || (lowest ? v < top : v > top)) top = v;
  }
  if (top === null) return null;
  const playerIds = [...values].filter(([, v]) => v === top).map(([id]) => id).sort();
  return { playerIds, value: top };
}

function add(map: Map<string, number>, id: string, value: number) {
  map.set(id, (map.get(id) ?? 0) + value);
}

function keepBest(map: Map<string, number>, id: string, value: number, lowest = false) {
  const old = map.get(id);
  if (old === undefined || (lowest ? value < old : value > old)) map.set(id, value);
}

/** Highlights of finished tournaments in `year`, or null if there are none. */
export function seasonHighlights(
  data: RankingData,
  year: number,
  beers: readonly BeerCount[] = [],
): SeasonHighlights | null {
  const tournaments = data.tournaments.filter((t) => Number(t.date.slice(0, 4)) === year);
  if (tournaments.length === 0) return null;
  const ids = new Set(tournaments.map((t) => t.id));

  const rows = rankingView(data, { kind: "year", year }).rows;
  const first = rows[0];
  const second = rows.find((r) => r.points < (first?.points ?? 0));
  const leaders = rows.filter((r) => first && r.points === first.points);
  const leader =
    first && first.points > 0
      ? {
          playerIds: leaders.map((r) => r.playerId).sort(),
          value: first.points,
          gap: leaders.length > 1 ? 0 : second ? first.points - second.points : null,
        }
      : null;

  const elo = new Map<string, number>();
  const players = new Set(data.eloHistory.filter((h) => ids.has(h.tournamentId)).map((h) => h.playerId));
  for (const playerId of players) {
    for (const t of tournaments) add(elo, playerId, tournamentEloChange(data.eloHistory, playerId, t.id) ?? 0);
  }
  for (const [id, v] of elo) elo.set(id, Math.round(v));

  const checkout = new Map<string, number>();
  const dayAverage = new Map<string, number>();
  const t180 = new Map<string, number>();
  const bestLeg = new Map<string, number>();
  const t26 = new Map<string, number>();
  const t41 = new Map<string, number>();
  for (const s of data.stats) {
    if (!ids.has(s.tournamentId)) continue;
    const t = s.totals;
    keepBest(checkout, s.playerId, t.highestCheckout);
    if (t.darts >= MIN_AVERAGE_DARTS) {
      keepBest(dayAverage, s.playerId, Math.round((threeDartAverage(t.points, t.darts) ?? 0) * 100) / 100);
    }
    add(t180, s.playerId, t.t180);
    if (t.bestLegDarts !== null) keepBest(bestLeg, s.playerId, t.bestLegDarts, true);
    add(t26, s.playerId, t.t26);
    add(t41, s.playerId, t.t41);
  }

  const beerTotals = new Map<string, number>();
  for (const b of beers) if (ids.has(b.tournamentId)) add(beerTotals, b.playerId, b.beers);

  const podiums = new Map<string, number>();
  for (const r of data.results) if (ids.has(r.tournamentId) && r.place <= 3) add(podiums, r.playerId, 1);

  return {
    year,
    tournaments: tournaments.length,
    leader,
    eloClimber: best(elo),
    highestCheckout: best(checkout),
    bestDayAverage: best(dayAverage),
    t180: best(t180),
    bestLeg: best(bestLeg, true),
    podiums: best(podiums),
    t26: best(t26),
    t41: best(t41),
    beerChampion: best(beerTotals),
  };
}
