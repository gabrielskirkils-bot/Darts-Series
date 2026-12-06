"use client";

import { useState, useTransition } from "react";
import { alertError, btnPrimary, btnSecondary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { approveLink, rejectLink } from "@/app/players/actions";

type Request = { userId: string; email: string | null; playerName: string };

/** Organizers: approve or reject users who say they're a player (SPEC 4.15). */
export function LinkRequests({ requests }: { requests: Request[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (requests.length === 0) return null;

  function run(fn: () => Promise<{ ok: boolean; message: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <section aria-labelledby="link-requests" className={`${card} space-y-3 border-gold/50`}>
      <h2 id="link-requests" className="font-display text-xl font-bold uppercase">
        {copy.account.requestsTitle} ({requests.length})
      </h2>
      <ul className="divide-y divide-line">
        {requests.map((r) => (
          <li key={r.userId} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{copy.account.requestLine(r.email ?? copy.account.unknownEmail, r.playerName)}</span>
            <span className="flex gap-2">
              <button type="button" className={btnPrimary} disabled={pending} onClick={() => run(() => approveLink(r.userId))}>
                {copy.account.approve}
              </button>
              <button type="button" className={btnSecondary} disabled={pending} onClick={() => run(() => rejectLink(r.userId))}>
                {copy.account.reject}
              </button>
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
