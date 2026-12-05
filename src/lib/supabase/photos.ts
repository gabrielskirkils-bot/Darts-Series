// Player photos (SPEC 4.15): public bucket, one folder per player. Safe for client and server.

import { supabaseUrl } from "./env";

export const PHOTO_BUCKET = "player-photos";

/** Public URL of a stored photo, or null without one. */
export function photoUrl(path: string | null | undefined): string | null {
  return path ? `${supabaseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${path}` : null;
}
