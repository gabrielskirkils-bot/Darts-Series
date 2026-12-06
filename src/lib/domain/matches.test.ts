import { describe, expect, it } from "vitest";
import { myMatches } from "./matches";
import type { ProfileMatch } from "./ranking";

const T1 = {
  id: "t1",
  name: "Event #1",
  date: "2026-03-01",
  finishedAt: "2026-03-01T20:00:00Z",
  matches: 2,
};
const T2 = {
  id: "t2",
  name: "Event #2",
  date: "2026-06-01",
  finishedAt: "2026-06-01T20:00:00Z",
  matches: 2,
};

const m = (
  id: string,
  tournamentId: string,
  p1: string,
  p2: string,
  winnerId: string,
  finishedAt: string,
  isManual = false,
): ProfileMatch => ({
  id,
  tournamentId,
  p1,
  p2,
  legsP1: winnerId === p1 ? 2 : 1,
  legsP2: winnerId === p2 ? 2 : 1,
  winnerId,
  isManual,
  finishedAt,
  stage: "group",
  groupIndex: 0,
  round: 1,
});

const matches = [
  m("m1", "t1", "a", "b", "a", "2026-03-01T18:00:00Z"),
  m("m2", "t1", "c", "a", "c", "2026-03-01T19:00:00Z"),
  m("m3", "t2", "a", "b", "b", "2026-06-01T18:00:00Z", true),
  m("m4", "t2", "a", "c", "a", "2026-06-01T19:00:00Z"),
];
const stats = [
  { matchId: "m1", playerId: "a", points: 501, darts: 30 },
  { matchId: "m1", playerId: "b", points: 400, darts: 30 },
  { matchId: "m2", playerId: "a", points: 450, darts: 27 },
  { matchId: "m4", playerId: "a", points: 600, darts: 30 },
];

describe("myMatches", () => {
  it("groups by tournament, newest tournament and newest match first", () => {
    const groups = myMatches("a", matches, stats, [T1, T2]);
    expect(groups.map((g) => g.tournament.id)).toEqual(["t2", "t1"]);
    expect(groups[0]!.matches.map((x) => x.id)).toEqual(["m4", "m3"]);
    expect(groups[1]!.matches.map((x) => x.id)).toEqual(["m2", "m1"]);
  });

  it("opponent and result from the player's side, with the player's own average", () => {
    const [, t1] = myMatches("a", matches, stats, [T1, T2]);
    expect(t1!.matches[0]).toMatchObject({
      id: "m2",
      opponentId: "c",
      won: false,
      average: 50,
    });
    expect(t1!.matches[1]).toMatchObject({
      id: "m1",
      opponentId: "b",
      won: true,
    });
    expect(t1!.matches[1]!.average).toBeCloseTo(50.1, 5);
  });

  it("a manual result has no average", () => {
    const [t2] = myMatches("a", matches, stats, [T1, T2]);
    expect(t2!.matches[1]).toMatchObject({
      id: "m3",
      average: null,
      won: false,
    });
  });

  it("skips matches of unknown (unfinished) tournaments and other players' matches", () => {
    const groups = myMatches(
      "a",
      [
        ...matches,
        m("x", "t9", "a", "b", "a", "2026-07-01T00:00:00Z"),
        m("y", "t1", "b", "c", "b", "2026-03-01T20:00:00Z"),
      ],
      stats,
      [T1, T2],
    );
    expect(groups.flatMap((g) => g.matches.map((x) => x.id))).toEqual([
      "m4",
      "m3",
      "m2",
      "m1",
    ]);
  });
});
