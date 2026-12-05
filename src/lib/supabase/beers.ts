// Beer counts (Phase 3). RLS returns only opted-in players' beers unless an organizer reads.

import type { BeerCount } from "@/lib/domain/highlights";
import type { Db } from "./client";

/** Beers per opted-in player and tournament, optionally for some tournaments only. */
export async function fetchBeerCounts(db: Db, tournamentIds?: readonly string[]): Promise<BeerCount[]> {
  let query = db.from("player_tournament_beers").select("tournament_id, player_id, beers");
  if (tournamentIds) {
    if (tournamentIds.length === 0) return [];
    query = query.in("tournament_id", [...tournamentIds]);
  }
  // Organizers can read every row; show everyone only the players who are still opted in.
  const [{ data, error }, optedIn] = await Promise.all([
    query,
    db.from("players").select("id").eq("beer_public", true),
  ]);
  if (error) throw error;
  if (optedIn.error) throw optedIn.error;
  const on = new Set(optedIn.data.map((p) => p.id));
  return data
    .filter((r) => r.tournament_id && r.player_id && on.has(r.player_id))
    .map((r) => ({ tournamentId: r.tournament_id!, playerId: r.player_id!, beers: Number(r.beers ?? 0) }));
}

/** Which of `playerIds` have the beer tracker switched on. */
export async function fetchBeerPlayers(db: Db, playerIds: readonly string[]): Promise<Set<string>> {
  if (playerIds.length === 0) return new Set();
  const { data, error } = await db.from("players").select("id").in("id", [...playerIds]).eq("beer_public", true);
  if (error) throw error;
  return new Set(data.map((p) => p.id));
}
