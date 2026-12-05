import Link from "next/link";
import { connection } from "next/server";
import { copy } from "@/lib/copy";
import { upcomingEvents } from "@/lib/domain/events";
import { countEntrants, listEventsSince, type EventRow } from "@/lib/supabase/events";
import { formatEventWhen } from "./when";

/** Events not over yet, soonest first, with how many players are in. */
async function loadUpcoming(limit?: number): Promise<{ event: EventRow; players: number }[]> {
  await connection();
  const now = new Date();
  // Started up to a day ago may still be running; upcomingEvents() decides.
  const events = upcomingEvents(await listEventsSince(new Date(now.getTime() - 86400000).toISOString()), now).slice(
    0,
    limit,
  );
  const counts = await countEntrants(events.map((e) => e.id));
  return events.map((event) => ({ event, players: counts[event.id] ?? 0 }));
}

function EventStatus({ event }: { event: EventRow }) {
  if (event.tournamentId) return <span className="text-sm text-muted">{copy.events.drawMade}</span>;
  return event.registrationOpen ? (
    <span className="rounded-full border border-win/60 bg-win/10 px-2.5 py-0.5 text-xs font-semibold text-win uppercase">
      {copy.events.signUpOpen}
    </span>
  ) : (
    <span className="text-sm text-muted">{copy.events.signUpClosed}</span>
  );
}

/** "Upcoming" list on the tournaments page (SPEC 4.16). */
export async function UpcomingEventList({ canEdit }: { canEdit: boolean }) {
  const items = await loadUpcoming().catch(() => null);
  if (!items) return null;
  if (items.length === 0 && !canEdit) return null;
  return (
    <section aria-labelledby="upcoming" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="upcoming" className="font-display text-2xl uppercase">
          {copy.events.upcoming}
        </h2>
      </div>
      {items.length === 0 ? (
        <p className="text-muted">{copy.events.noneUpcoming}</p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-gold/40 bg-gold/5">
          {items.map(({ event, players }) => (
            <li key={event.id}>
              <Link
                href={`/e/${event.id}`}
                className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-gold/10"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-lg font-semibold">{event.name}</span>
                  <span className="text-sm text-muted">
                    {formatEventWhen(event)}
                    {event.place && ` · ${event.place}`} · {copy.events.count(players, 0)}
                  </span>
                </span>
                <EventStatus event={event} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Next event" banner on the home page; nothing when none is planned. */
export async function NextEventBanner() {
  const items = await loadUpcoming(1).catch(() => null);
  const next = items?.[0];
  if (!next || next.event.tournamentId) return null;
  const { event, players } = next;
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/50 bg-gold/10 p-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-[0.2em] text-gold uppercase">{copy.events.nextEvent}</p>
        <p className="font-display text-2xl uppercase">{event.name}</p>
        <p className="text-sm text-muted">
          {formatEventWhen(event)}
          {event.place && ` · ${event.place}`} · {copy.events.count(players, 0)}
        </p>
      </div>
      <Link href={`/e/${event.id}`} className="rounded-lg bg-gold px-4 py-2.5 font-semibold text-bg hover:bg-gold/90">
        {event.registrationOpen ? copy.events.signUp : copy.events.seeEvent}
      </Link>
    </section>
  );
}
