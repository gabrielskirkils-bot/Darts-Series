import { describe, expect, it } from "vitest";
import { matchPlayers, tomorrowRange, upNextAfterFirstLeg } from "./notify";
import type { QueueMatch } from "./queue";

const m = (id: string, p1: string | null, p2: string | null, over: Partial<QueueMatch> = {}): QueueMatch => ({
  id,
  p1,
  p2,
  status: "pending",
  isBye: false,
  board: null,
  sortOrder: Number(id.replace(/\D/g, "")) || 0,
  ...over,
});

describe("upNextAfterFirstLeg", () => {
  it("gives the board's next match", () => {
    const matches = [m("m1", "a", "b", { status: "live", board: 1 }), m("m2", "c", "d"), m("m3", "e", "f")];
    expect(upNextAfterFirstLeg(matches, 1, "m1")).toEqual({ board: 1, match: matches[1] });
  });

  it("frees the current players, so their next match can follow", () => {
    const matches = [m("m1", "a", "b", { status: "live", board: 1 }), m("m2", "a", "c"), m("m3", "d", "e")];
    expect(upNextAfterFirstLeg(matches, 1, "m1")?.match.id).toBe("m2");
  });

  it("skips matches whose players are busy on another board", () => {
    const matches = [
      m("m1", "a", "b", { status: "live", board: 1 }),
      m("m2", "c", "d", { status: "live", board: 2 }),
      m("m3", "c", "e"),
      m("m4", "f", "g"),
    ];
    expect(upNextAfterFirstLeg(matches, 2, "m1")).toEqual({ board: 1, match: matches[3] });
  });

  it("leaves a free lower board its own next match", () => {
    // Board 1 is free and will take m3; board 2 (m2 finishing) gets m4.
    const matches = [m("m2", "a", "b", { status: "live", board: 2 }), m("m3", "c", "d"), m("m4", "e", "f")];
    expect(upNextAfterFirstLeg(matches, 2, "m2")).toEqual({ board: 2, match: matches[2] });
  });

  it("returns null when nothing can follow or the match isn't live", () => {
    const live = m("m1", "a", "b", { status: "live", board: 1 });
    expect(upNextAfterFirstLeg([live, m("m2", null, null)], 1, "m1")).toBeNull();
    expect(upNextAfterFirstLeg([live, m("m2", "c", "d", { isBye: true })], 1, "m1")).toBeNull();
    expect(upNextAfterFirstLeg([m("m1", "a", "b"), m("m2", "c", "d")], 1, "m1")).toBeNull();
    expect(upNextAfterFirstLeg([live], 1, "missing")).toBeNull();
  });
});

describe("tomorrowRange", () => {
  it("is tomorrow in Riga, in UTC", () => {
    // 18:00 Riga on 14 Jan → 15 Jan 00:00 to 16 Jan 00:00 Riga.
    expect(tomorrowRange(new Date("2027-01-14T16:00:00Z"), "Europe/Riga")).toEqual({
      from: "2027-01-14T22:00:00.000Z",
      to: "2027-01-15T22:00:00.000Z",
    });
  });

  it("uses Riga's date late in the UTC evening", () => {
    // 23:30 UTC on 14 Jan is already 15 Jan in Riga.
    expect(tomorrowRange(new Date("2027-01-14T23:30:00Z"), "Europe/Riga").from).toBe("2027-01-15T22:00:00.000Z");
  });

  it("handles the clock change", () => {
    // Tomorrow = 28 Mar 2027 (23 hours long in Riga).
    const r = tomorrowRange(new Date("2027-03-27T12:00:00Z"), "Europe/Riga");
    expect(r).toEqual({ from: "2027-03-27T22:00:00.000Z", to: "2027-03-28T21:00:00.000Z" });
  });
});

describe("matchPlayers", () => {
  it("skips empty slots", () => {
    expect(matchPlayers({ p1: "a", p2: null })).toEqual(["a"]);
    expect(matchPlayers({ p1: "a", p2: "b" })).toEqual(["a", "b"]);
  });
});
