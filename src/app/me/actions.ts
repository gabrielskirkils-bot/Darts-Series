"use server";

import { refresh } from "next/cache";
import { copy } from "@/lib/copy";
import { NICKNAME_MAX } from "@/lib/domain/players";
import { getViewer } from "@/lib/supabase/auth";
import { PHOTO_BUCKET } from "@/lib/supabase/photos";
import { createClient } from "@/lib/supabase/server";

export type AccountResult = { ok: boolean; message: string | null };

const UUID_RE = /^[0-9a-f-]{36}$/i;
const fail = (message: string = copy.common.genericError): AccountResult => ({ ok: false, message });

/** Ask to be linked to a player profile; an organizer confirms it. */
export async function requestLink(playerId: string): Promise<AccountResult> {
  if (!(await getViewer())) return fail(copy.account.loginNeeded);
  if (!UUID_RE.test(playerId)) return fail(copy.players.notFound);
  const db = await createClient();
  const { error } = await db.rpc("request_player_link", { p_player: playerId });
  if (error) return fail(error.code === "P0002" ? copy.account.playerTaken : copy.common.genericError);
  refresh();
  return { ok: true, message: null };
}

/** Withdraw the viewer's own open request. */
export async function cancelRequest(): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  const db = await createClient();
  const { error } = await db.from("player_claims").delete().eq("user_id", viewer.userId);
  if (error) return fail();
  refresh();
  return { ok: true, message: null };
}

/** The linked player's own nickname and beer opt-in. */
export async function updateMyProfile(_prev: AccountResult, formData: FormData): Promise<AccountResult> {
  if (!(await getViewer())) return fail(copy.account.loginNeeded);
  const nickname = String(formData.get("nickname") ?? "").trim();
  if (nickname.length > NICKNAME_MAX) return fail(copy.players.inputErrors.nicknameTooLong);
  const db = await createClient();
  const { error } = await db.rpc("update_my_player", {
    p_nickname: nickname,
    p_beer_public: formData.get("beer") === "on",
  });
  if (error) return fail();
  refresh();
  return { ok: true, message: copy.common.saved };
}

/**
 * Saves a photo already uploaded to `path` (or removes it with null) and deletes the old
 * file. Organizers for anyone, a player for themself (checked by the database).
 */
export async function savePhoto(playerId: string, path: string | null): Promise<AccountResult> {
  if (!(await getViewer())) return fail(copy.account.loginNeeded);
  if (!UUID_RE.test(playerId)) return fail(copy.players.notFound);
  const db = await createClient();
  const { data: before } = await db.from("players").select("photo_path").eq("id", playerId).maybeSingle();
  const { error } = await db.rpc("set_player_photo", { p_player: playerId, p_path: path });
  if (error) return fail(copy.account.photoFailed);
  if (before?.photo_path && before.photo_path !== path) {
    // Best effort: a leftover file only costs storage.
    await db.storage.from(PHOTO_BUCKET).remove([before.photo_path]);
  }
  refresh();
  return { ok: true, message: null };
}
