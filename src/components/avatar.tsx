import { initials } from "@/lib/domain/account";
import { photoUrl } from "@/lib/supabase/photos";

/** Round player photo, or their initials without one. Decorative: the name is always next to it. */
export function Avatar({
  name,
  path,
  size = 40,
  className = "",
}: {
  name: string;
  path: string | null | undefined;
  size?: number;
  className?: string;
}) {
  const url = photoUrl(path);
  const box = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 ${className}`;
  const style = { width: size, height: size };
  if (url) {
    return (
      <span aria-hidden className={box} style={style}>
        {/* Already a small square WebP from our own bucket: no image optimizer needed. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" width={size} height={size} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span aria-hidden className={`${box} font-semibold text-muted`} style={{ ...style, fontSize: size * 0.38 }}>
      {initials(name)}
    </span>
  );
}
