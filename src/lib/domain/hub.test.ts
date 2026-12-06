import { describe, expect, it } from "vitest";
import { hubOverview } from "./hub";
import type { EloRow, ProfileData, ProfileMatch } from "./ranking";
import { EMPTY_TOTALS, type StatTotals } from "./stats";

const tot = (
  points: number,
  darts: number,
  extra: Partial<StatTotals> = {},
): StatTotals => ({
  ...EMPTY_TOTALS,
  points,
  darts,
  ...extra,
});

const T1 = {
  id: "t1",
  name: "Event #1",
  date: "2025-12-01",
  finishedAt: "2025-12-01T20:00:00Z",
  matches: 3,
};
const T2 = {
  id: "t2",
  name: "Event #2",
  date: "2026-03-01",
  finishedAt: "2026-03-01T20:00:00Z",
  matches: 3,
};
const T3 = {
  id: "t3",
  name: "Event #3",
  date: "2026-06-01",
  finishedAt: "2026-06-01T20:00:00Z",
  matches: 3,
};

let seq = 0;
function match(
  tournamentId: string,
  opponent: string,
  won: boolean,
  extra: Partial<ProfileMatch> = {},
): ProfileMatch {
  seq += 1;
  const day =
    { t1: "2025-12-01", t2: "2026-03-01", t3: "2026-06-01" }[tournamentId] ??
    "2026-01-01";
  return {
    id: `m${seq}`,
    tournamentId,
    p1: "a",
    p2: opponent,
    legsP1: won ? 2 : 0,
    legsP2: won ? 0 : 2,
    winnerId: won ? "a" : opponent,
    isManual: false,
    finishedAt: `${day}T${String(10 + seq).padStart(2, "0")}:00:00Z`,
    stage: "group",
    groupIndex: 0,
    round: 1,
    ...extra,
  };
}

const elo: EloRow[] = [
  {
    tournamentId: "t1",
    playerId: "a",
    ratingBefore: 1500,
    ratingAfter: 1510,
    playedAt: "2025-12-01T18:00:00Z",
  },
  {
    tournamentId: "t2",
    playerId: "a",
    ratingBefore: 1510,
    ratingAfter: 1530,
    playedAt: "2026-03-01T18:00:00Z",
  },
  {
    tournamentId: "t3",
    playerId: "a",
    ratingBefore: 1530,
    ratingAfter: 1522,
    playedAt: "2026-06-01T18:00:00Z",
  },
];

function fixture(): ProfileData {
  seq = 0;
  return {
    playerId: "a",
    tournaments: [T1, T2, T3],
    results: [
      { tournamentId: "t1", playerId: "b", place: 1, points: 100 },
      { tournamentId: "t1", playerId: "c", place: 2, points: 75 },
      { tournamentId: "t1", playerId: "a", place: 3, points: 60 },
      { tournamentId: "t2", playerId: "a", place: 1, points: 100 },
      { tournamentId: "t2", playerId: "b", place: 2, points: 75 },
      { tournamentId: "t2", playerId: "c", place: 3, points: 60 },
      { tournamentId: "t3", playerId: "a", place: 1, points: 100 },
      { tournamentId: "t3", playerId: "c", place: 2, points: 75 },
      { tournamentId: "t3", playerId: "b", place: 3, points: 60 },
    ],
    stats: [
      {
        tournamentId: "t1",
        playerId: "a",
        totals: tot(450, 30, {
          t180: 1,
          highestCheckout: 80,
          bestLegDarts: 21,
        }),
      },
      {
        tournamentId: "t2",
        playerId: "a",
        totals: tot(600, 30, {
          t180: 2,
          highestCheckout: 121,
          bestLegDarts: 15,
        }),
      },
      {
        tournamentId: "t3",
        playerId: "a",
        totals: tot(540, 30, {
          t180: 1,
          highestCheckout: 100,
          bestLegDarts: 18,
        }),
      },
    ],
    eloHistory: elo,
    currentElo: new Map([["a", 1522]]),
    matches: [
      match("t1", "b", false),
      match("t1", "c", true),
      match("t2", "b", true),
      match("t2", "c", true),
      match("t3", "c", false),
      match("t3", "b", true),
    ],
  };
}

