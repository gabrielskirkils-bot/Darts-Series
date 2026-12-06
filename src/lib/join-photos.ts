// Photos sent with a join request live privately under "join-photos/<user id>/" until an
// organizer decides. These helpers decide what to copy and what to delete; storage is passed in.

export type PhotoStore = {
  download(path: string): Promise<Blob | null>;
  upload(path: string, file: Blob): Promise<boolean>;
  playerHasPhoto(playerId: string): Promise<boolean>;
  setPlayerPhoto(playerId: string, path: string): Promise<boolean>;
  remove(paths: string[]): Promise<void>;
};

/**
 * After approve/link: copy the request photo to the player's public folder, then delete the
 * private original. On any failure the original stays, so the photo is never lost.
 */
export async function settleRequestPhoto(
  store: PhotoStore,
  from: string,
  playerId: string,
  opts: { onlyIfEmpty: boolean; nowMs: number },
): Promise<"moved" | "skipped" | "failed"> {
  try {
    if (opts.onlyIfEmpty && (await store.playerHasPhoto(playerId))) {
      await store.remove([from]);
      return "skipped";
    }
    const file = await store.download(from);
    if (!file) return "failed";
    const target = `${playerId}/${opts.nowMs}.${from.endsWith(".jpg") ? "jpg" : "webp"}`;
    if (!(await store.upload(target, file))) return "failed";
    if (!(await store.setPlayerPhoto(playerId, target))) return "failed";
    await store.remove([from]);
    return "moved";
  } catch {
    return "failed";
  }
}

/** Files in the user's join-photos folder that no open request uses any more. */
export function staleJoinPhotos(userId: string, files: readonly string[], keep: string | null): string[] {
  return files.map((f) => `${userId}/${f}`).filter((p) => p !== keep);
}
