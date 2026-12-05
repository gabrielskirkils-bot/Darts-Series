// Upcoming events and sign-up (SPEC 4.16): local time ↔ UTC, input checks, the sign-up
// summary for organizers and the "Add to calendar" file/link. Pure: time is passed in.

/** Calendar length when the organizer gives no end time. */
export const DEFAULT_EVENT_HOURS = 5;

export type Payment = "cash" | "card";
export const PAYMENTS: readonly Payment[] = ["cash", "card"];

// ---------------------------------------------------------------
// Local wall time ↔ UTC (no library; DST handled through Intl)
// ---------------------------------------------------------------

/** Offset of `timeZone` from UTC at instant `ms`, in minutes (Riga: +120 or +180). */
export function zoneOffsetMinutes(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * The UTC instant (ISO string) of wall time `date` `time` in `timeZone`, or null if the input
 * is not a real date/time. A time skipped by a DST jump resolves to the hour after.
 */
export function zonedToUtc(date: string, time: string, timeZone: string): string | null {
  const d = DATE_RE.exec(date);
  const t = TIME_RE.exec(time);
  if (!d || !t) return null;
  const [y, m, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const wall = Date.UTC(y, m - 1, day, Number(t[1]), Number(t[2]));
  const check = new Date(wall);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== day) return null;
  let utc = wall - zoneOffsetMinutes(wall, timeZone) * 60000;
  utc = wall - zoneOffsetMinutes(utc, timeZone) * 60000;
  return new Date(utc).toISOString();
}

/** Wall date and time of an instant in `timeZone`: { date: "2027-01-15", time: "18:30" }. */
export function utcToZoned(iso: string, timeZone: string): { date: string; time: string } {
  const ms = Date.parse(iso);
  const local = new Date(ms + zoneOffsetMinutes(ms, timeZone) * 60000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

// ---------------------------------------------------------------
// Event input (organizer form)
// ---------------------------------------------------------------

export type EventInput = {
  name: string;
  startsAt: string;
  endsAt: string | null;
  place: string | null;
  notes: string | null;
};

export type EventFormError = "name" | "date" | "time" | "endTime";

export const EVENT_LIMITS = { name: 80, place: 120, notes: 1000 } as const;

const clean = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

/**
 * Checks the organizer's form: name, local date and start time, optional end time (same
 * evening, or after midnight if earlier than the start), place and notes.
 */
export function parseEventInput(
  raw: { name?: unknown; date?: unknown; time?: unknown; endTime?: unknown; place?: unknown; notes?: unknown },
  timeZone: string,
): { ok: true; value: EventInput } | { ok: false; error: EventFormError } {
  const name = clean(raw.name, EVENT_LIMITS.name);
  if (!name) return { ok: false, error: "name" };
  const date = typeof raw.date === "string" ? raw.date : "";
  if (!DATE_RE.test(date) || !zonedToUtc(date, "12:00", timeZone)) return { ok: false, error: "date" };
  const time = typeof raw.time === "string" ? raw.time : "";
  const startsAt = zonedToUtc(date, time, timeZone);
  if (!startsAt) return { ok: false, error: "time" };

  let endsAt: string | null = null;
  const endTime = typeof raw.endTime === "string" ? raw.endTime.trim() : "";
  if (endTime) {
    const sameDay = zonedToUtc(date, endTime, timeZone);
    if (!sameDay) return { ok: false, error: "endTime" };
    endsAt = sameDay;
    if (Date.parse(sameDay) <= Date.parse(startsAt)) {
      // Ends after midnight: the same wall time on the next day.
      const next = new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
      endsAt = zonedToUtc(next, endTime, timeZone);
      if (!endsAt || Date.parse(endsAt) - Date.parse(startsAt) > 86400000) return { ok: false, error: "endTime" };
    }
  }

  return {
    ok: true,
    value: {
      name,
      startsAt,
      endsAt,
      place: clean(raw.place, EVENT_LIMITS.place),
      notes: clean(raw.notes, EVENT_LIMITS.notes),
    },
  };
}

/** The end used for calendars and "is it over": the given end, or start + DEFAULT_EVENT_HOURS. */
export function eventEnd(event: { startsAt: string; endsAt: string | null }): string {
  return event.endsAt ?? new Date(Date.parse(event.startsAt) + DEFAULT_EVENT_HOURS * 3600000).toISOString();
}

/** Events not over yet at `now`, soonest first. */
export function upcomingEvents<T extends { startsAt: string; endsAt: string | null }>(events: readonly T[], now: Date): T[] {
  return events
    .filter((e) => Date.parse(eventEnd(e)) > now.getTime())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

// ---------------------------------------------------------------
// Sign-up list
// ---------------------------------------------------------------

export type Registration = {
  playerId: string;
  payment: Payment;
  plusOne: boolean;
  paid: boolean;
  createdAt: string;
};

export type RegistrationSummary = {
  players: number;
  plusOnes: number;
  /** Players plus their guests. */
  people: number;
  cash: number;
  card: number;
  paid: number;
  unpaid: number;
};

/** Totals for the organizer: who is in, how they pay and who still has to. */
export function registrationSummary(regs: readonly Registration[]): RegistrationSummary {
  const plusOnes = regs.filter((r) => r.plusOne).length;
  const paid = regs.filter((r) => r.paid).length;
  return {
    players: regs.length,
    plusOnes,
    people: regs.length + plusOnes,
    cash: regs.filter((r) => r.payment === "cash").length,
    card: regs.filter((r) => r.payment === "card").length,
    paid,
    unpaid: regs.length - paid,
  };
}

// ---------------------------------------------------------------
// Add to calendar
// ---------------------------------------------------------------

export type CalendarEvent = {
  /** Stable id: the same event updates instead of duplicating when added again. */
  uid: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  description: string | null;
  url: string | null;
};

/** 20270115T163000Z */
export function icsTime(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapes TEXT values (RFC 5545 3.3.11). */
export function icsEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

/** Folds a content line at 75 octets without splitting a character (RFC 5545 3.1). */
export function icsFold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

/** A one-event .ics file (UTC times, CRLF line ends). `now` becomes DTSTAMP. */
export function icsFile(event: CalendarEvent, now: Date): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SAL Darts//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${icsTime(now.toISOString())}`,
    `DTSTART:${icsTime(event.startsAt)}`,
    `DTEND:${icsTime(event.endsAt)}`,
    `SUMMARY:${icsEscape(event.title)}`,
    ...(event.location ? [`LOCATION:${icsEscape(event.location)}`] : []),
    ...(event.description ? [`DESCRIPTION:${icsEscape(event.description)}`] : []),
    ...(event.url ? [`URL:${event.url}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT2H",
    `DESCRIPTION:${icsEscape(event.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

/** "Add to Google Calendar" link for the same event. */
export function googleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${icsTime(event.startsAt)}/${icsTime(event.endsAt)}`,
  });
  const details = [event.description, event.url].filter(Boolean).join("\n\n");
  if (details) params.set("details", details);
  if (event.location) params.set("location", event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
