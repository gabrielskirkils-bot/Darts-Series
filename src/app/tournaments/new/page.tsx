import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { alertError, alertWarn, btnPrimary } from "@/components/ui";
import { copy } from "@/lib/copy";
import { sortPlayers } from "@/lib/domain/players";
import { getViewer } from "@/lib/supabase/auth";
import { getSettings, listPlayers } from "@/lib/supabase/queries";
import { countTournaments } from "@/lib/supabase/tournaments";
import { utcToZoned } from "@/lib/domain/events";
import { getEvent, listRegistrations } from "@/lib/supabase/events";
import { APP_TIME_ZONE, dateInZone } from "@/lib/time";
import { TournamentWizard } from "./wizard";

export const metadata: Metadata = { title: copy.wizard.title };

export default function NewTournamentPage({ searchParams }: PageProps<"/tournaments/new">) {
  return (
    <div className="space-y-5">
      <Link href="/tournaments" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {copy.tournament.back}
      </Link>
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.wizard.title}</h1>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <WizardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WizardContent({ searchParams }: { searchParams: PageProps<"/tournaments/new">["searchParams"] }) {
  const viewer = await getViewer();
  if (!viewer?.isOrganizer) {
    return (
      <div className="space-y-3">
        <p className={alertWarn}>{copy.wizard.loginNeeded}</p>
        {!viewer && (
          <Link href="/login?next=/tournaments/new" className={btnPrimary}>
            {copy.nav.login}
          </Link>
        )}
      </div>
    );
  }

  const { event: eventParam } = await searchParams;
  const eventId = typeof eventParam === "string" && /^[0-9a-f-]{36}$/i.test(eventParam) ? eventParam : null;
  const data = await Promise.all([
    listPlayers(),
    getSettings(),
    countTournaments(),
    eventId ? getEvent(eventId) : null,
    eventId ? listRegistrations(eventId) : [],
  ]).catch(() => null);
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [players, settings, count, event, registrations] = data;
  const active = new Set(players.filter((p) => p.active).map((p) => p.id));
  // An event that already has its tournament doesn't prefill a second one.
  const fromEvent = event && !event.tournamentId ? event : null;

  return (
    <TournamentWizard
      players={sortPlayers(
        players.filter((p) => p.active),
        "name",
      )}
      defaults={{
        name: fromEvent?.name ?? copy.wizard.defaultName(count + 1),
        date: fromEvent ? utcToZoned(fromEvent.startsAt, APP_TIME_ZONE).date : dateInZone(new Date()),
        selected: fromEvent ? registrations.map((r) => r.playerId).filter((id) => active.has(id)) : [],
        eventId: fromEvent?.id,
        formats: settings.fmt,
        boards: settings.boards,
      }}
    />
  );
}
