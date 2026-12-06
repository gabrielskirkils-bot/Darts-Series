import "server-only";
// Web push sending (SPEC 4.17). Without VAPID keys in the environment, sending is a no-op.

import webpush from "web-push";
import type { PushPayload } from "@/lib/domain/notify";
import type { Db } from "@/lib/supabase/client";

export type PushTarget = { playerId: string; endpoint: string; p256dh: string; auth: string };

/** Identifies the sender to push services; a URL, so no personal email is needed. */
const VAPID_SUBJECT = "https://darts-series.vercel.app";

let configured: boolean | null = null;

export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  configured = Boolean(publicKey && privateKey);
  if (configured) webpush.setVapidDetails(VAPID_SUBJECT, publicKey!, privateKey!);
  return configured;
}

/**
 * Sends one payload per target (payload chosen per player). Devices the push service reports
 * as gone (404/410) are forgotten. Never throws: a failed push must not break scoring.
 */
export async function sendPushes(
  db: Db,
  targets: readonly PushTarget[],
  payloadFor: (playerId: string) => PushPayload | null,
): Promise<number> {
  if (!pushConfigured() || targets.length === 0) return 0;
  const results = await Promise.allSettled(
    targets.map(async (t) => {
      const payload = payloadFor(t.playerId);
      if (!payload) return false;
      try {
        await webpush.sendNotification(
          { endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60, urgency: "high" },
        );
        return true;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db.rpc("forget_push_subscription", { p_endpoint: t.endpoint });
        }
        return false;
      }
    }),
  );
  return results.filter((r) => r.status === "fulfilled" && r.value).length;
}

/** Claims a notification (once per player, organizers only) and sends it. */
export async function notifyPlayers(
  db: Db,
  kind: "starting" | "up_next" | "results",
  refId: string,
  playerIds: readonly string[],
  payloadFor: (playerId: string) => PushPayload | null,
): Promise<number> {
  if (!pushConfigured() || playerIds.length === 0) return 0;
  const { data, error } = await db.rpc("claim_push", { p_kind: kind, p_ref: refId, p_players: [...playerIds] });
  if (error || !data) return 0;
  return sendPushes(
    db,
    data.map((r) => ({ playerId: r.player_id, endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth })),
    payloadFor,
  );
}
