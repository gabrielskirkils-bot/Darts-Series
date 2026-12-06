import Link from "next/link";
import type { ReactNode } from "react";
import { LineChart } from "@/components/line-chart";
import { PeriodPicker } from "@/components/period-picker";
import { copy, formatAverage, formatPercent } from "@/lib/copy";
import type { Period } from "@/lib/domain/points";
import type { PlayerProfile } from "@/lib/domain/ranking";
import { formatDate } from "@/lib/time";

/** Stats block shared by the public profile and Me → Stats, so both always show the same numbers. */
export function ProfileStats({
  profile,
  name,
  years,
  period,
  basePath,
  withMatches,
}: {
  profile: PlayerProfile;
  name: (id: string) => string;
  years: number[];
  period: Period;
  basePath: string;
  withMatches: boolean;
}) {
  return (
    <>
      {years.length > 1 && (
        <PeriodPicker basePath={basePath} years={years} period={period} />
      )}
      <StatTiles profile={profile} />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartOrNote
          title={copy.profile.eloChart}
          points={profile.eloSeries.map((p) => ({
            label: p.label ? formatDate(p.date) : copy.profile.chartStart,
            value: p.rating,
          }))}
          kind="elo"
        />
        <ChartOrNote
          title={copy.profile.averageChart}
          points={profile.averageSeries.map((p) => ({
            label: formatDate(p.date),
            value: p.average,
          }))}
          kind="average"
        />
      </div>
      <History profile={profile} />
      {withMatches && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Recent profile={profile} name={name} />
          <HeadToHead profile={profile} name={name} />
        </div>
      )}
    </>
  );
}

export function Tile({
  label,
  value,
  extra,
}: {
  label: string;
  value: string | number;
  extra?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3 sm:p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2">
        <span className="num text-3xl font-bold sm:text-4xl">{value}</span>
        {extra}
      </dd>
    </div>
  );
}

