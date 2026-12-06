"use client";

import { useActionState, useState, useTransition } from "react";
import {
  alertError,
  alertOk,
  btnPrimary,
  btnSecondary,
  input,
  label,
} from "@/components/ui";
import { copy } from "@/lib/copy";
import { NICKNAME_MAX } from "@/lib/domain/players";
import {
  cancelRequest,
  requestLink,
  updateMyProfile,
  type AccountResult,
} from "./actions";

/** Pick your own player profile and ask an organizer to confirm it. */
export function ClaimForm({
  players,
}: {
  players: { id: string; name: string }[];
}) {
  const [playerId, setPlayerId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (players.length === 0)
    return <p className="text-muted">{copy.account.noneAvailable}</p>;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!playerId) return;
        setError(null);
        startTransition(async () => {
          const result = await requestLink(playerId);
          if (!result.ok) setError(result.message);
        });
      }}
    >
      <div>
        <label htmlFor="claim-player" className={label}>
          {copy.account.whoAreYou}
        </label>
        <select
          id="claim-player"
          required
          className={`${input} min-h-12`}
          value={playerId}
          onChange={(e) => setPlayerId(e.target.value)}
          aria-describedby="claim-hint"
        >
          <option value="">{copy.account.choose}</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <p id="claim-hint" className="mt-1 text-sm text-muted">
          {copy.account.whoHint}
        </p>
      </div>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className={btnPrimary}
        disabled={pending || !playerId}
      >
        {pending ? copy.account.requesting : copy.account.request}
      </button>
    </form>
  );
}

/** The open request, with a way to take it back. */
export function PendingRequest({ playerName }: { playerName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-3">
      <p
        className="rounded-lg border border-gold/50 bg-gold/10 p-3"
        role="status"
      >
        {copy.account.pending(playerName)}
      </p>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className={btnSecondary}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await cancelRequest();
            if (!result.ok) setError(result.message);
          })
        }
      >
        {copy.account.cancelRequest}
      </button>
    </div>
  );
}

const initial: AccountResult = { ok: false, message: null };

/** Nickname and beer opt-in for the linked player. */
export function ProfileForm({
  nickname,
  beerPublic,
}: {
  nickname: string | null;
  beerPublic: boolean;
}) {
  const [state, action, pending] = useActionState(updateMyProfile, initial);
  const [nick, setNick] = useState(nickname ?? "");
  const [beer, setBeer] = useState(beerPublic);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="my-nickname" className={label}>
          {copy.account.nickname}{" "}
          <span className="font-normal">({copy.players.optional})</span>
        </label>
        <input
          id="my-nickname"
          name="nickname"
          maxLength={NICKNAME_MAX}
          autoComplete="off"
          className={input}
          value={nick}
          onChange={(e) => setNick(e.target.value)}
        />
      </div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="beer"
          checked={beer}
          onChange={(e) => setBeer(e.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-gold"
          aria-describedby="my-beer-hint"
        />
        <span>
          <span className="font-semibold">{copy.account.beerLabel}</span>
          <span id="my-beer-hint" className="block text-sm text-muted">
            {copy.account.beerHint}
          </span>
        </span>
      </label>
      {state.message && (
        <p
          className={state.ok ? alertOk : alertError}
          role={state.ok ? "status" : "alert"}
        >
          {state.message}
        </p>
      )}
      <button type="submit" className={btnPrimary} disabled={pending}>
        {pending ? copy.common.saving : copy.common.save}
      </button>
    </form>
  );
}
