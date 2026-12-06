import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BeerCounter } from "@/components/scoreboard/beer-bar";
import { alertError, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { beersByPlayer } from "@/lib/domain/highlights";
import { hubOverview } from "@/lib/domain/hub";
import { getMyAccount, getMyOpenTournament } from "@/lib/supabase/accounts";
import { getViewer } from "@/lib/supabase/auth";
import { fetchBeerCounts } from "@/lib/supabase/beers";
import { getPlayerMatches, getRankingData } from "@/lib/supabase/ranking";
import { createClient } from "@/lib/supabase/server";
import { dateInZone } from "@/lib/time";
import { NextEventBanner } from "../e/upcoming";
import { LinkPlayer } from "./link-player";
import { LoginCard } from "./login-card";
import { Overview } from "./overview";

export const metadata: Metadata = { title: copy.account.title };

/** Me → Overview: the player's highlights (design 2026-12-06 player hub). */
export default function MePage() {
  return (
    <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
      <OverviewContent />
    </Suspense>
  );
}

async function OverviewContent() {
  const viewer = await getViewer();
  if (!viewer) return <LoginCard next="/me" />;

  const account = await getMyAccount(viewer.userId).catch(() => null);
  if (!account) return <p className={alertError}>{copy.common.loadError}</p>;
  const { player, request } = account;
  if (!player) {
    return (
      <div className="space-y-4">
        <LinkPlayer userId={viewer.userId} request={request} />
        <NextEventBanner />
      </div>
    );
  }

  await connection();
  const today = dateInZone(new Date());
  const [ranking, matches, open] = await Promise.all([
    getRankingData().catch(() => null),
    getPlayerMatches(player.id).catch(() => null),
    getMyOpenTournament(player.id).catch(() => null),
  ]);
  if (!ranking || !matches)
    return <p className={alertError}>{copy.common.loadError}</p>;
  const beers =
    open && player.beerPublic
      ? (beersByPlayer(
          await fetchBeerCounts(await createClient(), [open.id]).catch(
            () => [],
          ),
          open.id,
        )[player.id] ?? 0)
      : null;
  const o = hubOverview({ ...ranking, playerId: player.id, matches }, today);
  const name = (id: string) =>
    ranking.players.get(id)?.name ?? copy.tournament.unknownPlayer;

  return (
    <div className="space-y-4">
      {open && beers !== null && (
        <section className={`${card} space-y-2`} aria-labelledby="my-beers">
          <h2 id="my-beers" className="font-semibold">
            {copy.account.myBeers(open.name)}
          </h2>
          <BeerCounter
            tournamentId={open.id}
            playerId={player.id}
            name={player.name}
            initial={beers}
          />
        </section>
      )}
      <NextEventBanner />
      <Overview o={o} name={name} />
    </div>
  );
}
