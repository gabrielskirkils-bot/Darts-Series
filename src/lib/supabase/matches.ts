import "server-only";
import type { MatchStat } from "@/lib/domain/matches";
import { createClient } from "./server";

/** Points and darts per finished match for one player (view player_match_stats, public via RLS). */
export async function getMatchStats(playerId: string): Promise<MatchStat[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("player_match_stats")
    .select("match_id, player_id, points, darts")
    .eq("player_id", playerId);
  if (error) throw error;
  return (data ?? [])
    .filter((r) => r.match_id && r.player_id)
    .map((r) => ({
      matchId: r.match_id!,
      playerId: r.player_id!,
      points: Number(r.points ?? 0),
      darts: Number(r.darts ?? 0),
    }));
}
