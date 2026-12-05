import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { alertError, btnPrimary, btnSecondary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { eventEnd, googleCalendarUrl, registrationSummary } from "@/lib/domain/events";
import { getViewer } from "@/lib/supabase/auth";
import { getEvent, listEntrants, listRegistrations } from "@/lib/supabase/events";
import { listPlayers } from "@/lib/supabase/queries";
import { formatEventWhen } from "../when";
import { OrganizerPanel } from "./organizer-panel";
import { SignUp } from "./sign-up";

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: PageProps<"/e/[id]">): Promise<Metadata> {
  const { id } = await params;
  const event = UUID_RE.test(id) ? await getEvent(id).catch(() => null) : null;
  return { title: event?.name ?? copy.events.notFound };
}

/** An upcoming event: details, add to calendar, who's in and sign-up (SPEC 4.16). */
export default function EventPage({ params }: PageProps<"/e/[id]">) {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/tournaments" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {copy.events.back}
      </Link>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <EventContent params={params} />
      </Suspense>
    </div>
  );
}

async function EventContent({ params }: { params: PageProps<"/e/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const data = await Promise.all([getEvent(id), getViewer(), listEntrants(id), listPlayers()]).catch(() => null);
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [event, viewer, entrants, allPlayers] = data;
  if (!event) notFound();

  const registrations = viewer ? await listRegistrations(id).catch(() => []) : [];
  const players = Object.fromEntries(
    allPlayers.map((p) => [p.id, { id: p.id, name: p.name, photoPath: p.photoPath }]),
  );
  const mine = viewer?.playerId ? (registrations.find((r) => r.playerId === viewer.playerId) ?? null) : null;
  const guests = entrants.filter((e) => e.plusOne).length;
  const open = event.registrationOpen && !event.tournamentId;

  const calendar = {
    uid: `${event.id}@sal-darts`,
    title: `${copy.appName} · ${event.name}`,
    startsAt: event.startsAt,
    endsAt: eventEnd(event),
    location: event.place,
    description: event.notes,
    url: null,
  };

  const status = event.tournamentId
    ? { text: copy.events.drawMade, tone: "border-line text-muted" }
    : event.registrationOpen
      ? { text: copy.events.signUpOpen, tone: "border-win/60 bg-win/10 text-win" }
      : { text: copy.events.signUpClosed, tone: "border-line text-muted" };

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-semibold uppercase ${status.tone}`}>
          {status.text}
        </span>
        <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{event.name}</h1>
        <p className="text-lg font-semibold">
          <span aria-hidden>📅 </span>
          {formatEventWhen(event)}
        </p>
        {event.place && (
          <p className="text-muted">
            <span aria-hidden>📍 </span>
            {event.place}
          </p>
        )}
        {event.notes && <p className="whitespace-pre-line text-muted">{event.notes}</p>}
      </header>

      <section aria-label={copy.events.addToCalendar} className="flex flex-wrap gap-2">
        <a href={`/e/${event.id}/calendar`} className={btnSecondary} download>
          <span aria-hidden>🗓️</span> {copy.events.calendarFile}
        </a>
        <a href={googleCalendarUrl(calendar)} className={btnSecondary} target="_blank" rel="noopener noreferrer">
          {copy.events.googleCalendar}
        </a>
      </section>

      {event.tournamentId && !viewer?.isOrganizer && (
        <Link href={`/t/${event.tournamentId}`} className={btnPrimary}>
          {copy.events.openTournament}
        </Link>
      )}

      {!event.tournamentId && (
        <section className={`${card} space-y-3`} aria-labelledby="join">
          <h2 id="join" className="font-display text-2xl uppercase">
            {copy.events.joinTitle}
          </h2>
          {viewer?.playerId ? (
            <SignUp key={JSON.stringify(mine)} eventId={event.id} mine={mine} open={open} />
          ) : viewer ? (
            <p className="text-muted">{copy.events.linkToJoin}</p>
          ) : (
            <div className="space-y-3">
              <p className="text-muted">{open ? copy.events.loginToJoin : copy.events.closedHint}</p>
              {open && (
                <Link href={`/login?next=/e/${event.id}`} className={btnPrimary}>
                  {copy.nav.login}
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {viewer?.isOrganizer ? (
        <section className={`${card} space-y-3`} aria-labelledby="manage">
          <h2 id="manage" className="font-display text-2xl uppercase">
            {copy.events.manage}
          </h2>
          <OrganizerPanel
            eventId={event.id}
            open={event.registrationOpen}
            tournamentId={event.tournamentId}
            registrations={registrations}
            summary={registrationSummary(registrations)}
            players={players}
            available={allPlayers
              .filter((p) => p.active && !registrations.some((r) => r.playerId === p.id))
              .map((p) => ({ id: p.id, name: p.name, photoPath: p.photoPath }))}
          />
        </section>
      ) : (
        <section className="space-y-3" aria-labelledby="who">
          <h2 id="who" className="flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl uppercase">{copy.events.whoIsIn}</span>
            <span className="text-sm text-muted">{copy.events.count(entrants.length, guests)}</span>
          </h2>
          {entrants.length === 0 ? (
            <p className="text-muted">{copy.events.nobodyYet}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {entrants.map((e) => {
                const p = players[e.playerId];
                if (!p) return null;
                return (
                  <li key={e.playerId} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
                    <Avatar name={p.name} path={p.photoPath} size={36} />
                    <Link href={`/players/${p.id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">
                      {p.name}
                    </Link>
                    {e.plusOne && (
                      <span
                        className="rounded-full border border-gold/50 px-2 text-sm font-semibold text-gold"
                        title={copy.events.plusOneLabel(p.name)}
                      >
                        <span aria-hidden>{copy.events.plusOne}</span>
                        <span className="sr-only">{copy.events.plusOneLabel(p.name)}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
