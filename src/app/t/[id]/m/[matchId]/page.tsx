import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MatchClock } from "@/components/match-clock";
import { alertError, card } from "@/components/ui";
import { copy, formatAverage, formatDuration, matchLabel, withRank } from "@/lib/copy";
import { legSheets, matchDurationMs, matchSummary, type HistoryRow, type Side } from "@/lib/domain/match";
import { getAllTimeRanks } from "@/lib/supabase/ranking";
import { createClient } from "@/lib/supabase/server";
import { getTournament, getTournamentName } from "@/lib/supabase/tournaments";
import { fetchMatchVisits } from "@/lib/supabase/visits";
import { formatDate } from "@/lib/time";
import { LiveRefresh } from "../../live-refresh";

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: PageProps<"/t/[id]/m/[matchId]">): Promise<Metadata> {
  const { id } = await params;
  const name = UUID_RE.test(id) ? await getTournamentName(id).catch(() => null) : null;
  return name ? { title: `${copy.matchDetail.details} · ${name}` } : {};
}

/** One match, visit by visit (public, no login). */
export default function MatchPage({ params }: PageProps<"/t/[id]/m/[matchId]">) {
  return (
    <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
      <MatchContent params={params} />
    </Suspense>
  );
}

async function MatchContent({ params }: { params: PageProps<"/t/[id]/m/[matchId]">["params"] }) {
  const { id, matchId } = await params;
  if (!UUID_RE.test(id) || !UUID_RE.test(matchId)) notFound();

  const db = await createClient();
  const data = await Promise.all([
    getTournament(id),
    fetchMatchVisits(db, matchId),
    getAllTimeRanks().catch((): Record<string, number> => ({})),
  ]).catch(() => null);
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [t, { firstStarter, visits }, ranks] = data;
  const match = t?.matches.find((m) => m.id === matchId);
  if (!t || !match || match.isBye || !match.p1 || !match.p2) notFound();

  const d = copy.matchDetail;
  const names = Object.fromEntries(t.entrants.map((e) => [e.playerId, e.name]));
  const players = [match.p1, match.p2] as const;
  const plain = [names[match.p1] ?? copy.tournament.unknownPlayer, names[match.p2] ?? copy.tournament.unknownPlayer];
  const legs = legSheets({ startScore: match.startScore, bestOf: match.bestOf, firstStarter }, visits);
  const summary = matchSummary(visits);
  const live = match.status === "live";
  const done = match.status === "done";
  // Finished matches have a fixed length; a live one gets a ticking clock instead.
  const duration = done ? matchDurationMs(match, 0) : null;

  return (
    <div className="space-y-5">
      {live && <LiveRefresh tournamentId={t.id} />}
      <Link href={`/t/${t.id}`} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {d.back(t.name)}
      </Link>

      <header className={`${card} space-y-3`}>
        <p className="text-sm text-muted">
          {matchLabel(match, t.ko?.rounds ?? 0)}
          {live && <span className="ml-2 font-semibold text-alert uppercase">● {copy.tournament.lists.live}</span>}
        </p>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <PlayerHeading
            id={players[0]}
            name={withRank(plain[0]!, ranks[players[0]])}
            won={done && match.winnerId === players[0]}
          />
          <span className="num text-center text-4xl font-bold sm:text-5xl">
            {match.legsP1}–{match.legsP2}
          </span>
          <PlayerHeading
            id={players[1]}
            name={withRank(plain[1]!, ranks[players[1]])}
            won={done && match.winnerId === players[1]}
            alignRight
          />
        </div>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <div className="flex gap-2">
            <dt className="text-muted">{d.format}</dt>
            <dd>{copy.tournament.bestOf(match.startScore, match.bestOf)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted">{d.played}</dt>
            <dd>{formatDate(t.date)}</dd>
          </div>
          {(duration !== null || live) && (
            <div className="flex gap-2">
              <dt className="text-muted">{d.duration}</dt>
              <dd className="num">
                {live ? <MatchClock startedAt={match.startedAt ?? null} /> : formatDuration(duration)}
              </dd>
            </div>
          )}
        </dl>
      </header>

      {match.isManual ? (
        <p className="rounded-lg border border-line bg-surface p-4 text-muted">{d.manual}</p>
      ) : legs.length === 0 ? (
        <p className="text-muted">{match.status === "pending" ? d.notStarted : d.noVisits}</p>
      ) : (
        <>
          <section aria-labelledby="match-stats" className={card}>
            <h2 id="match-stats" className="mb-2 text-sm font-semibold tracking-wide text-muted uppercase">
              {d.summary}
            </h2>
            <table className="w-full">
              <thead className="sr-only">
                <tr>
                  <th>{plain[0]}</th>
                  <th>{d.summary}</th>
                  <th>{plain[1]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(
                  [
                    [d.stat.average, (s: Side) => formatAverage(summary[s].average)],
                    [d.stat.t180, (s: Side) => String(summary[s].t180)],
                    [d.stat.highestCheckout, (s: Side) => (summary[s].highestCheckout ? String(summary[s].highestCheckout) : "–")],
                    [d.stat.doubles, (s: Side) => d.doubles(summary[s].checkouts, summary[s].dartsAtDouble)],
                  ] as const
                ).map(([name, value]) => (
                  <tr key={name}>
                    <td className="num w-1/3 py-2 text-left text-lg font-semibold">{value(0)}</td>
                    <th scope="row" className="py-2 text-center text-sm font-normal text-muted">
                      {name}
                    </th>
                    <td className="num w-1/3 py-2 text-right text-lg font-semibold">{value(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="match-legs" className="space-y-3">
            <h2 id="match-legs" className="font-display text-2xl uppercase">
              {d.legs}
            </h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {legs.map((leg) => (
                <article key={leg.legNo} className={card} aria-labelledby={`leg-${leg.legNo}`}>
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                    <h3 id={`leg-${leg.legNo}`} className="font-semibold">
                      {d.leg(leg.legNo)}
                    </h3>
                    <p className="text-sm text-muted">
                      {leg.winner !== null
                        ? d.legWon(plain[leg.winner]!, leg.darts[leg.winner], leg.checkout)
                        : d.legOpen}
                    </p>
                  </div>
                  <p className="mb-2 text-xs text-muted">{d.legStarted(plain[leg.starter]!)}</p>
                  <table className="w-full text-right">
                    <thead className="text-xs text-muted uppercase">
                      <tr>
                        <th scope="col" className="w-8 py-1 text-left font-medium">
                          {d.columns.round}
                        </th>
                        {([0, 1] as const).map((side) => (
                          <th key={side} scope="colgroup" colSpan={2} className="truncate py-1 pl-2 font-medium normal-case">
                            {plain[side]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60">
                      {leg.rounds.map((round, i) => (
                        <tr key={i}>
                          <td className="num py-1 text-left text-muted">{i + 1}</td>
                          {round.map((v, side) => (
                            <VisitCells key={side} visit={v} />
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function PlayerHeading({ id, name, won, alignRight = false }: { id: string; name: string; won: boolean; alignRight?: boolean }) {
  return (
    <Link
      href={`/players/${id}`}
      className={`min-w-0 font-display text-xl break-words uppercase hover:underline sm:text-3xl ${
        alignRight ? "text-right" : ""
      } ${won ? "text-gold" : ""}`}
    >
      {name}
      {won && <span className="sr-only"> ({copy.tournament.winner})</span>}
    </Link>
  );
}

/** "Scored" and "Left" cells for one player's visit in a round. */
function VisitCells({ visit }: { visit: HistoryRow | null }) {
  const d = copy.matchDetail;
  if (!visit) return <td colSpan={2} />;
  const scoreClass = visit.bust
    ? "text-alert line-through"
    : visit.isCheckout
      ? "font-bold text-win"
      : visit.score >= 100
        ? "font-semibold text-gold"
        : "";
  return (
    <>
      <td className={`num py-1 pl-2 ${scoreClass}`}>
        {visit.score}
        {visit.bust && <span className="sr-only"> ({d.bust})</span>}
        {visit.isCheckout && <span className="sr-only"> ({d.checkout})</span>}
      </td>
      <td className="num py-1 pl-2 text-muted">{visit.remainingAfter}</td>
    </>
  );
}
