import "server-only";
// Events and sign-up (SPEC 4.16). Payment details come back only for organizers and for
// the player's own row (RLS); everyone sees who is in through event_entrants().

import type { Payment, Registration } from "@/lib/domain/events";
import { createClient } from "./server";

export type EventRow = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string | null;
  place: string | null;
  notes: string | null;
  registrationOpen: boolean;
  tournamentId: string | null;
};

export type Entrant = { playerId: string; plusOne: boolean; createdAt: string };

const EVENT_COLUMNS = "id, name, starts_at, ends_at, place, notes, registration_open, tournament_id";

type Row = {
  id: string;
  name: string;
  starts_at: string;
  ends_at: string | null;
  place: string | null;
  notes: string | null;
  registration_open: boolean;
  tournament_id: string | null;
};

const toEvent = (r: Row): EventRow => ({
  id: r.id,
  name: r.name,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  place: r.place,
  notes: r.notes,
  registrationOpen: r.registration_open,
  tournamentId: r.tournament_id,
});

/** Events from `since` on (by start), soonest first. */
export async function listEventsSince(since: string): Promise<EventRow[]> {
  const db = await createClient();
  const { data, error } = await db.from("events").select(EVENT_COLUMNS).gte("starts_at", since).order("starts_at");
  if (error) throw error;
  return data.map(toEvent);
}

export async function getEvent(id: string): Promise<EventRow | null> {
  const db = await createClient();
  const { data, error } = await db.from("events").select(EVENT_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toEvent(data) : null;
}

/** Who is in (public), in sign-up order. */
export async function listEntrants(eventId: string): Promise<Entrant[]> {
  const db = await createClient();
  const { data, error } = await db.rpc("event_entrants", { p_event: eventId });
  if (error) throw error;
  return data.map((r) => ({ playerId: r.player_id, plusOne: r.plus_one, createdAt: r.created_at }));
}

/** Full rows: every row for organizers, only the viewer's own for a player, none for anonymous. */
export async function listRegistrations(eventId: string): Promise<Registration[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("registrations")
    .select("player_id, payment, plus_one, paid, created_at")
    .eq("event_id", eventId)
    .order("created_at");
  if (error) throw error;
  return data.map((r) => ({
    playerId: r.player_id,
    payment: r.payment as Payment,
    plusOne: r.plus_one,
    paid: r.paid,
    createdAt: r.created_at,
  }));
}

/** Players signed up per event (for lists). */
export async function countEntrants(eventIds: string[]): Promise<Record<string, number>> {
  const counts = await Promise.all(eventIds.map(async (id) => [id, (await listEntrants(id)).length] as const));
  return Object.fromEntries(counts);
}
