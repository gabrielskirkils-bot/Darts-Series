import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { alertWarn, btnPrimary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { getViewer } from "@/lib/supabase/auth";
import { countTournaments } from "@/lib/supabase/tournaments";
import { dateInZone } from "@/lib/time";
import { createEvent } from "../actions";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: copy.events.newTitle };

/** Organizer: plan the next event and open sign-up (SPEC 4.16). */
export default function NewEventPage() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link href="/tournaments" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {copy.events.back}
      </Link>
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.events.newTitle}</h1>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <NewEventContent />
      </Suspense>
    </div>
  );
}

async function NewEventContent() {
  const viewer = await getViewer();
  if (!viewer?.isOrganizer) {
    return (
      <div className="space-y-3">
        <p className={alertWarn}>{copy.events.loginNeeded}</p>
        {!viewer && (
          <Link href="/login?next=/e/new" className={btnPrimary}>
            {copy.nav.login}
          </Link>
        )}
      </div>
    );
  }
  const count = await countTournaments().catch(() => 0);
  return (
    <section className={card}>
      <EventForm
        action={createEvent}
        submitLabel={copy.events.create}
        values={{
          name: copy.events.defaultName(count + 1),
          date: dateInZone(new Date()),
          time: "18:00",
          endTime: "",
          place: "",
          notes: "",
        }}
      />
    </section>
  );
}
