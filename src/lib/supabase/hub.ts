import "server-only";
import { copy } from "@/lib/copy";
import type { Viewer } from "./auth";
import { createClient } from "./server";

export type MeTab = { href: string; label: string; badge?: number };

/** Tabs on Me: stats tabs only for a linked player; League only for organizers. */
export function meTabsFor(viewer: Viewer, openRequests: number): MeTab[] {
  const t = copy.hub.tabs;
  const tabs: MeTab[] = [{ href: "/me", label: t.overview }];
  if (viewer.playerId)
    tabs.push(
      { href: "/me/stats", label: t.stats },
      { href: "/me/matches", label: t.matches },
    );
  tabs.push({ href: "/me/settings", label: t.settings });
  if (viewer.isOrganizer)
    tabs.push({
      href: "/me/league",
      label: t.league,
      badge: openRequests || undefined,
    });
  return tabs;
}

/** Open join + link requests (organizers only; 0 for everyone else). */
export async function countOpenRequests(
  viewer: Viewer | null,
): Promise<number> {
  if (!viewer?.isOrganizer) return 0;
  const db = await createClient();
  const [join, claims] = await Promise.all([
    db.from("join_requests").select("user_id", { count: "exact", head: true }),
    db.from("player_claims").select("user_id", { count: "exact", head: true }),
  ]);
  return (join.count ?? 0) + (claims.count ?? 0);
}

/** The viewer's own open join request (name only), or null. */
export async function getMyJoinRequest(
  userId: string,
): Promise<{ fullName: string } | null> {
  const db = await createClient();
  const { data } = await db
    .from("join_requests")
    .select("full_name")
    .eq("user_id", userId)
    .maybeSingle();
  return data ? { fullName: data.full_name } : null;
}

/** A player's private phone: only organizers and the player get a row back (RLS). */
export async function getPhone(playerId: string): Promise<string | null> {
  const db = await createClient();
  const { data } = await db
    .from("player_contacts")
    .select("phone")
    .eq("player_id", playerId)
    .maybeSingle();
  return data?.phone ?? null;
}
