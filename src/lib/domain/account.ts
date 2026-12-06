// Player accounts (SPEC 4.15): pure helpers for linking and photos.

/** Photos are stored as square WebP images of this size (px). */
export const PHOTO_SIZE = 256;

/** "Helmuts Saulītis" → "HS", "Emīls" → "EM"; for the avatar fallback. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1)
    return [...words[0]!].slice(0, 2).join("").toUpperCase();
  return ([...words[0]!][0]! + [...words.at(-1)!][0]!).toUpperCase();
}

/** The centered square to cut from a `width` × `height` image. */
export function squareCrop(
  width: number,
  height: number,
): { sx: number; sy: number; size: number } {
  const size = Math.min(width, height);
  return {
    sx: Math.floor((width - size) / 2),
    sy: Math.floor((height - size) / 2),
    size,
  };
}

/** Storage path for a new photo: under the player's folder, unique per upload. */
export function photoPath(playerId: string, nowMs: number): string {
  return `${playerId}/${nowMs}.webp`;
}

/** Players a user can ask to be linked to: active, without an account, by name. */
export function claimablePlayers<
  T extends { name: string; active: boolean; hasAccount: boolean },
>(players: readonly T[]): T[] {
  return players
    .filter((p) => p.active && !p.hasAccount)
    .sort((a, b) => a.name.localeCompare(b.name, "lv"));
}

/** For comparing names: no diacritics, lower case, single spaces ("Emīls  Blūms" → "emils blums"). */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const MAX_SIMILAR = 5;

/**
 * Existing players who may be the same person as a join request: the same name ignoring
 * diacritics/case, or the same surname with a first name that is the other's initial
 * ("E. Blūms"). Exact matches first, at most five.
 */
export function similarPlayers<T extends { name: string }>(
  name: string,
  players: readonly T[],
): T[] {
  const target = normalizeName(name);
  const [first = "", ...rest] = target.split(" ");
  const surname = rest.at(-1);
  const exact: T[] = [];
  const close: T[] = [];
  for (const p of players) {
    const n = normalizeName(p.name);
    if (n === target) {
      exact.push(p);
      continue;
    }
    const [pFirst = "", ...pRest] = n.split(" ");
    if (!surname || pRest.at(-1) !== surname) continue;
    const a = first.replace(/\.$/, "");
    const b = pFirst.replace(/\.$/, "");
    if ((a.length === 1 || b.length === 1) && a[0] === b[0]) close.push(p);
  }
  return [...exact, ...close].slice(0, MAX_SIMILAR);
}

export const PHONE_RE = /^[0-9 +\-]{6,20}$/;

/** Optional phone: empty → null; otherwise 6-20 digits, spaces, "+" or "-" (same rule as the database). */
export function parsePhone(
  raw: unknown,
): { ok: true; value: string | null } | { ok: false } {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (v === "") return { ok: true, value: null };
  return PHONE_RE.test(v) ? { ok: true, value: v } : { ok: false };
}

export type JoinInput = {
  fullName: string;
  nickname: string | null;
  phone: string | null;
};
export type JoinError = "nameLength" | "phoneFormat" | "nicknameLength";

/** The "I'm new — request to join" form (same limits as request_to_join in the database). */
export function parseJoinRequest(raw: {
  fullName?: unknown;
  nickname?: unknown;
  phone?: unknown;
}): { ok: true; value: JoinInput } | { ok: false; error: JoinError } {
  const fullName =
    typeof raw.fullName === "string"
      ? raw.fullName.trim().replace(/\s+/g, " ")
      : "";
  if (fullName.length < 2 || fullName.length > 60)
    return { ok: false, error: "nameLength" };
  const nick = typeof raw.nickname === "string" ? raw.nickname.trim() : "";
  if (nick.length > 30) return { ok: false, error: "nicknameLength" };
  const phone = parsePhone(raw.phone);
  if (!phone.ok) return { ok: false, error: "phoneFormat" };
  return {
    ok: true,
    value: { fullName, nickname: nick || null, phone: phone.value },
  };
}