export function StatTiles({ profile }: { profile: PlayerProfile }) {
  const t = profile.tiles;
  const l = copy.profile.tiles;
  const tiles: [string, string][] = [
    [l.average, formatAverage(t.average)],
    [l.first9, formatAverage(t.first9)],
    [l.t180, String(t.t180)],
    [l.t140, String(t.t140)],
    [l.t100, String(t.t100)],
    [l.highestCheckout, t.highestCheckout ? String(t.highestCheckout) : "–"],
    [l.checkoutPercent, formatPercent(t.checkoutPercent)],
    [
      l.bestLeg,
      t.bestLeg === null ? "–" : copy.profile.bestLegValue(t.bestLeg),
    ],
    [
      l.matches,
      copy.profile.winLoss(t.record.matches.won, t.record.matches.lost),
    ],
    [l.legs, copy.profile.winLoss(t.record.legs.won, t.record.legs.lost)],
    [l.wins, String(t.wins)],
    [
      l.bestFinish,
      t.bestFinish === null ? "–" : copy.ranking.place(t.bestFinish),
    ],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map(([label, value]) => (
        <div
          key={label}
          className="rounded-lg border border-line bg-surface p-3"
        >
          <dt className="text-xs text-muted sm:text-sm">{label}</dt>
          <dd className="num text-2xl font-bold sm:text-3xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ChartOrNote({
  title,
  points,
  kind,
}: {
  title: string;
  points: { label: string; value: number }[];
  kind: "elo" | "average";
}) {
  if (points.length < 2) {
    return (
      <div className="rounded-xl border border-line bg-surface p-4">
        <p className="text-sm font-semibold tracking-wide text-muted uppercase">
          {title}
        </p>
        <p className="mt-2 text-sm text-muted">{copy.profile.chartTooFew}</p>
      </div>
    );
  }
  return <LineChart title={title} points={points} kind={kind} />;
}

export function History({ profile }: { profile: PlayerProfile }) {
  const c = copy.profile.historyColumns;
  const th = "px-2 py-2 text-right font-medium";
  return (
    <section aria-labelledby="history-title" className="space-y-2">
      <h2
        id="history-title"
        className="font-display text-2xl font-bold uppercase"
      >
        {copy.profile.history}
      </h2>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left">
          <thead className="bg-surface text-xs tracking-wide text-muted uppercase">
            <tr>
              <th className="px-2 py-2 font-medium">{c.date}</th>
              <th className="px-2 py-2 font-medium">{c.tournament}</th>
              <th className={th}>{c.place}</th>
              <th className={th}>{c.points}</th>
              <th className={th}>{c.average}</th>
              <th className={`${th} hidden sm:table-cell`}>{c.t180}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {profile.history.map((h) => (
              <tr key={h.tournament.id}>
                <td className="num px-2 py-2 whitespace-nowrap text-muted">
                  {formatDate(h.tournament.date)}
                </td>
                <td className="px-2 py-2">
                  <Link
                    href={`/t/${h.tournament.id}`}
                    className="font-semibold hover:underline"
                  >
                    {h.tournament.name}
                  </Link>
                </td>
                <td className="num px-2 text-right text-lg font-bold">
                  {copy.ranking.place(h.place)}
                </td>
                <td className="num px-2 text-right text-lg">{h.points}</td>
                <td className="num px-2 text-right text-lg">
                  {formatAverage(h.average)}
                </td>
                <td className="num hidden px-2 text-right text-lg sm:table-cell">
                  {h.t180}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Recent({
  profile,
  name,
}: {
  profile: PlayerProfile;
  name: (id: string) => string;
}) {
  return (
    <section aria-labelledby="recent-title" className="space-y-2">
      <h2
        id="recent-title"
        className="font-display text-2xl font-bold uppercase"
      >
        {copy.profile.recent}
      </h2>
      {profile.recent.length === 0 ? (
        <p className="text-muted">{copy.profile.none}</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {profile.recent.map((m) => {
            const mine = m.p1 === m.opponentId ? m.legsP2 : m.legsP1;
            const theirs = m.p1 === m.opponentId ? m.legsP1 : m.legsP2;
            return (
              <li
                key={m.id}
                className="flex items-center justify-between gap-3 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate">
                    <span className="text-muted">v </span>
                    <Link
                      href={`/players/${m.opponentId}`}
                      className="font-semibold hover:underline"
                    >
                      {name(m.opponentId)}
                    </Link>
                  </p>
                  <p className="truncate text-xs text-muted">
                    {formatDate(m.tournament.date)} · {m.tournament.name} ·{" "}
                    {copy.profile.stage[m.stage]}
                    {m.isManual && ` · ${copy.profile.manual}`}
                  </p>
                </div>
                <Link
                  href={`/t/${m.tournament.id}/m/${m.id}`}
                  className={`num inline-flex min-h-11 shrink-0 items-center rounded-md px-3 text-lg font-bold hover:ring-1 hover:ring-current ${
                    m.won ? "bg-win/20 text-win" : "bg-brand-red/15 text-alert"
                  }`}
                  aria-label={`${m.won ? copy.profile.won : copy.profile.lost} ${mine}–${theirs} · ${copy.matchDetail.details}`}
                >
                  {mine}–{theirs}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function HeadToHead({
  profile,
  name,
}: {
  profile: PlayerProfile;
  name: (id: string) => string;
}) {
  const c = copy.profile.h2hColumns;
  return (
    <section aria-labelledby="h2h-title" className="space-y-2">
      <h2 id="h2h-title" className="font-display text-2xl font-bold uppercase">
        {copy.profile.headToHead}
      </h2>
      {profile.headToHead.length === 0 ? (
        <p className="text-muted">{copy.profile.none}</p>
      ) : (
        <table className="w-full overflow-hidden rounded-xl border border-line text-left">
          <thead className="bg-surface text-xs tracking-wide text-muted uppercase">
            <tr>
              <th className="px-3 py-2 font-medium">{c.opponent}</th>
              <th className="px-3 py-2 text-right font-medium">{c.record}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {profile.headToHead.map((h) => (
              <tr key={h.opponentId}>
                <td className="px-3 py-2">
                  <Link
                    href={`/players/${h.opponentId}`}
                    className="font-semibold hover:underline"
                  >
                    {name(h.opponentId)}
                  </Link>
                </td>
                <td className="num px-3 text-right text-lg">
                  {copy.profile.winLoss(h.won, h.lost)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
