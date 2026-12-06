"use client";

import { useState, useTransition } from "react";
import { alertError, btnSecondary, input, label } from "@/components/ui";
import { copy } from "@/lib/copy";

type Result = { ok: boolean; message: string | null };

/** A private phone number with Save (the player's own, or any player's for organizers). */
export function PhoneField({
  id,
  title,
  hint,
  initial,
  save,
}: {
  id: string;
  title: string;
  hint: string;
  initial: string | null;
  save: (phone: string) => Promise<Result>;
}) {
  const [phone, setPhone] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setSaved(false);
        startTransition(async () => {
          const result = await save(phone);
          if (result.ok) setSaved(true);
          else setError(result.message);
        });
      }}
    >
      <label htmlFor={id} className={label}>
        {title}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="off"
          maxLength={20}
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setSaved(false);
          }}
          aria-describedby={`${id}-hint`}
          className={`${input} flex-1`}
        />
        <button
          type="submit"
          className={`${btnSecondary} min-h-12`}
          disabled={pending}
        >
          {saved ? copy.join.saved : copy.join.save}
        </button>
      </div>
      <p id={`${id}-hint`} className="text-sm text-muted">
        {hint}
      </p>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
