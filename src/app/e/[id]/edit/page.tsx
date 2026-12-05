import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { alertError, alertWarn, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { utcToZoned } from "@/lib/domain/events";
import { getViewer } from "@/lib/supabase/auth";
import { getEvent } from "@/lib/supabase/events";
import { APP_TIME_ZONE } from "@/lib/time";
import { updateEvent } from "../../actions";
import { EventForm } from "../../event-form";

export const metadata: Metadata = { title: copy.events.editTitle };

export default function EditEventPage({ params }: PageProps<"/e/[id]/edit">) {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <EditContent params={params} />
      </Suspense>
    </div>
  );
}

async function EditContent({ params }: { params: PageProps<"/e/[id]/edit">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [viewer, event] = await Promise.all([getViewer(), getEvent(id).catch(() => undefined)]);
  if (event === undefined) return <p className={alertError}>{copy.common.loadError}</p>;
  if (!event) notFound();

  const start = utcToZoned(event.startsAt, APP_TIME_ZONE);
  return (
    <>
      <Link href={`/e/${id}`} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {event.name}
      </Link>
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.events.editTitle}</h1>
      {viewer?.isOrganizer ? (
        <section className={card}>
          <EventForm
            action={updateEvent.bind(null, id)}
            submitLabel={copy.common.save}
            values={{
              name: event.name,
              date: start.date,
              time: start.time,
              endTime: event.endsAt ? utcToZoned(event.endsAt, APP_TIME_ZONE).time : "",
              place: event.place ?? "",
              notes: event.notes ?? "",
            }}
          />
        </section>
      ) : (
        <p className={alertWarn}>{copy.events.loginNeeded}</p>
      )}
    </>
  );
}
