"use client";

import { useState, useTransition } from "react";
import { alertError, btnDanger, btnSecondary } from "@/components/ui";
import { copy } from "@/lib/copy";
import { dateInZone, formatDate } from "@/lib/time";
import { createInvite, deletePlayer, revokeInvite, setBeerPublic, setPlayerActive, unlinkPlayer } from "../actions";

/** Archive / restore and (for players without tournaments) delete with confirmation. */
export function PlayerAdminActions({ id, active, canDelete }: { id: string; active: boolean; canDelete: boolean }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; message: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btnSecondary}
          disabled={pending}
          onClick={() => run(() => setPlayerActive(id, !active))}
        >
          {active ? copy.players.archive : copy.players.restore}
        </button>
        {canDelete &&
          (confirming ? (
            <>
              <button type="button" className={btnDanger} disabled={pending} onClick={() => run(() => deletePlayer(id))}>
                {copy.players.confirmDelete}
              </button>
              <button type="button" className={btnSecondary} onClick={() => setConfirming(false)}>
                {copy.common.cancel}
              </button>
            </>
          ) : (
            <button type="button" className={btnSecondary} onClick={() => setConfirming(true)}>
              {copy.players.delete}
            </button>
          ))}
      </div>
      <p className="text-sm text-muted">{canDelete ? copy.players.deleteHint : copy.players.cannotDelete}</p>
      <p className="text-sm text-muted">{copy.players.archivedNote}</p>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** On/off switch for the beer tracker (opt-in, because beer counts are public). */
export function BeerToggle({ id, on }: { id: string; on: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-4">
        <span id="beer-toggle-label" className="font-semibold">
          🍺 {copy.beers.toggle}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="beer-toggle-label"
          aria-describedby="beer-toggle-hint"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const result = await setBeerPublic(id, !on);
              if (!result.ok) setError(result.message);
            })
          }
          className={`flex min-h-11 min-w-20 items-center justify-center rounded-full border px-4 font-semibold transition-colors disabled:opacity-50 ${
            on ? "border-gold bg-gold text-bg" : "border-line bg-surface-2 text-muted"
          }`}
        >
          {on ? copy.beers.on : copy.beers.off}
        </button>
      </div>
      <p id="beer-toggle-hint" className="text-sm text-muted">
        {copy.beers.toggleHint}
      </p>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Organizers: whether an account is linked, with a way to remove the link. */
export function AccountLink({ id, linked }: { id: string; linked: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2 border-t border-line pt-4">
      <p className="font-semibold">{copy.account.linkedAccount}</p>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted">{linked ? copy.account.linked : copy.account.notLinked}</span>
        {linked && (
          <button
            type="button"
            className={btnSecondary}
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const result = await unlinkPlayer(id);
                if (!result.ok) setError(result.message);
              })
            }
          >
            {copy.account.unlink}
          </button>
        )}
      </div>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Organizers: a one-time invite code that links a player's account without approval. */
export function InviteCode({
  playerId,
  name,
  initial,
}: {
  playerId: string;
  name: string;
  initial: { code: string; expiresAt: string } | null;
}) {
  const [invite, setInvite] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const link = invite ? `${typeof window === "undefined" ? "" : window.location.origin}/join/${invite.code}` : "";

  function create() {
    setError(null);
    startTransition(async () => {
      const result = await createInvite(playerId);
      if (result.ok && result.code) setInvite({ code: result.code, expiresAt: result.expiresAt ?? "" });
      else setError(result.message);
    });
  }

  return (
    <div className="space-y-2 border-t border-line pt-4">
      <p className="font-semibold">{copy.invites.title}</p>
      <p className="text-sm text-muted">{copy.invites.intro}</p>
      {invite ? (
        <div className="space-y-2">
          <p className="num font-display text-3xl tracking-widest text-gold select-all">{invite.code}</p>
          {invite.expiresAt && (
            <p className="text-sm text-muted">{copy.invites.expires(formatDate(dateInZone(new Date(invite.expiresAt))))}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={btnSecondary}
              onClick={async () => {
                const text = copy.invites.shareText(name, invite.code);
                if (navigator.share) {
                  await navigator.share({ text, url: link }).catch(() => {});
                } else {
                  await navigator.clipboard.writeText(`${text}\n${link}`);
                  setCopied(true);
                }
              }}
            >
              {copy.invites.share}
            </button>
            <button
              type="button"
              className={btnSecondary}
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
            >
              {copied ? copy.invites.copied : copy.invites.copyLink}
            </button>
            <button type="button" className={btnSecondary} disabled={pending} onClick={create}>
              {copy.invites.newCode}
            </button>
            <button
              type="button"
              className={btnSecondary}
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await revokeInvite(invite.code);
                  if (result.ok) setInvite(null);
                  else setError(result.message);
                })
              }
            >
              {copy.invites.revoke}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={btnSecondary} disabled={pending} onClick={create}>
          {pending ? copy.invites.creating : copy.invites.create}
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
