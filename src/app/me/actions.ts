"use server";

import { refresh } from "next/cache";
import { copy } from "@/lib/copy";
import { parseJoinRequest, parsePhone } from "@/lib/domain/account";
import { NICKNAME_MAX } from "@/lib/domain/players";
import { pushConfigured, sendPushes } from "@/lib/push";
import { getViewer } from "@/lib/supabase/auth";
import { clearJoinPhotos } from "@/lib/supabase/join-photos";
import { PHOTO_BUCKET } from "@/lib/supabase/photos";
import { createClient } from "@/lib/supabase/server";

export type AccountResult = { ok: boolean; message: string | null };

const UUID_RE = /^[0-9a-f-]{36}$/i;
const fail = (message: string = copy.common.genericError): AccountResult => ({ ok: false, message });

/** Ask to be linked to a player profile; an organizer confirms it. */
export async function requestLink(playerId: string): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  if (!UUID_RE.test(playerId)) return fail(copy.players.notFound);
  const db = await createClient();
  const { error } = await db.rpc("request_player_link", { p_player: playerId });
  if (error) return fail(error.code === "P0002" ? copy.account.playerTaken : copy.common.genericError);
  // A link request replaces an open join request; its photo goes with it.
  await clearJoinPhotos(db, viewer.userId).catch(() => undefined);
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

// ---------------------------------------------------------------
// Push notifications on this device (SPEC 4.17)
// ---------------------------------------------------------------

export type PushSubscriptionInput = { endpoint: string; keys: { p256dh: string; auth: string } };

function isSubscription(v: unknown): v is PushSubscriptionInput {
  const s = v as PushSubscriptionInput | null;
  return (
    typeof s?.endpoint === "string" &&
    s.endpoint.startsWith("https://") &&
    typeof s.keys?.p256dh === "string" &&
    typeof s.keys?.auth === "string"
  );
}

/** Saves this device's push subscription for the logged-in user. */
export async function savePushSubscription(sub: unknown): Promise<AccountResult> {
  if (!(await getViewer())) return fail(copy.account.loginNeeded);
  if (!isSubscription(sub)) return fail(copy.push.saveFailed);
  const db = await createClient();
  const { error } = await db.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
  });
  return error ? fail(copy.push.saveFailed) : { ok: true, message: null };
}

/** Forgets this device (the browser has already unsubscribed). */
export async function removePushSubscription(endpoint: string): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  const db = await createClient();
  const { error } = await db.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", viewer.userId);
  return error ? fail() : { ok: true, message: null };
}

/** A test notification to the user's own devices. */
export async function sendTestPush(): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  if (!pushConfigured()) return fail(copy.push.notConfigured);
  const db = await createClient();
  const { data, error } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", viewer.userId);
  if (error || !data.length) return fail(copy.push.testFailed);
  const sent = await sendPushes(
    db,
    data.map((s) => ({ playerId: viewer.userId, ...s })),
    () => ({ title: copy.push.testTitle, body: copy.push.testBody, url: "/me", tag: "test" }),
  );
  return sent > 0 ? { ok: true, message: copy.push.testSent } : fail(copy.push.testFailed);
}

/** Links the logged-in user to the player of an invite code (no approval needed). */
export async function redeemInvite(code: string): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  const db = await createClient();
  const { error } = await db.rpc("redeem_player_invite", { p_code: String(code ?? "") });
  if (error) {
    if (error.code === "P0001") return fail(copy.invites.alreadyLinked);
    return fail(error.code === "P0002" ? copy.invites.badCode : copy.common.genericError);
  }
  await clearJoinPhotos(db, viewer.userId).catch(() => undefined);
  refresh();
  return { ok: true, message: null };
}

export type JoinRequestInput = { fullName: string; nickname: string; phone: string; photoPath: string | null };

/** "I'm new — request to join": sends name, nickname, phone and photo for an organizer to approve. */
export async function requestToJoin(input: JoinRequestInput): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  const parsed = parseJoinRequest(input);
  if (!parsed.ok) return fail(copy.join.errors[parsed.error]);
  const photo = input.photoPath && input.photoPath.startsWith(`${viewer.userId}/`) ? input.photoPath : null;
  const db = await createClient();
  const { error } = await db.rpc("request_to_join", {
    p_name: parsed.value.fullName,
    p_nickname: parsed.value.nickname,
    p_phone: parsed.value.phone,
    p_photo: photo,
  });
  if (error) return fail(error.code === "P0001" ? copy.account.alreadyLinked : copy.common.genericError);
  await clearJoinPhotos(db, viewer.userId, photo).catch(() => undefined);
  refresh();
  return { ok: true, message: null };
}

/** Withdraw the viewer's own join request; its photos go too. */
export async function cancelJoinRequest(): Promise<AccountResult> {
  const viewer = await getViewer();
  if (!viewer) return fail(copy.account.loginNeeded);
  const db = await createClient();
  const { error } = await db.rpc("cancel_join_request");
  if (error) return fail();
  await clearJoinPhotos(db, viewer.userId).catch(() => undefined);
  refresh();
  return { ok: true, message: null };
}

/** The linked player's own phone (empty removes it). */
export async function setMyPhone(phone: string): Promise<AccountResult> {
  if (!(await getViewer())) return fail(copy.account.loginNeeded);
  const parsed = parsePhone(phone);
  if (!parsed.ok) return fail(copy.join.errors.phoneFormat);
  const db = await createClient();
  const { error } = await db.rpc("set_my_phone", { p_phone: parsed.value ?? "" });
  if (error) return fail(error.code === "22023" ? copy.join.errors.phoneFormat : copy.common.genericError);
  refresh();
  return { ok: true, message: null };
}
