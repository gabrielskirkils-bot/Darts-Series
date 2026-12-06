import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HeadToHead } from "@/components/profile";
import { alertError, card } from "@/components/ui";
import { copy, formatAverage } from "@/lib/copy";
import { myMatches } from "@/lib/domain/matches";
import { playerProfile } from "@/lib/domain/ranking";
import { getMyAccount } from "@/lib/supabase/accounts";
import { getViewer } from "@/lib/supabase/auth";
import { getMatchStats } from "@/lib/supabase/matches";
import { getPlayerMatches, getRankingData } from "@/lib/supabase/ranking";
import { formatDate } from "@/lib/time";
import { LinkPlayer } from "../link-player";
import { LoginCard } from "../login-card";

export const metadata: Metadata = {
  title: `${copy.hub.tabs.matches} · ${copy.account.title}`,
};

/** Me → Matches: every finished match, newest first, plus head-to-head. */
export default function MyMatchesPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <MatchesContent />
      </Suspense>
    </div>
  );
}

async function MatchesContent() {
  const viewer = await getViewer();
  if (!viewer) return <LoginCard next="/me/matches" />;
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
    getMatchStats(id),
  ]).catch(() => null);
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [ranking, matches, stats] = data;
  const groups = myMatches(id, matches, stats, ranking.tournaments);
  if (groups.length === 0)
    return <p className={`${card} text-muted`}>{copy.hub.noResults}</p>;
  const name = (pid: string) =>
    ranking.players.get(pid)?.name ?? copy.tournament.unknownPlayer;
  const profile = playerProfile(
    { ...ranking, playerId: id, matches },
    { kind: "all" },
  );

  return (
    <>
      {groups.map(({ tournament, matches: rows }) => (
        <section
          key={tournament.id}
          aria-labelledby={`t-${tournament.id}`}
          className="space-y-2"
        >
          <h2
            id={`t-${tournament.id}`}
            className="flex flex-wrap items-baseline gap-x-3"
          >
            <Link
              href={`/t/${tournament.id}`}
              className="font-display text-2xl font-bold uppercase hover:underline"
            >
              {tournament.name}
            </Link>
            <span className="text-sm text-muted">
              {formatDate(tournament.date)}
            </span>
          </h2>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {rows.map((m) => {
              const mine = m.p1 === id ? m.legsP1 : m.legsP2;
              const theirs = m.p1 === id ? m.legsP2 : m.legsP1;
              return (
                <li key={m.id}>
                  <Link
                    href={`/t/${tournament.id}/m/${m.id}`}
                    className="flex min-h-14 items-center justify-between gap-3 px-3 py-2 hover:bg-surface-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate">
                        <span className="text-muted">v </span>
                        <span className="font-semibold">
                          {name(m.opponentId)}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {copy.profile.stage[m.stage]}
                        {m.isManual
                          ? ` · ${copy.profile.manual}`
                          : ` · ${copy.hub.matchAverage(formatAverage(m.average))}`}
                      </span>
                    </span>
                    <span
                      className={`num shrink-0 rounded-md px-3 py-1 text-lg font-bold ${m.won ? "bg-win/20 text-win" : "bg-brand-red/15 text-alert"}`}
                      aria-label={`${m.won ? copy.profile.won : copy.profile.lost} ${mine}–${theirs}`}
                    >
                      {mine}–{theirs}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <HeadToHead profile={profile} name={name} />
    </>
  );
}
