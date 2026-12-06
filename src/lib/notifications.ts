import "server-only";
// Which push goes to whom (SPEC 4.17). Called by Server Actions after the change is saved;
// never throws, so a notification problem can't undo or block scoring.

import { copy } from "@/lib/copy";
import { matchPlayers, upNextAfterFirstLeg } from "@/lib/domain/notify";
import { notifyPlayers, pushConfigured } from "@/lib/push";
import type { Db } from "@/lib/supabase/client";
import type { TournamentDetail } from "@/lib/supabase/tournaments";

type T = Pick<TournamentDetail, "id" | "name" | "boards" | "entrants" | "matches">;

const nameOf = (t: T, id: string | null) => t.entrants.find((e) => e.playerId === id)?.name ?? "";
const opponent = (m: { p1: string | null; p2: string | null }, me: string) => (m.p1 === me ? m.p2 : m.p1);

async function safely(work: () => Promise<unknown>) {
  if (!pushConfigured()) return;
  try {
    await work();
  } catch {
    // Notifications are best effort.
  }
}

/** "You're on Board N": both players of a match that was just put live. */
export async function notifyMatchStarting(db: Db, t: T, matchId: string, board: number) {
  await safely(async () => {
    const m = t.matches.find((x) => x.id === matchId);
    if (!m) return;
    await notifyPlayers(db, "starting", matchId, matchPlayers(m), (pid) => ({
      title: copy.push.startingTitle(board),
      body: copy.push.startingBody(nameOf(t, opponent(m, pid))),
      url: `/t/${t.id}`,
      tag: `match-${matchId}`,
    }));
  });
}

/** "You're up next on Board N": after the first leg of `matchId`, the match that board plays next. */
export async function notifyUpNext(db: Db, t: T, matchId: string) {
  await safely(async () => {
    const next = upNextAfterFirstLeg(t.matches, t.boards, matchId);
    if (!next) return;
    await notifyPlayers(db, "up_next", next.match.id, matchPlayers(next.match), (pid) => ({
      title: copy.push.upNextTitle(next.board),
      body: copy.push.upNextBody(nameOf(t, opponent(next.match, pid))),
      url: `/t/${t.id}`,
      tag: `match-${next.match.id}`,
    }));
  });
}

/** "Results are in": every entrant of a finished tournament, with their place and points. */
export async function notifyResults(db: Db, t: T, results: readonly { playerId: string; place: number; points: number }[]) {
  await safely(async () => {
    const byPlayer = new Map(results.map((r) => [r.playerId, r]));
    await notifyPlayers(
      db,
      "results",
      t.id,
      results.map((r) => r.playerId),
      (pid) => {
        const r = byPlayer.get(pid);
        return r
          ? {
              title: copy.push.resultsTitle(t.name),
              body: copy.push.resultsBody(r.place, r.points),
              url: `/t/${t.id}`,
              tag: `results-${t.id}`,
            }
          : null;
      },
    );
  });
}
