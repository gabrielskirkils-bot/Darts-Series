// Player accounts (SPEC 4.15): pure helpers for linking and photos.

/** Photos are stored as square WebP images of this size (px). */
export const PHOTO_SIZE = 256;

/** "Helmuts Saulītis" → "HS", "Emīls" → "EM"; for the avatar fallback. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return [...words[0]!].slice(0, 2).join("").toUpperCase();
  return ([...words[0]!][0]! + [...words.at(-1)!][0]!).toUpperCase();
}

/** The centered square to cut from a `width` × `height` image. */
export function squareCrop(width: number, height: number): { sx: number; sy: number; size: number } {
  const size = Math.min(width, height);
  return { sx: Math.floor((width - size) / 2), sy: Math.floor((height - size) / 2), size };
}

/** Storage path for a new photo: under the player's folder, unique per upload. */
export function photoPath(playerId: string, nowMs: number): string {
  return `${playerId}/${nowMs}.webp`;
}

/** Players a user can ask to be linked to: active, without an account, by name. */
export function claimablePlayers<T extends { name: string; active: boolean; hasAccount: boolean }>(
  players: readonly T[],
): T[] {
  return players
    .filter((p) => p.active && !p.hasAccount)
    .sort((a, b) => a.name.localeCompare(b.name, "lv"));
}
