import { timingSafeEqual } from "node:crypto";
import { formatEventWhen } from "@/app/e/when";
import { copy } from "@/lib/copy";
import { tomorrowRange } from "@/lib/domain/notify";
import { pushConfigured, sendPushes } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";
import { APP_TIME_ZONE } from "@/lib/time";

/**
 * Day-before reminder (SPEC 4.17), run daily by the "event-reminders" schedule in vercel.json.
 * Players signed up for an event starting tomorrow (Riga time) get one notification each;
 * the database remembers who was reminded, so a repeated run sends nothing new.
 */
async function run(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!pushConfigured()) return Response.json({ sent: 0, reason: "push not configured" });

  const db = await createClient();
  const { from, to } = tomorrowRange(new Date(), APP_TIME_ZONE);
  const { data: targets, error } = await db.rpc("claim_event_reminders", { p_token: secret, p_from: from, p_to: to });
  if (error) return Response.json({ error: "claim failed" }, { status: 500 });
  if (targets.length === 0) return Response.json({ sent: 0 });

  const eventIds = [...new Set(targets.map((t) => t.event_id))];
  const { data: events } = await db.from("events").select("id, name, starts_at, ends_at, place").in("id", eventIds);
  const byId = new Map((events ?? []).map((e) => [e.id, e]));
  const eventOf = new Map(targets.map((t) => [t.player_id + t.endpoint, t.event_id]));

  let sent = 0;
  for (const eventId of eventIds) {
    const e = byId.get(eventId);
    if (!e) continue;
    const payload = {
      title: copy.push.reminderTitle(e.name),
      body: copy.push.reminderBody(formatEventWhen({ startsAt: e.starts_at, endsAt: e.ends_at }), e.place),
      url: `/e/${e.id}`,
      tag: `event-${e.id}`,
    };
    sent += await sendPushes(
      db,
      targets
        .filter((t) => eventOf.get(t.player_id + t.endpoint) === eventId)
        .map((t) => ({ playerId: t.player_id, endpoint: t.endpoint, p256dh: t.p256dh, auth: t.auth })),
      () => payload,
    );
  }
  return Response.json({ sent });
}

export const GET = run;
export const POST = run;
