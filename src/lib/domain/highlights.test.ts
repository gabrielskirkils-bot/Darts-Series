import { describe, expect, it } from "vitest";
import {
  beerPodium,
  beersByPlayer,
  dayTopThree,
  MIN_AVERAGE_DARTS,
  podium,
  seasonHighlights,
  seasonYear,
} from "./highlights";
import type { RankingData } from "./ranking";
import { EMPTY_TOTALS, type StatTotals } from "./stats";

const tot = (extra: Partial<StatTotals>): StatTotals => ({ ...EMPTY_TOTALS, points: 300, darts: 30, ...extra });

describe("podium", () => {
  it("takes the best three, highest first", () => {
    const p = podium([
      { playerId: "a", value: 2 },
      { playerId: "b", value: 5 },
      { playerId: "c", value: 3 },
      { playerId: "d", value: 1 },
    ]);
    expect(p.map((e) => [e.playerId, e.position])).toEqual([
      ["b", 1],
      ["c", 2],
      ["a", 3],
    ]);
  });

  it("ties share a position and are ordered by id", () => {
    const p = podium([
      { playerId: "z", value: 4 },
      { playerId: "y", value: 4 },
      { playerId: "x", value: 2 },
    ]);
    expect(p.map((e) => [e.playerId, e.position])).toEqual([
      ["y", 1],
      ["z", 1],
      ["x", 3],
    ]);
  });

  it("leaves out zero and missing values; lowest-first when asked", () => {
    expect(podium([{ playerId: "a", value: 0 }, { playerId: "b", value: null }])).toEqual([]);
    const p = podium(
      [
        { playerId: "a", value: 21 },
        { playerId: "b", value: 15 },
        { playerId: "c", value: null },
      ],
      { lowest: true },
    );
    expect(p.map((e) => e.playerId)).toEqual(["b", "a"]);
  });
});

describe("dayTopThree", () => {
  it("ranks each category; best leg is fewest darts; players without darts are skipped", () => {
    const top = dayTopThree({
      a: tot({ points: 450, darts: 30, t26: 3, bestLegDarts: 24, highestCheckout: 60 }),
      b: tot({ points: 300, darts: 30, t26: 5, t41: 1, bestLegDarts: 18 }),
      c: { ...EMPTY_TOTALS },
    });
    expect(top.average.map((e) => e.playerId)).toEqual(["a", "b"]);
    expect(top.average[0]!.value).toBeCloseTo(45);
    expect(top.bestLeg.map((e) => [e.playerId, e.value])).toEqual([
      ["b", 18],
      ["a", 24],
    ]);
    expect(top.t26.map((e) => e.playerId)).toEqual(["b", "a"]);
    expect(top.t41.map((e) => e.playerId)).toEqual(["b"]);
    expect(top.highestCheckout.map((e) => e.playerId)).toEqual(["a"]);
    expect(top.t180).toEqual([]);
  });
});

const T1 = { id: "t1", name: "#1", date: "2026-10-03", finishedAt: "2026-10-03T20:00:00Z", matches: 3 };
const T2 = { id: "t2", name: "#2", date: "2026-11-20", finishedAt: "2026-11-20T20:00:00Z", matches: 3 };
const T0 = { id: "t0", name: "#0", date: "2025-06-01", finishedAt: "2025-06-01T20:00:00Z", matches: 1 };

const data: RankingData = {
  tournaments: [T0, T1, T2],
  results: [
    { tournamentId: "t0", playerId: "c", place: 1, points: 100 },
    { tournamentId: "t1", playerId: "a", place: 1, points: 100 },
    { tournamentId: "t1", playerId: "b", place: 2, points: 75 },
    { tournamentId: "t1", playerId: "c", place: 3, points: 60 },
    { tournamentId: "t2", playerId: "b", place: 1, points: 100 },
    { tournamentId: "t2", playerId: "a", place: 3, points: 60 },
    { tournamentId: "t2", playerId: "c", place: 4, points: 50 },
  ],
  stats: [
    { tournamentId: "t0", playerId: "c", totals: tot({ highestCheckout: 170, t26: 50 }) },
    { tournamentId: "t1", playerId: "a", totals: tot({ points: 600, darts: 30, highestCheckout: 100, t180: 1, bestLegDarts: 21 }) },
    { tournamentId: "t1", playerId: "b", totals: tot({ t26: 4, t41: 2, bestLegDarts: 18 }) },
    { tournamentId: "t2", playerId: "b", totals: tot({ t26: 3, t180: 1, highestCheckout: 120 }) },
    // A huge average over too few darts doesn't count.
    { tournamentId: "t2", playerId: "c", totals: tot({ points: 300, darts: MIN_AVERAGE_DARTS - 3, t41: 2 }) },
  ],
  eloHistory: [
    { tournamentId: "t1", playerId: "a", ratingBefore: 1500, ratingAfter: 1530, playedAt: "x" },
    { tournamentId: "t1", playerId: "b", ratingBefore: 1500, ratingAfter: 1490, playedAt: "x" },
    { tournamentId: "t2", playerId: "b", ratingBefore: 1490, ratingAfter: 1540, playedAt: "y" },
    { tournamentId: "t2", playerId: "a", ratingBefore: 1530, ratingAfter: 1520, playedAt: "y" },
  ],
  currentElo: new Map(),
};

