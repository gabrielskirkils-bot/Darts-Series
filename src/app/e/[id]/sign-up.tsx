"use client";

import { useState, useTransition } from "react";
import { alertError, btnPrimary, btnSecondary } from "@/components/ui";
import { copy } from "@/lib/copy";
import { PAYMENTS, type Payment, type Registration } from "@/lib/domain/events";
import { registerMe, unregisterMe } from "../actions";

/** Cash / Card as two big radio buttons. */
export function PaymentPicker({
  name,
  value,
  onChange,
  legend,
}: {
  name: string;
  value: Payment;
  onChange: (p: Payment) => void;
  legend: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-muted">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {PAYMENTS.map((p) => (
          <label
            key={p}
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-bg px-3 font-semibold has-checked:border-gold has-checked:bg-gold/15 has-focus-visible:ring-2 has-focus-visible:ring-gold"
          >
            <input
              type="radio"
              name={name}
              value={p}
              checked={value === p}
              onChange={() => onChange(p)}
              className="sr-only"
            />
            <span aria-hidden>{p === "cash" ? "💶" : "💳"}</span>
            {copy.events.payments[p]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** "I'm in" for the logged-in, linked player: payment, +1, change or withdraw. */
export function SignUp({ eventId, mine, open }: { eventId: string; mine: Registration | null; open: boolean }) {
  const [payment, setPayment] = useState<Payment>(mine?.payment ?? "cash");
  const [plusOne, setPlusOne] = useState(mine?.plusOne ?? false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const changed = mine && (mine.payment !== payment || mine.plusOne !== plusOne);

  function run(action: () => Promise<{ ok: boolean; message: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message);
    });
  }

  if (!open && !mine) return <p className="text-muted">{copy.events.closedHint}</p>;

  return (
    <div className="space-y-4">
      {mine && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-win/60 bg-win/10 p-3" role="status">
          <div>
            <p className="font-display text-xl uppercase">{copy.events.youreIn}</p>
            <p className="text-sm text-muted">{copy.events.youreInHint}</p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-semibold ${mine.paid ? "bg-win text-bg" : "border border-line text-muted"}`}
          >
            {mine.paid ? copy.events.paidBadge : copy.events.unpaidBadge}
          </span>
        </div>
      )}

      {open && (
        <>
          <PaymentPicker name="my-payment" value={payment} onChange={setPayment} legend={copy.events.payWith} />
          <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-line bg-bg p-3">
            <input
              type="checkbox"
              checked={plusOne}
              onChange={(e) => setPlusOne(e.target.checked)}
              className="mt-0.5 size-6 shrink-0 accent-gold"
            />
            <span>
              <span className="block font-semibold">{copy.events.bringingGuest}</span>
              <span className="block text-sm text-muted">{copy.events.bringingGuestHint}</span>
            </span>
          </label>
        </>
      )}

      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {!mine && (
          <button
            type="button"
            className={`${btnPrimary} min-h-14 flex-1 text-lg`}
            disabled={pending}
            onClick={() => run(() => registerMe(eventId, payment, plusOne))}
          >
            {pending ? copy.events.joining : `🎯 ${copy.events.imIn}`}
          </button>
        )}
        {mine && open && changed && (
          <button
            type="button"
            className={btnPrimary}
            disabled={pending}
            onClick={() => run(() => registerMe(eventId, payment, plusOne))}
          >
            {pending ? copy.common.saving : copy.events.saveChanges}
          </button>
        )}
        {mine && open && !mine.paid && (
          <button
            type="button"
            className={btnSecondary}
            disabled={pending}
            onClick={() => run(() => unregisterMe(eventId))}
          >
            {pending ? copy.events.withdrawing : copy.events.withdraw}
          </button>
        )}
      </div>
    </div>
  );
}
