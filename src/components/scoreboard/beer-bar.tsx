"use client";

import { useMemo, useState } from "react";
import { copy } from "@/lib/copy";
import { createClient } from "@/lib/supabase/client";

export type BeerSide = { playerId: string; name: string; enabled: boolean; count: number };

const btn =
  "flex min-h-14 items-center justify-center rounded-xl border text-lg font-bold select-none disabled:opacity-40";

/**
 * 🍺 counter for one player for the day (opted-in players only). Optimistic: the count
 * changes at once and goes back if saving fails. Organizers, or the player themself.
 */
export function BeerCounter({
  tournamentId,
  playerId,
  name,
  initial,
}: {
  tournamentId: string;
  playerId: string;
  name: string;
  initial: number;
}) {
  const db = useMemo(() => createClient(), []);
  const [count, setCount] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  function change(delta: 1 | -1) {
    setError(null);
    setCount((c) => Math.max(0, c + delta));
    const request =
      delta === 1
        ? db.from("beers").insert({ tournament_id: tournamentId, player_id: playerId })
        : db.rpc("remove_beer", { p_tournament: tournamentId, p_player: playerId });
    void request.then(({ error: e }) => {
      if (e) {
        setCount((c) => Math.max(0, c - delta));
        setError(copy.beers.saveError);
      }
    });
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-1.5">
        <button
          type="button"
          className={`${btn} w-14 shrink-0 border-line bg-surface-2 text-muted active:bg-line`}
          disabled={count === 0}
          onClick={() => change(-1)}
          aria-label={copy.beers.remove(name)}
        >
          −
        </button>
        <button
          type="button"
          className={`${btn} flex-1 gap-2 border-gold/50 bg-gold/10 active:bg-gold/25`}
          onClick={() => change(1)}
          aria-label={copy.beers.add(name, count)}
        >
          <span aria-hidden>🍺</span>
          <span className="num">{count}</span>
        </button>
      </div>
      {error && (
        <p className="text-sm text-alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Counters under both scoreboard panels; a side without the tracker stays empty. */
export function BeerBar({ tournamentId, sides }: { tournamentId: string; sides: [BeerSide, BeerSide] }) {
  if (!sides[0].enabled && !sides[1].enabled) return null;
  return (
    <div role="group" aria-label={copy.beers.label} className="grid grid-cols-2 gap-2 sm:gap-3">
      {sides.map((s) =>
        s.enabled ? (
          <BeerCounter key={s.playerId} tournamentId={tournamentId} playerId={s.playerId} name={s.name} initial={s.count} />
        ) : (
          <div key={s.playerId} />
        ),
      )}
    </div>
  );
}
