"use server";

import { refresh } from "next/cache";
import { copy } from "@/lib/copy";
import { NotOrganizerError, requireOrganizer } from "@/lib/supabase/auth";
import { settleRequestPhoto } from "@/lib/join-photos";
import { photoStore } from "@/lib/supabase/join-photos";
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

/** Creates a new player from the request and links the person (name may be corrected). */
export async function approveJoin(userId: string, name: string): Promise<LeagueResult> {
  try {
    await requireOrganizer();
    if (!UUID_RE.test(userId)) return { ok: false, message: copy.common.genericError };
    const db = await createClient();
    const photo = await requestPhoto(db, userId);
    const { data: playerId, error } = await db.rpc("approve_join_request", { p_user: userId, p_name: name.trim() });
    if (error || !playerId) return { ok: false, message: rpcMessage(error?.code) };
    if (photo) await settleRequestPhoto(photoStore(db), photo, playerId, { onlyIfEmpty: false, nowMs: Date.now() });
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
    if (photo) await settleRequestPhoto(photoStore(db), photo, playerId, { onlyIfEmpty: true, nowMs: Date.now() });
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
    if (photo) await photoStore(db).remove([photo]);
    refresh();
    return { ok: true, message: null };
  } catch (error) {
    return failure(error);
  }
}
