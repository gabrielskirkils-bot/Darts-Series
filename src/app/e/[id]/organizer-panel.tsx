"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { alertError, btnDanger, btnGhost, btnPrimary, btnSecondary, input } from "@/components/ui";
import { copy } from "@/lib/copy";
import { PAYMENTS, type Payment, type Registration, type RegistrationSummary } from "@/lib/domain/events";
import {
  addRegistration,
  deleteEvent,
  removeRegistration,
  setRegistrationOpen,
  updateRegistration,
  type EventActionState,
} from "../actions";
import { PaymentPicker } from "./sign-up";

type PlayerRef = { id: string; name: string; photoPath: string | null };

function useAction() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<EventActionState>, onFail?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(result.message);
        onFail?.();
      }
    });
  };
  return { error, pending, run };
}

/** Totals strip: players, guests, cash/card and who still has to pay. */
export function SummaryStrip({ summary }: { summary: RegistrationSummary }) {
  const s = copy.events.summary;
  const items: [string, number, string?][] = [
    [s.players, summary.players],
    [s.guests, summary.plusOnes],
    [s.cash, summary.cash],
    [s.card, summary.card],
    [s.paid, summary.paid, "text-win"],
    [s.unpaid, summary.unpaid, summary.unpaid ? "text-gold" : undefined],
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {items.map(([label, value, tone]) => (
        <div key={label} className="rounded-lg border border-line bg-bg px-2 py-2 text-center">
          <dt className="text-xs text-muted uppercase">{label}</dt>
          <dd className={`num font-display text-2xl ${tone ?? ""}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One person on the list: paid tick (optimistic), cash/card, +1, remove. */
function RegistrationRow({
  eventId,
  reg,
  player,
  index,
}: {
  eventId: string;
  reg: Registration;
  player: PlayerRef;
  index: number;
}) {
  const [paid, setPaid] = useState(reg.paid);
  const { error, pending, run } = useAction();

  return (
    <li className="space-y-2 px-3 py-3 sm:px-4">
      <div className="flex items-center gap-3">
        <span className="num w-6 shrink-0 text-right text-sm text-muted">{index + 1}</span>
        <Avatar name={player.name} path={player.photoPath} size={36} />
        <span className="min-w-0 flex-1">
          <Link href={`/players/${player.id}`} className="line-clamp-2 font-semibold break-words hover:underline">
            {player.name}
          </Link>
          <span className="text-sm text-muted">
            {copy.events.payments[reg.payment]}
            {reg.plusOne && ` · ${copy.events.plusOne}`}
          </span>
        </span>
        <label
          className={`flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 font-semibold ${
            paid ? "border-win bg-win/15 text-win" : "border-line bg-bg text-muted"
          }`}
        >
          <input
            type="checkbox"
            checked={paid}
            onChange={(e) => {
              const next = e.target.checked;
              setPaid(next);
              run(() => updateRegistration(eventId, reg.playerId, { paid: next }), () => setPaid(!next));
            }}
            className="size-5 accent-win"
            aria-label={copy.events.paidToggle(player.name)}
          />
          <span aria-hidden>{copy.events.summary.paid}</span>
        </label>
      </div>
      <details className="ml-9 text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer items-center text-muted hover:text-ink">
          {copy.events.edit}
        </summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="flex gap-1" role="group" aria-label={copy.events.paymentFor(player.name)}>
            {PAYMENTS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={reg.payment === p}
                disabled={pending}
                className={`${btnSecondary} aria-pressed:border-gold aria-pressed:bg-gold/15`}
                onClick={() => run(() => updateRegistration(eventId, reg.playerId, { payment: p }))}
              >
                {copy.events.payments[p]}
              </button>
            ))}
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-bg px-3">
            <input
              type="checkbox"
              defaultChecked={reg.plusOne}
              disabled={pending}
              onChange={(e) => run(() => updateRegistration(eventId, reg.playerId, { plusOne: e.target.checked }))}
              className="size-5 accent-gold"
            />
            {copy.events.guestFor(player.name)}
          </label>
          <button
            type="button"
            className={btnGhost}
            disabled={pending}
            onClick={() => {
              if (confirm(copy.events.removeConfirm(player.name))) run(() => removeRegistration(eventId, reg.playerId));
            }}
          >
            {copy.events.remove}
          </button>
        </div>
      </details>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

/** Organizer: add someone without an account. */
function AddPlayer({ eventId, players }: { eventId: string; players: PlayerRef[] }) {
  const [playerId, setPlayerId] = useState("");
  const [payment, setPayment] = useState<Payment>("cash");
  const [plusOne, setPlusOne] = useState(false);
  const { error, pending, run } = useAction();
  if (players.length === 0) return <p className="text-sm text-muted">{copy.events.everyoneIn}</p>;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!playerId) return;
        run(() => addRegistration(eventId, playerId, payment, plusOne));
        setPlayerId("");
        setPlusOne(false);
      }}
    >
      <h3 className="font-semibold">{copy.events.addPlayer}</h3>
      <select
        className={`${input} min-h-12`}
        value={playerId}
        onChange={(e) => setPlayerId(e.target.value)}
        aria-label={copy.events.choosePlayer}
      >
        <option value="">{copy.events.choosePlayer}</option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <PaymentPicker name="add-payment" value={payment} onChange={setPayment} legend={copy.events.payWith} />
      <label className="flex min-h-11 cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={plusOne}
          onChange={(e) => setPlusOne(e.target.checked)}
          className="size-5 accent-gold"
        />
        {copy.events.plusOne}
      </label>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={btnPrimary} disabled={pending || !playerId}>
        {copy.events.add}
      </button>
    </form>
  );
}

/** The organizer's view of the list, with the event's own controls. */
export function OrganizerPanel({
  eventId,
  open,
  tournamentId,
  registrations,
  summary,
  players,
  available,
}: {
  eventId: string;
  open: boolean;
  tournamentId: string | null;
  registrations: Registration[];
  summary: RegistrationSummary;
  players: Record<string, PlayerRef>;
  available: PlayerRef[];
}) {
  const { error, pending, run } = useAction();
  return (
    <div className="space-y-4">
      <SummaryStrip summary={summary} />

      {registrations.length === 0 ? (
        <p className="text-muted">{copy.events.nobodyYet}</p>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-bg/40">
          {registrations.map((r, i) => {
            const player = players[r.playerId];
            return player ? (
              <RegistrationRow key={`${r.playerId}-${r.paid}-${r.payment}-${r.plusOne}`} eventId={eventId} reg={r} player={player} index={i} />
            ) : null;
          })}
        </ol>
      )}

      {!tournamentId && (
        <div className="rounded-xl border border-line p-3 sm:p-4">
          <AddPlayer eventId={eventId} players={available} />
        </div>
      )}

      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {tournamentId ? (
          <Link href={`/t/${tournamentId}`} className={btnPrimary}>
            {copy.events.openTournament}
          </Link>
        ) : (
          registrations.length > 0 && (
            <Link href={`/tournaments/new?event=${eventId}`} className={btnPrimary} title={copy.events.createDrawHint}>
              🎯 {copy.events.createDraw}
            </Link>
          )
        )}
        {!tournamentId && (
          <button
            type="button"
            className={btnSecondary}
            disabled={pending}
            onClick={() => run(() => setRegistrationOpen(eventId, !open))}
          >
            {open ? copy.events.closeSignUp : copy.events.openSignUp}
          </button>
        )}
        <Link href={`/e/${eventId}/edit`} className={btnSecondary}>
          {copy.events.edit}
        </Link>
        <button
          type="button"
          className={btnDanger}
          disabled={pending}
          onClick={() => {
            if (confirm(copy.events.deleteConfirm)) run(() => deleteEvent(eventId));
          }}
        >
          {copy.events.delete}
        </button>
      </div>
    </div>
  );
}
