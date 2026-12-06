import type { Metadata } from "next";
import { Suspense } from "react";
import { periodFromParam } from "@/components/period-picker";
import { ProfileStats } from "@/components/profile";
import { alertError, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { playerProfile, rankingYears } from "@/lib/domain/ranking";
import { getViewer } from "@/lib/supabase/auth";
import { getPlayerMatches, getRankingData } from "@/lib/supabase/ranking";
import { LoginCard } from "../login-card";
import { LinkPlayer } from "../link-player";
import { getMyAccount } from "@/lib/supabase/accounts";

export const metadata: Metadata = {
  title: `${copy.hub.tabs.stats} · ${copy.account.title}`,
};

/** Me → Stats: the same numbers as the public profile, for yourself. */
export default function MyStatsPage({ searchParams }: PageProps<"/me/stats">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <StatsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function StatsContent({
  searchParams,
}: {
  searchParams: PageProps<"/me/stats">["searchParams"];
}) {
  const [viewer, query] = await Promise.all([getViewer(), searchParams]);
  if (!viewer) return <LoginCard next="/me/stats" />;
  if (!viewer.playerId) {
    const account = await getMyAccount(viewer.userId).catch(() => null);
    return (
      <LinkPlayer userId={viewer.userId} request={account?.request ?? null} />
    );
  }
  const id = viewer.playerId;
  const data = await Promise.all([
    getRankingData(),
    getPlayerMatches(id),
  ]).catch(() => null);
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [ranking, matches] = data;
  const years = rankingYears(ranking.tournaments);
  const period = periodFromParam(query.year, years);
  const profile = playerProfile({ ...ranking, playerId: id, matches }, period);
  if (profile.history.length === 0)
    return <p className={`${card} text-muted`}>{copy.hub.noResults}</p>;
  const name = (pid: string) =>
    ranking.players.get(pid)?.name ?? copy.tournament.unknownPlayer;
  return (
    <ProfileStats
      profile={profile}
      name={name}
      years={years}
      period={period}
      basePath="/me/stats"
      withMatches={false}
    />
  );
}
