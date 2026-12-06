import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { alertError } from "@/components/ui";
import { copy } from "@/lib/copy";
import { getViewer } from "@/lib/supabase/auth";
import { countOpenRequests } from "@/lib/supabase/hub";
import { listPlayers } from "@/lib/supabase/queries";
import { PlayersBrowser } from "./players-browser";

export const metadata: Metadata = { title: copy.players.title };

export default function PlayersPage() {
  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.players.title}</h1>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <Players />
      </Suspense>
    </div>
  );
}

async function Players() {
  const data = await Promise.all([listPlayers(), getViewer()]).catch(() => null);
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [players, viewer] = data;
  const canEdit = viewer?.isOrganizer ?? false;
  const requests = canEdit ? await countOpenRequests(viewer).catch(() => 0) : 0;
  return (
    <div className="space-y-5">
      {requests > 0 && (
        <Link
          href="/me/league"
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-gold/50 bg-gold/10 px-4 font-semibold"
        >
          <span>{copy.league.openRequests(requests)}</span>
          <span className="text-gold">{copy.league.review} →</span>
        </Link>
      )}
      <PlayersBrowser players={players} canEdit={canEdit} />
    </div>
  );
}
