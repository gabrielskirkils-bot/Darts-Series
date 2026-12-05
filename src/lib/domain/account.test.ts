import { describe, expect, it } from "vitest";
import { claimablePlayers, initials, photoPath, squareCrop } from "./account";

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
