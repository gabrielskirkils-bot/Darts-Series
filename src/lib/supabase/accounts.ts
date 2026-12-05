import "server-only";
// Player accounts (SPEC 4.15): link requests and the logged-in player's own data.

import { createClient } from "./server";

export type MyPlayer = {
  id: string;
  name: string;
  nickname: string | null;
  photoPath: string | null;
  beerPublic: boolean;
};

export type LinkRequest = {
  userId: string;
  email: string | null;
  playerId: string;
  playerName: string;
  createdAt: string;
};

/** The viewer's linked player and their open link request (RLS: own rows only). */
export async function getMyAccount(userId: string): Promise<{ player: MyPlayer | null; request: LinkRequest | null }> {
  const db = await createClient();
  const [player, claim] = await Promise.all([
    db.from("players").select("id, name, nickname, photo_path, beer_public").eq("user_id", userId).maybeSingle(),
    db.from("player_claims").select("user_id, email, player_id, created_at, players(name)").eq("user_id", userId).maybeSingle(),
  ]);
  if (player.error) throw player.error;
  if (claim.error) throw claim.error;
  return {
    player: player.data
      ? {
          id: player.data.id,
          name: player.data.name,
          nickname: player.data.nickname,
          photoPath: player.data.photo_path,
          beerPublic: player.data.beer_public,
        }
      : null,
    request: claim.data ? toRequest(claim.data) : null,
  };
}

/** Every open link request, oldest first (organizers; others get only their own via RLS). */
export async function listLinkRequests(): Promise<LinkRequest[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("player_claims")
    .select("user_id, email, player_id, created_at, players(name)")
    .order("created_at");
  if (error) throw error;
  return data.map(toRequest);
}

function toRequest(r: {
  user_id: string;
  email: string | null;
  player_id: string;
  created_at: string;
  players: { name: string } | null;
}): LinkRequest {
  return {
    userId: r.user_id,
    email: r.email,
    playerId: r.player_id,
    playerName: r.players?.name ?? "",
    createdAt: r.created_at,
  };
}

/** The newest unfinished tournament the player is entered in (for counting their own beers). */
export async function getMyOpenTournament(playerId: string): Promise<{ id: string; name: string } | null> {
  const db = await createClient();
  const { data, error } = await db
    .from("tournament_players")
    .select("tournaments!inner(id, name, status, date)")
    .eq("player_id", playerId)
    .neq("tournaments.status", "done");
  if (error) throw error;
  const open = data
    .map((r) => r.tournaments)
    .sort((a, b) => b.date.localeCompare(a.date));
  return open[0] ? { id: open[0].id, name: open[0].name } : null;
}
