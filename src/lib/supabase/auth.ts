import "server-only";
import { cache } from "react";
import { createClient } from "./server";

export type Viewer = {
  userId: string;
  email: string | null;
  isOrganizer: boolean;
  /** The player profile linked to this account, if any (SPEC 4.15). */
  playerId: string | null;
};

/**
 * The logged-in user, whether they're an organizer and their linked player, or null for anonymous.
 * Reads cookies, so render callers behind <Suspense>. Deduplicated per request.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const [{ data: isOrganizer }, { data: player }] = await Promise.all([
    supabase.rpc("is_organizer"),
    supabase.from("players").select("id").eq("user_id", claims.sub).maybeSingle(),
  ]);
  return {
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    isOrganizer: isOrganizer === true,
    playerId: player?.id ?? null,
  };
});

export class NotOrganizerError extends Error {
  constructor() {
    super("Only organizers can do this.");
  }
}

/** For Server Actions: throws unless the caller is an organizer. RLS enforces the same. */
export async function requireOrganizer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer?.isOrganizer) throw new NotOrganizerError();
  return viewer;
}
