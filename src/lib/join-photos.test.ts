import { describe, expect, it } from "vitest";
import { settleRequestPhoto, staleJoinPhotos, type PhotoStore } from "./join-photos";

function fakeStore(opts: { failUpload?: boolean; failDownload?: boolean; failUpdate?: boolean; hasPhoto?: boolean } = {}) {
  const removed: string[] = [];
  const uploaded: string[] = [];
  let playerPhoto: string | null = opts.hasPhoto ? "p1/old.webp" : null;
  const store: PhotoStore = {
    download: async () => (opts.failDownload ? null : new Blob(["x"], { type: "image/webp" })),
    upload: async (path) => {
      if (opts.failUpload) return false;
      uploaded.push(path);
      return true;
    },
    playerHasPhoto: async () => playerPhoto !== null,
    setPlayerPhoto: async (_id, path) => {
      if (opts.failUpdate) return false;
      playerPhoto = path;
      return true;
    },
    remove: async (paths) => {
      removed.push(...paths);
    },
  };
  return { store, removed, uploaded, photo: () => playerPhoto };
}

describe("settleRequestPhoto", () => {
  it("copies the photo to the player and then deletes the private original", async () => {
    const f = fakeStore();
    const result = await settleRequestPhoto(f.store, "u1/1.webp", "p1", { onlyIfEmpty: false, nowMs: 5 });
    expect(result).toBe("moved");
    expect(f.uploaded).toEqual(["p1/5.webp"]);
    expect(f.photo()).toBe("p1/5.webp");
    expect(f.removed).toEqual(["u1/1.webp"]);
  });

  it("keeps the original when the upload fails", async () => {
    const f = fakeStore({ failUpload: true });
    expect(await settleRequestPhoto(f.store, "u1/1.webp", "p1", { onlyIfEmpty: false, nowMs: 5 })).toBe("failed");
    expect(f.removed).toEqual([]);
  });

  it("keeps the original when the download or the player update fails", async () => {
    const a = fakeStore({ failDownload: true });
    expect(await settleRequestPhoto(a.store, "u1/1.webp", "p1", { onlyIfEmpty: false, nowMs: 5 })).toBe("failed");
    expect(a.removed).toEqual([]);
    const b = fakeStore({ failUpdate: true });
    expect(await settleRequestPhoto(b.store, "u1/1.webp", "p1", { onlyIfEmpty: false, nowMs: 5 })).toBe("failed");
    expect(b.removed).toEqual([]);
  });

  it("linking to a player who already has a photo keeps theirs and drops the request photo", async () => {
    const f = fakeStore({ hasPhoto: true });
    expect(await settleRequestPhoto(f.store, "u1/1.jpg", "p1", { onlyIfEmpty: true, nowMs: 5 })).toBe("skipped");
    expect(f.photo()).toBe("p1/old.webp");
    expect(f.removed).toEqual(["u1/1.jpg"]);
  });

  it("keeps the jpg extension", async () => {
    const f = fakeStore();
    await settleRequestPhoto(f.store, "u1/1.jpg", "p1", { onlyIfEmpty: false, nowMs: 7 });
    expect(f.uploaded).toEqual(["p1/7.jpg"]);
  });
});

describe("staleJoinPhotos", () => {
  it("everything in the user's folder except the photo in use", () => {
    expect(staleJoinPhotos("u1", ["1.webp", "2.webp", "3.jpg"], "u1/2.webp")).toEqual(["u1/1.webp", "u1/3.jpg"]);
  });
  it("all of them when no photo is in use", () => {
    expect(staleJoinPhotos("u1", ["1.webp"], null)).toEqual(["u1/1.webp"]);
  });
});
