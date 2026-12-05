import { copy } from "@/lib/copy";
import { eventEnd, icsFile } from "@/lib/domain/events";
import { getEvent } from "@/lib/supabase/events";

/** "Add to calendar" file for one event (SPEC 4.16). Public, like the event page. */
export async function GET(request: Request, ctx: RouteContext<"/e/[id]/calendar">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const event = await getEvent(id).catch(() => null);
  if (!event) return new Response("Not found", { status: 404 });

  const pageUrl = new URL(`/e/${id}`, request.url).toString();
  const body = icsFile(
    {
      uid: `${event.id}@sal-darts`,
      title: `${copy.appName} · ${event.name}`,
      startsAt: event.startsAt,
      endsAt: eventEnd(event),
      location: event.place,
      description: event.notes,
      url: pageUrl,
    },
    new Date(),
  );
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="sal-event.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
