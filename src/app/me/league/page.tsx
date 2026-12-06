import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { alertError, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { similarPlayers } from "@/lib/domain/account";
import { listLinkRequests } from "@/lib/supabase/accounts";
import { getViewer } from "@/lib/supabase/auth";
import { listJoinRequests } from "@/lib/supabase/hub";
import { getSettings, listPlayers } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { LoginCard } from "../login-card";
import { JoinRequests } from "./join-requests";
import { LinkRequests } from "./link-requests";
import { Organizers } from "./organizers";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: `${copy.league.title} · ${copy.account.title}` };

/** Me → League (organizers): requests, league settings and organizers. */
export default function LeaguePage() {
  return (
    <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
      <LeagueContent />
    </Suspense>
  );
}

async function LeagueContent() {
  const viewer = await getViewer();
  if (!viewer) return <LoginCard next="/me/league" />;
  if (!viewer.isOrganizer) notFound();

  const [settings, organizers, joins, links, players] = await Promise.all([
    getSettings().catch(() => null),
    createClient().then((db) => db.rpc("list_organizers")),
    listJoinRequests().catch(() => null),
    listLinkRequests().catch(() => null),
    listPlayers().catch(() => []),
  ]);
  if (!settings) return <p className={alertError}>{copy.common.loadError}</p>;
  const free = players.filter((p) => !p.hasAccount);
  const noRequests = (joins?.length ?? 0) + (links?.length ?? 0) === 0;

  return (
    <div className="space-y-6">
      <section aria-labelledby="requests" className="space-y-3">
        <h2 id="requests" className="font-display text-2xl font-bold uppercase">
          {copy.league.requestsTitle}
        </h2>
        {!joins || !links ? (
          <p className={alertError}>{copy.common.loadError}</p>
        ) : noRequests ? (
          <p className={`${card} text-muted`}>{copy.league.noRequests}</p>
        ) : (
          <>
            <JoinRequests
              requests={joins.map((r) => ({
                ...r,
                similar: similarPlayers(r.fullName, free).map((p) => ({ id: p.id, name: p.name })),
              }))}
            />
            <LinkRequests requests={links} />
          </>
        )}
      </section>

      <SettingsForm initial={settings} />

      <section className={`${card} space-y-3`} aria-labelledby="organizers">
        <h2 id="organizers" className="font-display text-2xl uppercase">
          {copy.organizers.title}
        </h2>
        {organizers.error ? (
          <p className={alertError}>{copy.common.loadError}</p>
        ) : (
          <Organizers
            organizers={organizers.data.map((o) => ({ email: o.email, loggedIn: o.logged_in, isMe: o.is_me }))}
          />
        )}
      </section>
    </div>
  );
}
