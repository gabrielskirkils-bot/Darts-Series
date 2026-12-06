import { describe, expect, it } from "vitest";
import {
  claimablePlayers,
  initials,
  normalizeName,
  parseJoinRequest,
  parsePhone,
  photoPath,
  similarPlayers,
  squareCrop,
} from "./account";

describe("initials", () => {
  it("first and last word, or the first two letters of one word", () => {
    expect(initials("Helmuts Saulītis")).toBe("HS");
    expect(initials("Dāvis Sandis Strods")).toBe("DS");
    expect(initials("emīls")).toBe("EM");
    expect(initials("  ")).toBe("?");
  });
});

describe("squareCrop", () => {
  it("takes the centered square", () => {
    expect(squareCrop(400, 300)).toEqual({ sx: 50, sy: 0, size: 300 });
    expect(squareCrop(300, 401)).toEqual({ sx: 0, sy: 50, size: 300 });
    expect(squareCrop(256, 256)).toEqual({ sx: 0, sy: 0, size: 256 });
  });
});

describe("photoPath", () => {
  it("lives in the player's folder", () => {
    expect(photoPath("abc", 1700000000000)).toBe("abc/1700000000000.webp");
  });
});

describe("claimablePlayers", () => {
  it("active players without an account, sorted by name", () => {
    const list = claimablePlayers([
      { name: "Zane", active: true, hasAccount: false },
      { name: "Ādams", active: true, hasAccount: false },
      { name: "Linked", active: true, hasAccount: true },
      { name: "Archived", active: false, hasAccount: false },
    ]);
    expect(list.map((p) => p.name)).toEqual(["Ādams", "Zane"]);
  });
});

describe("normalizeName", () => {
  it("drops diacritics, case and extra spaces", () => {
    expect(normalizeName("  Anna   Ozola ")).toBe("anna ozola");
    expect(normalizeName("Emīls Blūms")).toBe("emils blums");
  });
});

describe("similarPlayers", () => {
  const players = [
    { name: "Emīls Blūms" },
    { name: "Emīls Ozols" },
    { name: "Eduards Blūms" },
    { name: "Rihards Korts" },
  ];
  it("finds the same name without diacritics", () => {
    expect(similarPlayers("Emils Blums", players).map((p) => p.name)).toEqual([
      "Emīls Blūms",
    ]);
  });
  it("matches the surname with the same first initial, exact matches first", () => {
    const list = [{ name: "E. Blūms" }, ...players];
    expect(similarPlayers("Emils Blums", list).map((p) => p.name)).toEqual([
      "Emīls Blūms",
      "E. Blūms",
    ]);
  });
  it("finds nothing for a different person", () => {
    expect(similarPlayers("Anna Ozola", players)).toEqual([]);
  });
  it("returns at most five", () => {
    const many = Array.from({ length: 8 }, () => ({ name: "Emīls Blūms" }));
    expect(similarPlayers("Emils Blums", many)).toHaveLength(5);
  });
});

describe("parsePhone", () => {
  it("accepts digits, spaces, plus and dashes (6-20)", () => {
    expect(parsePhone("+371 2000 0000")).toEqual({
      ok: true,
      value: "+371 2000 0000",
    });
    expect(parsePhone(" 20-000-000 ")).toEqual({
      ok: true,
      value: "20-000-000",
    });
  });
  it("empty means no phone", () => {
    expect(parsePhone("")).toEqual({ ok: true, value: null });
    expect(parsePhone(undefined)).toEqual({ ok: true, value: null });
  });
  it("rejects letters and wrong lengths", () => {
    expect(parsePhone("abc")).toEqual({ ok: false });
    expect(parsePhone("12345")).toEqual({ ok: false });
    expect(parsePhone("1".repeat(21))).toEqual({ ok: false });
  });
});

describe("parseJoinRequest", () => {
  it("trims and keeps optional fields as null", () => {
    expect(
      parseJoinRequest({ fullName: "  Anna Ozola ", nickname: " ", phone: "" }),
    ).toEqual({
      ok: true,
      value: { fullName: "Anna Ozola", nickname: null, phone: null },
    });
  });
  it("name must be 2-60 characters", () => {
    expect(parseJoinRequest({ fullName: "A" })).toEqual({
      ok: false,
      error: "nameLength",
    });
    expect(parseJoinRequest({ fullName: "A".repeat(61) })).toEqual({
      ok: false,
      error: "nameLength",
    });
  });
  it("nickname at most 30, phone must be valid", () => {
    expect(
      parseJoinRequest({ fullName: "Anna", nickname: "x".repeat(31) }),
    ).toEqual({
      ok: false,
      error: "nicknameLength",
    });
    expect(parseJoinRequest({ fullName: "Anna", phone: "call me" })).toEqual({
      ok: false,
      error: "phoneFormat",
    });
  });
});
