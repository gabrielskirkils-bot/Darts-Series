import { copy } from "@/lib/copy";
import { utcToZoned } from "@/lib/domain/events";
import { APP_TIME_ZONE, formatDayDate } from "@/lib/time";

/** "Fri 15 Jan 2027 · 18:00–23:00" in Riga time. */
export function formatEventWhen(event: { startsAt: string; endsAt: string | null }): string {
  const start = utcToZoned(event.startsAt, APP_TIME_ZONE);
  const end = event.endsAt ? utcToZoned(event.endsAt, APP_TIME_ZONE).time : null;
  return copy.events.when(formatDayDate(start.date), end ? `${start.time}–${end}` : start.time);
}
