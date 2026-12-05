"use client";

import { useState, useTransition } from "react";
import { alertError, btnPrimary, btnSecondary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { startMatch } from "../actions";

export type QueueCard = {
  id: string;
  label: string;
  p1: string;
  p2: string;
  format: string;
  playable: boolean;
};

/** No live match on this board: the next match plus other waiting ones ("Play here"). */
export function BoardQueue({
  board,
  next,
  others,
  empty,
}: {
  board: number;
  next: QueueCard | null;
  others: QueueCard[];
  empty: string;
}) {
  return (
    <div className="space-y-6">
      {next ? (
        <section aria-labelledby="next-match" className={`${card} space-y-4 border-gold/50`}>
          <h2 id="next-match" className="text-sm font-semibold tracking-wide text-gold uppercase">
            {copy.board.nextMatch}
          </h2>
          <MatchStarter match={next} board={board} big />
        </section>
      ) : (
        <p className="text-muted">{empty}</p>
      )}

      {others.length > 0 && (
        <section aria-labelledby="other-waiting" className="space-y-2">
          <h2 id="other-waiting" className="font-display text-2xl font-bold uppercase">
            {copy.board.otherWaiting}
          </h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {others.map((m) => (
              <li key={m.id} className={card}>
                <MatchStarter match={m} board={board} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function MatchStarter({ match, board, big = false }: { match: QueueCard; board: number; big?: boolean }) {
  const [choosing, setChoosing] = useState(big);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function start(first: 0 | 1) {
    setError(null);
    startTransition(async () => {
      const result = await startMatch(match.id, board, first);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted">
          {match.label} · {match.format}
        </p>
        <p className={`font-semibold ${big ? "text-2xl sm:text-3xl" : "text-lg"}`}>
          {match.p1} <span className="text-muted">v</span> {match.p2}
        </p>
        {!match.playable && <p className="text-sm text-gold">{copy.board.playersBusy}</p>}
      </div>

      {choosing && match.playable ? (
        <div className="space-y-3">
          <FirstThrowerPicker p1={match.p1} p2={match.p2} pending={pending} onStart={start} />
          {!big && (
            <button type="button" className={btnSecondary} onClick={() => setChoosing(false)}>
              {copy.common.cancel}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          className={`${btnSecondary} min-h-14`}
          disabled={!match.playable}
          onClick={() => setChoosing(true)}
        >
          {copy.board.playHere}
        </button>
      )}

      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type Method = "bull" | "coin";
type Toss = { state: "idle" } | { state: "tossing" } | { state: "done"; winner: 0 | 1 };

const TOSS_MS = 900;

/** Bull-up (tap whoever was closest) or an on-screen coin toss, then start the match. */
function FirstThrowerPicker({
  p1,
  p2,
  pending,
  onStart,
}: {
  p1: string;
  p2: string;
  pending: boolean;
  onStart: (first: 0 | 1) => void;
}) {
  const [method, setMethod] = useState<Method>("bull");
  const [toss, setToss] = useState<Toss>({ state: "idle" });
  const names = [p1, p2] as const;

  function tossCoin() {
    const winner = (crypto.getRandomValues(new Uint8Array(1))[0]! & 1) as 0 | 1;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return setToss({ state: "done", winner });
    setToss({ state: "tossing" });
    setTimeout(() => setToss({ state: "done", winner }), TOSS_MS);
  }

  const startButton = (side: 0 | 1, primary: boolean) => (
    <button
      key={side}
      type="button"
      className={`${primary ? btnPrimary : btnSecondary} min-h-14 text-lg`}
      disabled={pending}
      onClick={() => onStart(side)}
    >
      {pending ? copy.board.starting : copy.board.throwsFirst(names[side])}
    </button>
  );

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label={copy.board.startMethod} className="grid grid-cols-2 gap-1 rounded-lg bg-bg p-1">
        {(["bull", "coin"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={method === m}
            className={`min-h-11 rounded-md px-3 font-semibold transition-colors ${
              method === m ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
            }`}
            onClick={() => {
              setMethod(m);
              setToss({ state: "idle" });
            }}
          >
            {copy.board.methods[m]}
          </button>
        ))}
      </div>

      {method === "bull" ? (
        <>
          <p className="text-sm font-medium">{copy.board.whoStarts}</p>
          <div className="grid gap-2 sm:grid-cols-2">{([0, 1] as const).map((side) => startButton(side, true))}</div>
        </>
      ) : toss.state !== "done" ? (
        <button
          type="button"
          className={`${btnPrimary} min-h-14 w-full text-lg`}
          disabled={toss.state === "tossing"}
          onClick={tossCoin}
        >
          <span aria-hidden className={`inline-block ${toss.state === "tossing" ? "coin-spin" : ""}`}>
            🪙
          </span>
          {toss.state === "tossing" ? copy.board.tossing : copy.board.tossCoin}
        </button>
      ) : (
        <>
          <div role="status" className="rounded-lg border border-gold/60 bg-gold/10 p-3 text-center">
            <p className="font-display text-2xl uppercase">{copy.board.wonToss(names[toss.winner])}</p>
            <p className="text-sm text-muted">{copy.board.tossHint}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {startButton(toss.winner, true)}
            {startButton(toss.winner === 0 ? 1 : 0, false)}
          </div>
        </>
      )}
    </div>
  );
}
