"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { parsePhone } from "@/lib/domain/account";
import { validatePlayerInput } from "@/lib/domain/players";
import { copy } from "@/lib/copy";
import { NotOrganizerError, requireOrganizer } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { ok: boolean; message: string | null; id?: string };

const UNIQUE_VIOLATION = "23505";
const UUID_RE = /^[0-9a-f-]{36}$/i;

function failure(error: unknown): ActionState {
  if (error instanceof NotOrganizerError) return { ok: false, message: copy.common.notAllowed };
  return { ok: false, message: copy.common.genericError };
}

function readInput(formData: FormData) {
  return validatePlayerInput({
    name: String(formData.get("name") ?? ""),
    nickname: String(formData.get("nickname") ?? ""),
  });
}

export async function createPlayer(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireOrganizer();
    const { value, errors } = readInput(formData);
    if (errors.length) return { ok: false, message: copy.players.inputErrors[errors[0]!] };

    const supabase = await createClient();
    const { data, error } = await supabase.from("players").insert(value).select("id").single();
    if (error) {
      if (error.code === UNIQUE_VIOLATION) return { ok: false, message: copy.players.duplicateError };
      return { ok: false, message: copy.common.genericError };
    }
    refresh();
    return { ok: true, message: copy.players.added(value.name), id: data.id };
  } catch (error) {
    return failure(error);
  }
}

export async function updatePlayer(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return { ok: false, message: copy.players.notFound };
    const { value, errors } = readInput(formData);
    if (errors.length) return { ok: false, message: copy.players.inputErrors[errors[0]!] };

    const supabase = await createClient();
    const { error } = await supabase.from("players").update(value).eq("id", id);
    if (error) {
      if (error.code === UNIQUE_VIOLATION) return { ok: false, message: copy.players.duplicateError };
      return { ok: false, message: copy.common.genericError };
    }
    refresh();
    return { ok: true, message: copy.common.saved };
  } catch (error) {
    return failure(error);
  }
}

export async function setPlayerActive(id: string, active: boolean): Promise<ActionState> {
  try {
    await requireOrganizer();
    const supabase = await createClient();
    const { error } = await supabase.from("players").update({ active }).eq("id", id);
    if (error) return { ok: false, message: copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** Beer tracker opt-in (Phase 3): only opted-in players get a 🍺 counter and public counts. */
export async function setBeerPublic(id: string, on: boolean): Promise<ActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return { ok: false, message: copy.players.notFound };
    const supabase = await createClient();
    const { error } = await supabase.from("players").update({ beer_public: on }).eq("id", id);
    if (error) return { ok: false, message: copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** Organizer approves a user's request to be linked to a player profile (SPEC 4.15). */
export async function approveLink(userId: string): Promise<ActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(userId)) return { ok: false, message: copy.common.genericError };
    const supabase = await createClient();
    const { error } = await supabase.rpc("approve_player_link", { p_user: userId });
    if (error) return { ok: false, message: error.code === "P0001" ? copy.account.alreadyLinked : copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** Organizer turns a link request down. */
export async function rejectLink(userId: string): Promise<ActionState> {
  try {
    await requireOrganizer();
    const supabase = await createClient();
    const { error } = await supabase.from("player_claims").delete().eq("user_id", userId);
    if (error) return { ok: false, message: copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** Organizer removes the account link from a player. */
export async function unlinkPlayer(id: string): Promise<ActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return { ok: false, message: copy.players.notFound };
    const supabase = await createClient();
    const { error } = await supabase.rpc("unlink_player", { p_player: id });
    if (error) return { ok: false, message: copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** Deletes a player who never entered a tournament; anyone else must be archived. */
export async function deletePlayer(id: string): Promise<ActionState> {
  try {
    await requireOrganizer();
    const supabase = await createClient();
    const { count, error: countError } = await supabase
      .from("tournament_players")
      .select("player_id", { count: "exact", head: true })
      .eq("player_id", id);
    if (countError) return { ok: false, message: copy.common.genericError };
    if ((count ?? 0) > 0) return { ok: false, message: copy.players.cannotDelete };

    const { error } = await supabase.from("players").delete().eq("id", id);
    if (error) {
      // FK violation: referenced by matches/results after all.
      if (error.code === "23503") return { ok: false, message: copy.players.cannotDelete };
      return { ok: false, message: copy.common.genericError };
    }
  } catch (error) {
    return failure(error);
  }
  redirect("/players");
}

// ---------------------------------------------------------------
// Invite codes (SPEC 4.15)
// ---------------------------------------------------------------

export type InviteState = { ok: boolean; message: string | null; code?: string; expiresAt?: string };

/** A new one-time code for a player without an account (earlier unused codes stop working). */
export async function createInvite(playerId: string): Promise<InviteState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(playerId)) return { ok: false, message: copy.players.notFound };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("create_player_invite", { p_player: playerId });
    if (error || !data) {
      return { ok: false, message: error?.code === "P0002" ? copy.invites.unavailable : copy.common.genericError };
    }
    const { data: row } = await supabase.from("player_invites").select("expires_at").eq("code", data).maybeSingle();
    refresh();
    return { ok: true, message: null, code: data, expiresAt: row?.expires_at };
  } catch (error) {
    return failure(error);
  }
}

export async function revokeInvite(code: string): Promise<ActionState> {
  try {
    await requireOrganizer();
    const supabase = await createClient();
    const { error } = await supabase.from("player_invites").delete().eq("code", String(code)).is("used_at", null);
    if (error) return { ok: false, message: copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** Organizer sets or clears any player's private phone (design 2026-12-06 player hub). */
export async function setPlayerPhone(
  id: string,
  phone: string,
): Promise<ActionState> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(id)) return { ok: false, message: copy.players.notFound };
    const parsed = parsePhone(phone);
    if (!parsed.ok) return { ok: false, message: copy.join.errors.phoneFormat };
    const supabase = await createClient();
    const { error } = await supabase.rpc("set_player_phone", {
      p_player: id,
      p_phone: parsed.value ?? "",
    });
    if (error) return { ok: false, message: copy.common.genericError };
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}
