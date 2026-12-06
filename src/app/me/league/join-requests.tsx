"use client";

import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { alertError, btnPrimary, btnSecondary, card, input, label } from "@/components/ui";
import { copy } from "@/lib/copy";
import { approveJoin, linkJoin, rejectJoin } from "./actions";

export type JoinRequestView = {
  userId: string;
  fullName: string;
  nickname: string | null;
  phone: string | null;
  email: string | null;
  photoUrl: string | null;
  similar: { id: string; name: string }[];
};

/** Organizers: add a new player, link to an existing one, or reject. */
export function JoinRequests({ requests }: { requests: JoinRequestView[] }) {
  if (requests.length === 0) return null;
  return (
    <section aria-labelledby="join-requests" className={`${card} space-y-3 border-gold/50`}>
      <h2 id="join-requests" className="font-display text-xl font-bold uppercase">
        {copy.league.joinTitle} ({requests.length})
      </h2>
      <ul className="divide-y divide-line">
        {requests.map((r) => (
          <JoinRequestItem key={r.userId} r={r} />
        ))}
      </ul>
    </section>
  );
}

function JoinRequestItem({ r }: { r: JoinRequestView }) {
  const [name, setName] = useState(r.fullName);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ ok: boolean; message: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <li className="space-y-3 py-4">
      <div className="flex items-center gap-3">
        {r.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL of a private photo
          <img src={r.photoUrl} alt="" className="size-14 rounded-full object-cover" />
        ) : (
          <Avatar name={r.fullName} path={null} size={56} />
        )}
        <div className="min-w-0 text-sm">
          <p className="text-base font-semibold">
            {r.fullName}
            {r.nickname && <span className="font-normal text-muted"> “{r.nickname}”</span>}
          </p>
          <p className="break-all text-muted">{copy.league.joinLine(r.email ?? copy.account.unknownEmail)}</p>
          {r.phone && <p className="text-muted">{copy.league.phone(r.phone)}</p>}
        </div>
      </div>

      {r.similar.length > 0 && (
        <div className="space-y-2 rounded-lg border border-gold/50 bg-gold/10 p-3">
          <p className="text-sm font-semibold">{copy.league.similar}</p>
          <div className="flex flex-wrap gap-2">
            {r.similar.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`${btnSecondary} min-h-14`}
                disabled={pending}
                onClick={() => run(() => linkJoin(r.userId, p.id))}
              >
                {copy.league.linkTo(p.name)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <label htmlFor={`join-name-${r.userId}`} className={label}>
            {copy.league.nameLabel}
          </label>
          <input
            id={`join-name-${r.userId}`}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            className={input}
          />
        </div>
        <button
          type="button"
          className={`${btnPrimary} min-h-14`}
          disabled={pending || name.trim().length < 2}
          onClick={() => run(() => approveJoin(r.userId, name))}
        >
          {copy.league.approve}
        </button>
        <button
          type="button"
          className={`${btnSecondary} min-h-14`}
          disabled={pending}
          onClick={() => {
            if (confirm(copy.league.rejectConfirm(r.fullName))) run(() => rejectJoin(r.userId));
          }}
        >
          {copy.league.reject}
        </button>
      </div>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
