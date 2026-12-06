import "server-only";
import { staleJoinPhotos, type PhotoStore } from "@/lib/join-photos";
import { JOIN_PHOTO_BUCKET, PHOTO_BUCKET } from "./photos";
import type { createClient } from "./server";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Storage operations for settleRequestPhoto, on the caller's (organizer's) session. */
export function photoStore(db: Db): PhotoStore {
  return {
    download: async (path) => (await db.storage.from(JOIN_PHOTO_BUCKET).download(path)).data ?? null,
    upload: async (path, file) =>
      !(
        await db.storage
          .from(PHOTO_BUCKET)
          .upload(path, file, { contentType: file.type || "image/webp", cacheControl: "31536000" })
      ).error,
    playerHasPhoto: async (id) => !!(await db.from("players").select("photo_path").eq("id", id).single()).data?.photo_path,
    setPlayerPhoto: async (id, path) => !(await db.from("players").update({ photo_path: path }).eq("id", id)).error,
    remove: async (paths) => {
      if (paths.length) await db.storage.from(JOIN_PHOTO_BUCKET).remove(paths);
    },
  };
}

/** Deletes the user's own join photos except `keep` (the one an open request still uses). */
export async function clearJoinPhotos(db: Db, userId: string, keep: string | null = null): Promise<void> {
  const { data } = await db.storage.from(JOIN_PHOTO_BUCKET).list(userId);
  const stale = staleJoinPhotos(
    userId,
    (data ?? []).map((f) => f.name),
    keep,
  );
  if (stale.length) await db.storage.from(JOIN_PHOTO_BUCKET).remove(stale);
}
