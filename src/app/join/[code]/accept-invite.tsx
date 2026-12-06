"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { redeemInvite } from "@/app/me/actions";
import { alertError, btnPrimary } from "@/components/ui";
import { copy } from "@/lib/copy";

export function AcceptInvite({ code, name }: { code: string; name: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-3">
      <button
        type="button"
        className={`${btnPrimary} min-h-14 w-full text-lg`}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await redeemInvite(code);
            if (result.ok) router.push("/me");
            else setError(result.message);
          })
        }
      >
        {pending ? copy.invites.accepting : copy.invites.accept(name)}
      </button>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** On /me: type in a code instead of picking your name and waiting for approval. */
export function InviteCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          setError(null);
          const result = await redeemInvite(code);
          if (result.ok) router.refresh();
          else setError(result.message);
        });
      }}
    >
      <label htmlFor="invite-code" className="block font-semibold">
        {copy.invites.haveCode}
      </label>
      <div className="flex gap-2">
        <input
          id="invite-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder={copy.invites.codePlaceholder}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          aria-label={copy.invites.codeLabel}
          className="num min-h-12 w-full flex-1 rounded-lg border border-line bg-bg px-3 tracking-widest text-ink uppercase placeholder:text-muted/70 focus:border-gold focus:outline-none"
        />
        <button type="submit" className={`${btnPrimary} min-h-12`} disabled={pending || code.trim().length < 4}>
          {pending ? copy.invites.accepting : copy.invites.useCode}
        </button>
      </div>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
