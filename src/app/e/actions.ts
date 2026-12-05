"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { copy } from "@/lib/copy";
import { parseEventInput, PAYMENTS, type Payment } from "@/lib/domain/events";
import { getViewer, NotOrganizerError, requireOrganizer } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { APP_TIME_ZONE } from "@/lib/time";

export type EventActionState = { ok: boolean; message: string | null };

const UUID_RE = /^[0-9a-f-]{36}$/i;
const OK: EventActionState = { ok: true, message: null };
const fail = (message: string): EventActionState => ({ ok: false, message });

function failure(error: unknown): EventActionState {
  if (error instanceof NotOrganizerError) return fail(copy.common.notAllowed);
  return fail(copy.common.genericError);
}

const isPayment = (v: unknown): v is Payment => PAYMENTS.includes(v as Payment);

function readForm(formData: FormData) {
  return parseEventInput(
    {
      name: formData.get("name"),
      date: formData.get("date"),
      time: formData.get("time"),
      endTime: formData.get("endTime"),
      place: formData.get("place"),
      notes: formData.get("notes"),
    },
    APP_TIME_ZONE,
  );
}

const row = (v: Extract<ReturnType<typeof readForm>, { ok: true }>["value"]) => ({
  name: v.name,
  starts_at: v.startsAt,
  ends_at: v.endsAt,
  place: v.place,
  notes: v.notes,
});

// ---------------------------------------------------------------
// Organizer: the event itself
// ---------------------------------------------------------------

export async function createEvent(_prev: EventActionState, formData: FormData): Promise<EventActionState> {
  let id: string;
  try {
    await requireOrganizer();
    const parsed = readForm(formData);
    if (!parsed.ok) return fail(copy.events.formErrors[parsed.error]);
    const db = await createClient();
    const { data, error } = await db.from("events").insert(row(parsed.value)).select("id").single();
    if (error) return fail(copy.common.genericError);
    id = data.id;
  } catch (error) {
    return failure(error);
  }
  redirect(`/e/${id}`);
}

export async function updateEvent(id: string, _prev: EventActionState, formData: FormData): Promise<EventActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return fail(copy.events.notFound);
    const parsed = readForm(formData);
    if (!parsed.ok) return fail(copy.events.formErrors[parsed.error]);
    const db = await createClient();
    const { error } = await db.from("events").update(row(parsed.value)).eq("id", id);
    if (error) return fail(copy.common.genericError);
  } catch (error) {
    return failure(error);
  }
  redirect(`/e/${id}`);
}

export async function setRegistrationOpen(id: string, open: boolean): Promise<EventActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return fail(copy.events.notFound);
    const db = await createClient();
    const { error } = await db.from("events").update({ registration_open: open }).eq("id", id);
    if (error) return fail(copy.common.genericError);
    refresh();
    return OK;
  } catch (error) {
    return failure(error);
  }
}

/** Deletes the event and its sign-up list (a tournament made from it stays). */
export async function deleteEvent(id: string): Promise<EventActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return fail(copy.events.notFound);
    const db = await createClient();
    const { error } = await db.from("events").delete().eq("id", id);
    if (error) return fail(copy.common.genericError);
  } catch (error) {
    return failure(error);
  }
  redirect("/tournaments");
}

// ---------------------------------------------------------------
// Organizer: the sign-up list
// ---------------------------------------------------------------

export async function addRegistration(
  eventId: string,
  playerId: string,
  payment: Payment,
  plusOne: boolean,
): Promise<EventActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(eventId) || !UUID_RE.test(playerId) || !isPayment(payment)) return fail(copy.common.genericError);
    const db = await createClient();
    const { error } = await db
      .from("registrations")
      .upsert({ event_id: eventId, player_id: playerId, payment, plus_one: plusOne === true });
    if (error) return fail(copy.common.genericError);
    refresh();
    return OK;
  } catch (error) {
    return failure(error);
  }
}

export async function updateRegistration(
  eventId: string,
  playerId: string,
  patch: { paid?: boolean; payment?: Payment; plusOne?: boolean },
): Promise<EventActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(eventId) || !UUID_RE.test(playerId)) return fail(copy.common.genericError);
    if (patch.payment !== undefined && !isPayment(patch.payment)) return fail(copy.common.genericError);
    const update = {
      ...(typeof patch.paid === "boolean" ? { paid: patch.paid } : {}),
      ...(patch.payment ? { payment: patch.payment } : {}),
      ...(typeof patch.plusOne === "boolean" ? { plus_one: patch.plusOne } : {}),
    };
    if (Object.keys(update).length === 0) return OK;
    const db = await createClient();
    const { error } = await db.from("registrations").update(update).eq("event_id", eventId).eq("player_id", playerId);
    if (error) return fail(copy.common.genericError);
    refresh();
    return OK;
  } catch (error) {
    return failure(error);
  }
}

export async function removeRegistration(eventId: string, playerId: string): Promise<EventActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(eventId) || !UUID_RE.test(playerId)) return fail(copy.common.genericError);
    const db = await createClient();
    const { error } = await db.from("registrations").delete().eq("event_id", eventId).eq("player_id", playerId);
    if (error) return fail(copy.common.genericError);
    refresh();
    return OK;
  } catch (error) {
    return failure(error);
  }
}

// ---------------------------------------------------------------
// Player: "I'm in"
// ---------------------------------------------------------------

/** Maps the short codes raised by register_me() / unregister_me(). */
function signUpFailure(message: string): EventActionState {
  if (message === "closed") return fail(copy.events.closedError);
  if (message === "paid") return fail(copy.events.paidError);
  if (message === "not linked") return fail(copy.events.notLinked);
  return fail(copy.common.genericError);
}

export async function registerMe(eventId: string, payment: Payment, plusOne: boolean): Promise<EventActionState> {
  if (!UUID_RE.test(eventId) || !isPayment(payment)) return fail(copy.common.genericError);
  if (!(await getViewer())) return fail(copy.events.loginToJoin);
  const db = await createClient();
  const { error } = await db.rpc("register_me", { p_event: eventId, p_payment: payment, p_plus_one: plusOne === true });
  if (error) return signUpFailure(error.message);
  refresh();
  return OK;
}

export async function unregisterMe(eventId: string): Promise<EventActionState> {
  if (!UUID_RE.test(eventId)) return fail(copy.common.genericError);
  if (!(await getViewer())) return fail(copy.events.loginToJoin);
  const db = await createClient();
  const { error } = await db.rpc("unregister_me", { p_event: eventId });
  if (error) return signUpFailure(error.message);
  refresh();
  return OK;
}
