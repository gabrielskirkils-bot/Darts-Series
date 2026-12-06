"use client";

import { useState, useTransition } from "react";
import { alertError, btnGhost, btnPrimary, input, label } from "@/components/ui";
import { copy } from "@/lib/copy";
import { addOrganizer, removeOrganizer } from "./settings-actions";

export type OrganizerRow = { email: string; loggedIn: boolean; isMe: boolean };

/** Settings → Organizers: add by email, remove anyone but yourself. */
export function Organizers({ organizers }: { organizers: OrganizerRow[] }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: boolean; message: string | null }>, onOk?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) onOk?.();
      else setError(result.message);
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{copy.organizers.intro}</p>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
        {organizers.map((o) => (
          <li key={o.email} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="min-w-0 flex-1 break-all">
              <span className="font-semibold">{o.email}</span>
              {o.isMe && <span className="ml-2 text-sm text-gold">({copy.organizers.you})</span>}
              <span className={`block text-sm ${o.loggedIn ? "text-win" : "text-muted"}`}>
                {o.loggedIn ? copy.organizers.active : copy.organizers.waiting}
              </span>
            </span>
            {!o.isMe && (
              <button
                type="button"
                className={btnGhost}
                disabled={pending}
                onClick={() => {
                  if (confirm(copy.organizers.removeConfirm(o.email))) run(() => removeOrganizer(o.email));
                }}
              >
                {copy.organizers.remove}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addOrganizer(email), () => setEmail(""));
        }}
      >
        <div className="min-w-56 flex-1">
          <label htmlFor="org-email" className={label}>
            {copy.organizers.email}
          </label>
          <input
            id="org-email"
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </div>
        <button type="submit" className={btnPrimary} disabled={pending || !email.trim()}>
          {pending ? copy.organizers.adding : copy.organizers.add}
        </button>
      </form>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
