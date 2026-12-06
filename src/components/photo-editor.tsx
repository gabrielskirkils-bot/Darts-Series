"use client";

import { useRef, useState, useTransition } from "react";
import { savePhoto } from "@/app/me/actions";
import { Avatar } from "@/components/avatar";
import { alertError, btnGhost, btnSecondary } from "@/components/ui";
import { copy } from "@/lib/copy";
import { PHOTO_SIZE, photoPath, squareCrop } from "@/lib/domain/account";
import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET } from "@/lib/supabase/photos";

/** Loads a picture file into an <img> (works on older iPads, unlike createImageBitmap). */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
}

/** Crops to a centered square, scales to PHOTO_SIZE and encodes WebP (JPEG where WebP isn't supported). */
export async function shrink(file: File): Promise<{ blob: Blob; ext: "webp" | "jpg" }> {
  const img = await loadImage(file);
  const { sx, sy, size } = squareCrop(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  canvas.getContext("2d")!.drawImage(img, sx, sy, size, size, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  const webp = await toBlob(canvas, "image/webp");
  if (webp?.type === "image/webp") return { blob: webp, ext: "webp" };
  const jpeg = await toBlob(canvas, "image/jpeg");
  if (!jpeg) throw new Error("unreadable");
  return { blob: jpeg, ext: "jpg" };
}

/** Upload, change or remove a player's photo (the player themself or an organizer). */
export function PhotoEditor({ playerId, name, path }: { playerId: string; name: string; path: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    startTransition(async () => {
      let shrunk;
      try {
        shrunk = await shrink(file);
      } catch {
        setError(copy.account.photoUnreadable);
        return;
      }
      const target = photoPath(playerId, Date.now()).replace(/\.webp$/, `.${shrunk.ext}`);
      const { error: uploadError } = await createClient()
        .storage.from(PHOTO_BUCKET)
        .upload(target, shrunk.blob, { contentType: shrunk.blob.type, cacheControl: "31536000" });
      if (uploadError) {
        setError(copy.account.photoFailed);
        return;
      }
      const result = await savePhoto(playerId, target);
      if (!result.ok) setError(result.message);
    });
    if (input.current) input.current.value = "";
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await savePhoto(playerId, null);
      if (!result.ok) setError(result.message);
    });
  }

  return (
    <div className="space-y-2">
      <p className="font-semibold">{copy.account.photo}</p>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={name} path={path} size={72} />
        <label className={`${btnSecondary} cursor-pointer ${pending ? "pointer-events-none opacity-50" : ""}`}>
          {pending ? copy.account.uploading : path ? copy.account.changePhoto : copy.account.choosePhoto}
          <input
            ref={input}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={pending}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        {path && (
          <button type="button" className={btnGhost} disabled={pending} onClick={remove}>
            {copy.account.removePhoto}
          </button>
        )}
      </div>
      <p className="text-sm text-muted">{copy.account.photoHint}</p>
      {error && (
        <p className={alertError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
