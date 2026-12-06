import Link from "next/link";
import type { ReactNode } from "react";
import { card } from "@/components/ui";
import { copy, formatAverage, formatEloChange } from "@/lib/copy";
import type { HubOverview, Opponent } from "@/lib/domain/hub";
import type { Movement } from "@/lib/domain/points";
import { formatDate } from "@/lib/time";

const sectionTitle = "font-display text-xl font-bold uppercase";

/** The bragging page: last result, ranking, best numbers, form and rivals. */
export function Overview({
  o,
  name,
}: {
  o: HubOverview;
  name: (id: string) => string;
}) {
  if (!o.lastResult)
    return <p className={`${card} text-muted`}>{copy.hub.noResults}</p>;
  const { lastResult, headline, form } = o;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <section className={`${card} space-y-1`} aria-labelledby="hub-last">
          <h2
            id="hub-last"
            className="text-xs font-semibold tracking-[0.2em] text-gold uppercase"
          >
            {copy.hub.lastResult}
          </h2>
          <p className="font-display text-4xl uppercase">
            {copy.hub.placeIn(lastResult.place)}
          </p>
          <p className="text-muted">
            <Link
              href={`/t/${lastResult.tournament.id}`}
              className="hover:text-ink hover:underline"
            >
              {lastResult.tournament.name}
            </Link>{" "}
            · {formatDate(lastResult.tournament.date)}
          </p>
          <p className="num flex gap-3 text-lg">
            <span className="text-gold">
              {copy.hub.pointsEarned(lastResult.points)}
            </span>
            {lastResult.eloChange !== null && (
              <span
                className={
                  lastResult.eloChange >= 0 ? "text-win" : "text-alert"
                }
              >
                Elo {formatEloChange(lastResult.eloChange)}
              </span>
            )}
          </p>
        </section>

        {o.ranking && (
          <section className={`${card} space-y-1`} aria-labelledby="hub-rank">
            <h2
              id="hub-rank"
              className="text-xs font-semibold tracking-[0.2em] text-gold uppercase"
            >
              {copy.hub.rankingTitle}
            </h2>
            <p className="font-display text-4xl uppercase">
              #{o.ranking.position}
            </p>
            <p className="text-muted">
              <MovementText m={o.ranking.movement} />{" "}
              <span className="text-sm">{copy.hub.movementHint}</span>
            </p>
          </section>
        )}
      </div>

      <section className={`${card} space-y-3`} aria-labelledby="hub-best">
        <h2 id="hub-best" className={sectionTitle}>
          {copy.hub.headlineTitle}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Big
            label={copy.hub.t180s}
            value={headline.t180}
            sub={
              o.season !== null
                ? copy.hub.t180Season(o.season, headline.t180Season)
                : undefined
            }
          />
          <Big
            label={copy.hub.highestCheckout}
            value={headline.highestCheckout?.value ?? "–"}
            sub={
              headline.highestCheckout
                ? copy.hub.atTournament(
                    headline.highestCheckout.tournament.name,
                  )
                : undefined
            }
          />
          <Big
            label={copy.hub.bestLeg}
            value={
              headline.bestLeg !== null
                ? copy.hub.bestLegValue(headline.bestLeg)
                : "–"
            }
          />
          <Big
            label={copy.hub.bestAverage}
            value={
              headline.bestAverage
                ? formatAverage(headline.bestAverage.value)
                : "–"
            }
            sub={
              headline.bestAverage
                ? copy.hub.atTournament(headline.bestAverage.tournament.name)
                : undefined
            }
          />
        </dl>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className={`${card} space-y-3`} aria-labelledby="hub-form">
          <h2 id="hub-form" className={sectionTitle}>
            {copy.hub.formTitle}
          </h2>
          <div>
            <p className="text-sm text-muted">{copy.hub.formLast5}</p>
            <ol className="mt-1 flex gap-1.5">
              {form.last5.map((r, i) => (
                <li
                  key={i}
                  className={`num grid size-9 place-items-center rounded-md font-bold ${r === "W" ? "bg-win/20 text-win" : "bg-brand-red/20 text-alert"}`}
                >
                  {r === "W" ? copy.hub.formWin : copy.hub.formLoss}
                </li>
              ))}
            </ol>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <Small
              label={copy.hub.formRecent}
              value={formatAverage(form.recentAverage)}
            />
            {o.season !== null && (
              <Small
                label={copy.hub.formSeason(o.season)}
                value={formatAverage(form.seasonAverage)}
              />
            )}
          </dl>
        </section>

        {(o.rival || o.bestAgainst) && (
          <section className={`${card} space-y-3`} aria-labelledby="hub-rival">
            <h2 id="hub-rival" className={sectionTitle}>
              {copy.hub.rivalTitle}
            </h2>
            {o.rival && (
              <OpponentLine
                label={copy.hub.rivalHint}
                o={o.rival}
                name={name}
              />
            )}
            {o.bestAgainst && (
              <OpponentLine
                label={copy.hub.bestAgainstTitle}
                o={o.bestAgainst}
                name={name}
              />
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function MovementText({ m }: { m: Movement }) {
  if (m.kind === "up")
    return <span className="num text-win">{copy.hub.movementUp(m.by)}</span>;
  if (m.kind === "down")
    return (
      <span className="num text-alert">{copy.hub.movementDown(m.by)}</span>
    );
  if (m.kind === "new")
    return <span className="text-gold">{copy.hub.movementNew}</span>;
  return <span>{copy.hub.movementSame}</span>;
}

function Big({
  label,
  value,
  sub,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
}) {
  return (
    <div className="rounded-lg bg-surface-2 p-3">
      <dt className="text-xs text-muted uppercase">{label}</dt>
      <dd className="num font-display text-3xl">{value}</dd>
      {sub && <dd className="truncate text-xs text-muted">{sub}</dd>}
    </div>
  );
}

function Small({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="num text-2xl">{value}</dd>
    </div>
  );
}

function OpponentLine({
  label,
  o,
  name,
}: {
  label: string;
  o: Opponent;
  name: (id: string) => string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <Link
          href={`/players/${o.opponentId}`}
          className="block truncate text-lg font-semibold hover:underline"
        >
          {name(o.opponentId)}
        </Link>
      </div>
      <p
        className={`num font-display text-3xl ${o.won >= o.lost ? "text-win" : "text-alert"}`}
      >
        {copy.hub.record(o.won, o.lost)}
      </p>
    </div>
  );
}
