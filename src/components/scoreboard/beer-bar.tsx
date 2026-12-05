"use client";

import { useMemo, useState } from "react";
import { copy } from "@/lib/copy";
import { createClient } from "@/lib/supabase/client";

export type BeerSide = { playerId: string; name: string; enabled: boolean; count: number };

const btn =
  "flex min-h-14 items-center justify-center rounded-xl border text-lg font-bold select-none disabled:opacity-40";

/**
 * 🍺 counter per player for the day (opted-in players only). Optimistic: the count changes
 * at once and goes back if saving fails.
 */
export function BeerBar({ tournamentId, sides }: { tournamentId: string; sides: [BeerSide, BeerSide] }) {
  const db = useMemo(() => createClient(), []);
  const [counts, setCounts] = useState<[number, number]>([sides[0].count, sides[1].count]);
  const [error, setError] = useState<string | null>(null);
  if (!sides[0].enabled && !sides[1].enabled) return null;

  function change(side: 0 | 1, delta: 1 | -1) {
    setError(null);
    const bump = (d: number) =>
      setCounts((c) => (side === 0 ? [Math.max(0, c[0] + d), c[1]] : [c[0], Math.max(0, c[1] + d)]));
    bump(delta);
    const playerId = sides[side].playerId;
    const request =
      delta === 1
        ? db.from("beers").insert({ tournament_id: tournamentId, player_id: playerId })
        : db.rpc("remove_beer", { p_tournament: tournamentId, p_player: playerId });
    void request.then(({ error: e }) => {
      if (e) {
        bump(-delta);
        setError(copy.beers.saveError);
      }
    });
  }

  return (
    <div className="space-y-1">
      <div role="group" aria-label={copy.beers.label} className="grid grid-cols-2 gap-2 sm:gap-3">
        {([0, 1] as const).map((side) =>
          sides[side].enabled ? (
            <div key={side} className="flex gap-1.5">
              <button
                type="button"
                className={`${btn} w-14 shrink-0 border-line bg-surface-2 text-muted active:bg-line`}
                disabled={counts[side] === 0}
                onClick={() => change(side, -1)}
                aria-label={copy.beers.remove(sides[side].name)}
              >
                −
              </button>
              <button
                type="button"
                className={`${btn} flex-1 gap-2 border-gold/50 bg-gold/10 active:bg-gold/25`}
                onClick={() => change(side, 1)}
                aria-label={copy.beers.add(sides[side].name, counts[side])}
              >
                <span aria-hidden>🍺</span>
                <span className="num">{counts[side]}</span>
              </button>
            </div>
          ) : (
            <div key={side} />
          ),
        )}
      </div>
      {error && (
        <p className="text-sm text-alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
