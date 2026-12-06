"use server";

import { refresh } from "next/cache";
import { copy } from "@/lib/copy";
import { NotOrganizerError, requireOrganizer } from "@/lib/supabase/auth";
import { JOIN_PHOTO_BUCKET, PHOTO_BUCKET } from "@/lib/supabase/photos";
import { createClient } from "@/lib/supabase/server";

export type LeagueResult = { ok: boolean; message: string | null };

const UUID_RE = /^[0-9a-f-]{36}$/i;
type Db = Awaited<ReturnType<typeof createClient>>;

function failure(error: unknown): LeagueResult {
  if (error instanceof NotOrganizerError) return { ok: false, message: copy.common.notAllowed };
  return { ok: false, message: copy.common.genericError };
}

function rpcMessage(code: string | undefined): string {
  if (code === "23505") return copy.league.nameTaken;
  if (code === "P0001") return copy.league.alreadyLinked;
  if (code === "22023") return copy.join.errors.nameLength;
  return copy.common.genericError;
}

async function requestPhoto(db: Db, userId: string): Promise<string | null> {
  const { data } = await db.from("join_requests").select("photo_path").eq("user_id", userId).maybeSingle();
  return data?.photo_path ?? null;
}

/** Copies the private request photo into the player's public folder; never fails the approval. */
async function movePhoto(db: Db, from: string, playerId: string, onlyIfEmpty: boolean): Promise<void> {
  try {
    if (onlyIfEmpty) {
      const { data } = await db.from("players").select("photo_path").eq("id", playerId).single();
      if (data?.photo_path) return;
    }
    const file = await db.storage.from(JOIN_PHOTO_BUCKET).download(from);
    if (file.error || !file.data) return;
    const ext = from.endsWith(".jpg") ? "jpg" : "webp";
    const target = `${playerId}/${Date.now()}.${ext}`;
    const up = await db.storage
      .from(PHOTO_BUCKET)
      .upload(target, file.data, { contentType: file.data.type || `image/${ext === "jpg" ? "jpeg" : "webp"}`, cacheControl: "31536000" });
    if (up.error) return;
    await db.from("players").update({ photo_path: target }).eq("id", playerId);
  } catch {
    // The player exists and is linked; a missing photo can be added later.
  }
}

async function dropPhoto(db: Db, path: string | null): Promise<void> {
  if (path) await db.storage.from(JOIN_PHOTO_BUCKET).remove([path]);
}

/** Creates a new player from the request and links the person (name may be corrected). */
export async function approveJoin(userId: string, name: string): Promise<LeagueResult> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(userId)) return { ok: false, message: copy.common.genericError };
    const db = await createClient();
    const photo = await requestPhoto(db, userId);
    const { data: playerId, error } = await db.rpc("approve_join_request", { p_user: userId, p_name: name.trim() });
    if (error || !playerId) return { ok: false, message: rpcMessage(error?.code) };
    if (photo) await movePhoto(db, photo, playerId, false);
    await dropPhoto(db, photo);
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

/** The person is already in the list: link them to that player. */
export async function linkJoin(userId: string, playerId: string): Promise<LeagueResult> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(userId) || !UUID_RE.test(playerId)) return { ok: false, message: copy.common.genericError };
    const db = await createClient();
    const photo = await requestPhoto(db, userId);
    const { error } = await db.rpc("link_join_request", { p_user: userId, p_player: playerId });
    if (error) return { ok: false, message: rpcMessage(error.code) };
    if (photo) await movePhoto(db, photo, playerId, true);
    await dropPhoto(db, photo);
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}

export async function rejectJoin(userId: string): Promise<LeagueResult> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(userId)) return { ok: false, message: copy.common.genericError };
    const db = await createClient();
    const photo = await requestPhoto(db, userId);
    const { error } = await db.rpc("reject_join_request", { p_user: userId });
    if (error) return { ok: false, message: copy.common.genericError };
    await dropPhoto(db, photo);
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}
