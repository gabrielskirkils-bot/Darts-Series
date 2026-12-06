"use client";

import { useState, useTransition } from "react";
import { shrink } from "@/components/photo-editor";
import {
  alertError,
  btnPrimary,
  btnSecondary,
  input,
  label,
} from "@/components/ui";
import { copy } from "@/lib/copy";
import { createClient } from "@/lib/supabase/client";
import { JOIN_PHOTO_BUCKET } from "@/lib/supabase/photos";
import { cancelJoinRequest, requestToJoin } from "./actions";

/** "I'm new — request to join": name, nickname, phone and photo for an organizer to approve. */
export function JoinForm({ userId }: { userId: string }) {
  const [fullName, setFullName] = useState("");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    startTransition(async () => {
      try {
        const shrunk = await shrink(file);
        const path = `${userId}/${Date.now()}.${shrunk.ext}`;
        const { error: uploadError } = await createClient()
          .storage.from(JOIN_PHOTO_BUCKET)
          .upload(path, shrunk.blob, { contentType: shrunk.blob.type });
        if (uploadError) throw uploadError;
        setPhotoPath(path);
        setPreview(URL.createObjectURL(shrunk.blob));
      } catch {
        setError(copy.account.photoFailed);
      }
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await requestToJoin({
            fullName,
            nickname,
            phone,
            photoPath,
          });
          if (!result.ok) setError(result.message);
        });
      }}
    >
      <p className="text-sm text-muted">{copy.join.intro}</p>
      <div>
        <label htmlFor="join-name" className={label}>
          {copy.join.fullName}
        </label>
        <input
          id="join-name"
          required
          minLength={2}
          maxLength={60}
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          aria-describedby="join-name-hint"
          className={input}
        />
        <p id="join-name-hint" className="mt-1 text-sm text-muted">
          {copy.join.fullNameHint}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="join-nick" className={label}>
            {copy.join.nickname}{" "}
            <span className="font-normal">({copy.join.optional})</span>
          </label>
          <input
            id="join-nick"
            maxLength={30}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="join-phone" className={label}>
            {copy.join.phone}{" "}
            <span className="font-normal">({copy.join.optional})</span>
          </label>
          <input
            id="join-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-describedby="join-phone-hint"
            className={input}
          />
          <p id="join-phone-hint" className="mt-1 text-sm text-muted">
            {copy.join.phoneHint}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the picked file
          <img
            src={preview}
            alt=""
            className="size-16 rounded-full object-cover"
          />
        )}
        <label className={`${btnSecondary} min-h-14 cursor-pointer`}>
          {copy.join.photo} ({copy.join.optional})
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={pending}
            onChange={(e) => onPhoto(e.target.files?.[0])}
          />
        </label>
      </div>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className={`${btnPrimary} min-h-14`}
        disabled={pending || fullName.trim().length < 2}
      >
        {pending ? copy.join.sending : copy.join.send}
      </button>
    </form>
  );
}

/** The open join request, with a way to take it back. */
export function PendingJoin({ name }: { name: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-3">
      <p
        className="rounded-lg border border-gold/50 bg-gold/10 p-3"
        role="status"
      >
        {copy.join.pending(name)}
      </p>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className={`${btnSecondary} min-h-14`}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await cancelJoinRequest();
            if (!result.ok) setError(result.message);
          })
        }
      >
        {copy.join.cancel}
      </button>
    </div>
  );
}