describe("seasonYear", () => {
  it("is the newest year with a finished tournament, not after the current one", () => {
    expect(seasonYear(data.tournaments, "2026-12-01")).toBe(2026);
    // First event of 2027: still shows 2026.
    expect(seasonYear(data.tournaments, "2027-01-15")).toBe(2026);
    expect(seasonYear(data.tournaments, "2025-12-01")).toBe(2025);
    expect(seasonYear(data.tournaments, "2024-01-01")).toBeNull();
  });
});

describe("seasonHighlights", () => {
  it("counts only that year's tournaments", () => {
    const h = seasonHighlights(data, 2026)!;
    expect(h.tournaments).toBe(2);
    // b: 175, a: 160, c: 110
    expect(h.leader).toEqual({ playerIds: ["b"], value: 175, gap: 15 });
    // a: +30 −10 = +20, b: −10 +50 = +40
    expect(h.eloClimber).toEqual({ playerIds: ["b"], value: 40 });
    expect(h.highestCheckout).toEqual({ playerIds: ["b"], value: 120 });
    expect(h.bestDayAverage).toEqual({ playerIds: ["a"], value: 60 });
    expect(h.t180).toEqual({ playerIds: ["a", "b"], value: 1 });
    expect(h.bestLeg).toEqual({ playerIds: ["b"], value: 18 });
    expect(h.podiums).toEqual({ playerIds: ["a", "b"], value: 2 });
    expect(h.t26).toEqual({ playerIds: ["b"], value: 7 });
    expect(h.t41).toEqual({ playerIds: ["b", "c"], value: 2 });
    expect(h.beerChampion).toBeNull();
  });

  it("beer champion sums the season's beers only", () => {
    const h = seasonHighlights(data, 2026, [
      { tournamentId: "t0", playerId: "c", beers: 20 },
      { tournamentId: "t1", playerId: "a", beers: 4 },
      { tournamentId: "t2", playerId: "a", beers: 3 },
      { tournamentId: "t2", playerId: "b", beers: 6 },
    ])!;
    expect(h.beerChampion).toEqual({ playerIds: ["a"], value: 7 });
  });

  it("a shared lead has a gap of 0; nothing to show without tournaments", () => {
    const tied: RankingData = {
      ...data,
      results: [
        { tournamentId: "t1", playerId: "a", place: 1, points: 100 },
        { tournamentId: "t2", playerId: "b", place: 1, points: 100 },
      ],
    };
    expect(seasonHighlights(tied, 2026)!.leader).toEqual({ playerIds: ["a", "b"], value: 100, gap: 0 });
    expect(seasonHighlights(data, 2030)).toBeNull();
  });
});

describe("beers", () => {
  const beers = [
    { tournamentId: "t1", playerId: "a", beers: 3 },
    { tournamentId: "t1", playerId: "b", beers: 5 },
    { tournamentId: "t1", playerId: "c", beers: 3 },
    { tournamentId: "t1", playerId: "d", beers: 1 },
    { tournamentId: "t2", playerId: "a", beers: 9 },
  ];

  it("counts one tournament's beers per player", () => {
    expect(beersByPlayer(beers, "t1")).toEqual({ a: 3, b: 5, c: 3, d: 1 });
    expect(beersByPlayer(beers, "none")).toEqual({});
  });

  it("top 3 drinkers, ties sharing a place", () => {
    expect(beerPodium(beersByPlayer(beers, "t1")).map((e) => [e.playerId, e.value, e.position])).toEqual([
      ["b", 5, 1],
      ["a", 3, 2],
      ["c", 3, 2],
    ]);
  });
});