describe("hubOverview", () => {
  it("empty player: nothing to show, no crash", () => {
    const data: ProfileData = { ...fixture(), playerId: "zz", matches: [] };
    const o = hubOverview(data, "2026-07-01");
    expect(o.lastResult).toBeNull();
    expect(o.ranking).toBeNull();
    expect(o.form.last5).toEqual([]);
    expect(o.form.recentAverage).toBeNull();
    expect(o.rival).toBeNull();
    expect(o.bestAgainst).toBeNull();
    expect(o.headline).toEqual({
      t180: 0,
      t180Season: 0,
      highestCheckout: null,
      bestLeg: null,
      bestAverage: null,
    });
  });

  it("last result is the newest tournament with its place, points and Elo change", () => {
    const o = hubOverview(fixture(), "2026-07-01");
    expect(o.lastResult).toEqual({
      tournament: T3,
      place: 1,
      points: 100,
      eloChange: -8,
    });
  });

  it("headline numbers: all-time 180s, season 180s, highest checkout and best leg with the tournament", () => {
    const o = hubOverview(fixture(), "2026-07-01");
    expect(o.headline.t180).toBe(4);
    expect(o.headline.t180Season).toBe(3);
    expect(o.headline.highestCheckout).toEqual({ value: 121, tournament: T2 });
    expect(o.headline.bestLeg).toBe(15);
    expect(o.headline.bestAverage).toEqual({ value: 60, tournament: T2 });
  });

  it("bestAverage skips a tournament under 30 darts", () => {
    const data = fixture();
    data.stats = [
      ...data.stats,
      { tournamentId: "t1", playerId: "a", totals: tot(300, 3) },
    ].filter((s, i) => !(s.tournamentId === "t1" && i === 0));
    const o = hubOverview(data, "2026-07-01");
    expect(o.headline.bestAverage).toEqual({ value: 60, tournament: T2 });
  });

  it("last5: newest first, at most five", () => {
    const o = hubOverview(fixture(), "2026-07-01");
    expect(o.form.last5).toEqual(["W", "L", "W", "W", "W"]);
  });

  it("form averages: last 3 tournaments vs the season", () => {
    const o = hubOverview(fixture(), "2026-07-01");
    expect(o.form.recentAverage).toBe(53);
    expect(o.form.seasonAverage).toBe(57);
  });

  it("season uses the newest year with a finished tournament (January shows last year)", () => {
    const o = hubOverview(fixture(), "2027-01-15");
    expect(o.season).toBe(2026);
    expect(o.headline.t180Season).toBe(3);
  });

  it("ranking position and movement come from the all-time ranking", () => {
    const o = hubOverview(fixture(), "2026-07-01");
    // before Event #3: b 175, a 160 → a climbed from 2nd to 1st
    expect(o.ranking).toEqual({ position: 1, movement: { kind: "up", by: 1 } });
  });

  it("rival is the most played opponent; a tie goes to the most recent meeting", () => {
    const o = hubOverview(fixture(), "2026-07-01");
    // b and c: 3 matches each; the newest match was against b
    expect(o.rival).toEqual({ opponentId: "b", won: 2, lost: 1 });
  });

  it("bestAgainst is null when it is the same opponent as the rival", () => {
    const data = fixture();
    data.matches = [
      match("t1", "b", true),
      match("t2", "b", true),
      match("t3", "c", false),
    ];
    const o = hubOverview(data, "2026-07-01");
    expect(o.rival).toEqual({ opponentId: "b", won: 2, lost: 0 });
    expect(o.bestAgainst).toBeNull();
  });

  it("bestAgainst: most wins, then fewest losses", () => {
    const data = fixture();
    data.matches = [
      match("t1", "b", false),
      match("t1", "b", false),
      match("t2", "b", true),
      match("t2", "c", true),
      match("t3", "c", true),
    ];
    const o = hubOverview(data, "2026-07-01");
    expect(o.rival?.opponentId).toBe("b");
    expect(o.bestAgainst).toEqual({ opponentId: "c", won: 2, lost: 0 });
  });

  it("a manual result counts for form", () => {
    const data = fixture();
    data.matches = [
      ...data.matches,
      match("t3", "c", true, {
        isManual: true,
        finishedAt: "2026-06-01T23:00:00Z",
      }),
    ];
    const o = hubOverview(data, "2026-07-01");
    expect(o.form.last5[0]).toBe("W");
  });

  it("an archived opponent (no longer in results) can still be the rival", () => {
    const data = fixture();
    data.matches = [
      match("t1", "gone", false),
      match("t2", "gone", true),
      match("t3", "b", true),
    ];
    const o = hubOverview(data, "2026-07-01");
    expect(o.rival?.opponentId).toBe("gone");
  });
});
