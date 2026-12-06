// Push notifications (SPEC 4.17): who to tell, and when. Pure; sending lives in the server.

import { zonedToUtc } from "./events";
import { boardAssignments, type QueueMatch } from "./queue";

export type PushKind = "starting" | "up_next" | "results" | "reminder";

/** What the service worker shows. `tag` replaces an older notification of the same kind. */
export type PushPayload = { title: string; body: string; url: string; tag: string };

/**
 * "You're up next on Board N": when the first leg of `matchId` ends, the match its board will
 * most likely play next. Treats `matchId` as finished (its players free again) and asks the
 * board queue what that board would get; free boards with a lower number keep their own pick.
 * Null if the match isn't live on a board or nothing can follow it yet.
 */
export function upNextAfterFirstLeg<T extends QueueMatch>(
  matches: readonly T[],
  boards: number,
  matchId: string,
): { board: number; match: T } | null {
  const current = matches.find((m) => m.id === matchId);
  if (!current || current.status !== "live" || current.board === null) return null;
  const board = current.board;
  const assumed = matches.map((m) => (m.id === matchId ? { ...m, status: "done" as const } : m));
  const next = boardAssignments(assumed, boards).find((b) => b.board === board)?.next ?? null;
  return next ? { board, match: next } : null;
}

/**
 * The calendar day after `now` in `timeZone`, as a UTC range [from, to). The daily job
 * reminds players about events starting in it.
 */
export function tomorrowRange(now: Date, timeZone: string): { from: string; to: string } {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const day = (offset: number) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
  return { from: zonedToUtc(day(1), "00:00", timeZone)!, to: zonedToUtc(day(2), "00:00", timeZone)! };
}

/** Both players of a match, skipping empty slots. */
export function matchPlayers(m: { p1: string | null; p2: string | null }): string[] {
  return [m.p1, m.p2].filter((p): p is string => p !== null);
}
