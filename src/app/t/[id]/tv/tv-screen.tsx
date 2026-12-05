"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useMatchSync } from "@/components/scoreboard/use-match-sync";
import { Crest } from "@/components/crest";
import { MatchClock } from "@/components/match-clock";
import { StatusBadge } from "@/components/status-badge";
import { copy, formatAverage, roundLabel } from "@/lib/copy";
import { roundName } from "@/lib/domain/bracket";
import { suggestCheckout } from "@/lib/domain/checkout";
import type { StandingRow } from "@/lib/domain/groups";
import { lastVisit, matchState, matchSummary } from "@/lib/domain/match";
import { DAY_CATEGORIES, type DayCategory, type Highlight, type PodiumEntry, type SeasonHighlights } from "@/lib/domain/highlights";
import type { MatchRow, TournamentStatus } from "@/lib/domain/tournament";
import type { MatchVisits } from "@/lib/supabase/visits";

export type TvBoard = {
  board: number;
  live: {
    id: string;
    label: string;
    players: [string, string];
    startScore: number;
    bestOf: number;
    initial: MatchVisits;
    startedAt: string | null;
  } | null;
  next: { label: string; players: [string, string] } | null;
};

type Slide = "today" | "groups" | "bracket" | "season" | "ranking";

export type TvResult = {
  id: string;
  label: string;
  p1: string;
  p2: string;
  legsP1: number;
  legsP2: number;
  winnerSide: number;
};

export type TvUpNext = { id: string; label: string; players: [string, string]; blocked: boolean };

const SLIDE_MS = 12_000;

export function TvScreen({
  name,
  status,
  progress,
  winner,
  names,
  boards,
  tables,
  isRoundRobin,
  qualifiers,
  bracket,
  rounds,
  today,
  beers,
  season,
  upNext,
  ranking,
  latest,
}: {
  name: string;
  status: TournamentStatus;
  progress: { done: number; total: number };
  winner: string | null;
  names: Record<string, string>;
  boards: TvBoard[];
  tables: StandingRow[][];
  isRoundRobin: boolean;
  qualifiers: number;
  bracket: { columns: MatchRow[][]; third: MatchRow | null };
  rounds: number;
  today: Record<DayCategory, PodiumEntry[]>;
  /** Today's top 3 drinkers (opted-in players only). */
  beers: PodiumEntry[];
  season: SeasonHighlights | null;
  upNext: TvUpNext[];
  ranking: { playerId: string; name: string; position: number; points: number; average: number | null }[];
  latest: TvResult[];
}) {
  const slides = useMemo(() => {
    const list: Slide[] = [];
    if (DAY_CATEGORIES.some((c) => today[c].length > 0) || beers.length > 0) list.push("today");
    if (tables.length > 0) list.push("groups");
    if (bracket.columns.length > 0) list.push("bracket");
    if (season) list.push("season");
    if (ranking.length > 0) list.push("ranking");
    return list;
  }, [today, beers.length, tables.length, bracket.columns.length, season, ranking.length]);

  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, [slides.length]);
  const slide = slides[index % Math.max(1, slides.length)];
  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto_auto] gap-[1.2vh] p-[1.5vw]">
      <header className="flex items-center justify-between gap-[2vw]">
        <div className="flex min-w-0 items-center gap-[1.2vw]">
          <Crest height={120} sizeClass="h-[8vh] w-auto" priority />
          <div className="min-w-0">
            <p className="text-[0.9vw] font-semibold tracking-[0.25em] text-gold uppercase">{copy.fullName}</p>
            <div className="flex min-w-0 items-center gap-[1vw]">
              <h1 className="font-display truncate text-[2.6vw] leading-none tracking-wide uppercase">{name}</h1>
              <StatusBadge status={status} />
              {winner && (
                <span className="text-[1.6vw] font-semibold text-gold">{copy.tv.winner(names[winner] ?? "")}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex w-[22vw] shrink-0 items-center gap-[0.8vw]">
          <div className="h-[0.8vh] flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-gold" style={{ width: `${percent}%` }} />
          </div>
          <span className="num text-[1.3vw] text-muted">
            {progress.done}/{progress.total}
          </span>
        </div>
      </header>

      <main className="grid min-h-0 grid-cols-[3fr_2fr] gap-[1.5vw]">
        <section
          className="grid min-h-0 gap-[1.2vh]"
          style={{ gridTemplateRows: `repeat(${boards.length}, minmax(0, 1fr))` }}
        >
          {boards.map((b) =>
            b.live ? (
              <LiveBoard key={b.live.id} board={b.board} live={b.live} count={boards.length} />
            ) : (
              <FreeBoard key={`free-${b.board}`} board={b.board} next={b.next} />
            ),
          )}
        </section>

        <section className="flex min-h-0 flex-col rounded-[1vw] border border-line bg-surface p-[1.2vw]">
          {slide ? (
            <>
              <div className="mb-[1vh] flex items-center justify-between">
                <h2 className="text-[1.4vw] font-semibold tracking-wide text-muted uppercase">{copy.tv.slides[slide]}</h2>
                {slides.length > 1 && (
                  <span className="num text-[1.1vw] text-muted">{copy.tv.slideOf(index + 1, slides.length)}</span>
                )}
              </div>
              {slides.length > 1 && (
                <div className="mb-[1.2vh] h-[0.5vh] overflow-hidden rounded-full bg-surface-2">
                  <div
                    key={index}
                    className="tv-progress h-full bg-gold"
                    style={{ "--tv-slide-ms": `${SLIDE_MS}ms` } as CSSProperties}
                  />
                </div>
              )}
              <div className="min-h-0 flex-1 overflow-hidden">
                {slide === "groups" && (
                  <GroupsSlide tables={tables} names={names} qualifiers={qualifiers} isRoundRobin={isRoundRobin} />
                )}
                {slide === "bracket" && <BracketSlide bracket={bracket} rounds={rounds} names={names} />}
                {slide === "today" && <TodaySlide today={today} beers={beers} names={names} />}
                {slide === "season" && season && <SeasonSlide season={season} names={names} />}
                {slide === "ranking" && <RankingSlide ranking={ranking} />}
              </div>
            </>
          ) : (
            <p className="text-[1.4vw] text-muted">{copy.tv.noResults}</p>
          )}
        </section>
      </main>

      <UpNextRow upNext={upNext} />
      <ResultsTicker latest={latest} />
    </div>
  );
}

// ---------------------------------------------------------------
// Boards
// ---------------------------------------------------------------

function LiveBoard({ board, live, count }: { board: number; live: NonNullable<TvBoard["live"]>; count: number }) {
  const { visits } = useMatchSync(live.id, live.initial.visits);
  const setup = useMemo(
    () => ({ startScore: live.startScore, bestOf: live.bestOf, firstStarter: live.initial.firstStarter }),
    [live.startScore, live.bestOf, live.initial.firstStarter],
  );
  const state = useMemo(() => matchState(setup, visits), [setup, visits]);
  const summary = useMemo(() => matchSummary(visits), [visits]);
  const last = lastVisit(visits);
  // Remaining scores scale with the number of boards so all fit on one 16:9 screen.
  const big: CSSProperties = { fontSize: `min(6.5vw, ${30 / count}vh)` };

  return (
    <article className="flex min-h-0 flex-col rounded-[1vw] border border-line bg-surface p-[1vw]">
      <div className="flex items-baseline justify-between text-[1.2vw] text-muted">
        <span className="font-semibold tracking-wide uppercase">{copy.tv.board(board)}</span>
        <span className="flex items-baseline gap-[1vw]">
          <MatchClock startedAt={live.startedAt} />
          <span>{live.label}</span>
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-2 gap-[0.6vh]">
        {([0, 1] as const).map((side) => {
          const active = state.winner === null && state.toThrow === side;
          const remaining = state.remaining[side];
          const route = active && remaining <= 170 ? suggestCheckout(remaining) : null;
          const mine = last && last.player === side ? last : null;
          return (
            <div
              key={side}
              className={`flex min-h-0 items-center gap-[1.2vw] rounded-[0.7vw] border-l-[0.5vw] px-[1vw] ${
                active ? "border-gold bg-surface-2" : "border-transparent"
              } ${state.winner === side ? "text-win" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[2vw] leading-tight font-semibold">{live.players[side]}</p>
                <p className="text-[1.1vw] text-muted">
                  {copy.tv.average} <span className="num text-ink">{formatAverage(summary[side].average)}</span>
                  {mine && (
                    <>
                      {" · "}
                      {copy.tv.lastVisit}{" "}
                      <span className={`num ${mine.bust ? "text-alert" : "text-ink"}`}>
                        {mine.bust ? copy.scoring.bustEntry(mine.score) : mine.score}
                      </span>
                    </>
                  )}
                  {route && <span className="num ml-[0.6vw] text-win">{route.join(" ")}</span>}
                </p>
              </div>
              <span className="num rounded-[0.5vw] bg-bg px-[0.8vw] text-[2.6vw] font-bold" aria-label={`${copy.tv.legs} ${state.legsWon[side]}`}>
                {state.legsWon[side]}
              </span>
              <span className="num w-[11vw] text-right leading-none font-bold" style={big}>
                {remaining}
              </span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function FreeBoard({ board, next }: { board: number; next: TvBoard["next"] }) {
  return (
    <article className="relative flex min-h-0 flex-col justify-center overflow-hidden rounded-[1vw] border border-dashed border-line p-[1vw]">
      <Crest
        height={300}
        sizeClass="h-[130%] w-auto"
        className="pointer-events-none absolute top-1/2 right-[3%] -translate-y-1/2 opacity-[0.08]"
        decorative
      />
      <p className="relative text-[1.2vw] font-semibold tracking-wide text-muted uppercase">
        {copy.tv.board(board)} · {copy.tv.free}
      </p>
      {next && (
        <p className="relative mt-[0.6vh] truncate text-[2vw]">
          <span className="text-muted">{copy.tv.next}: </span>
          <span className="font-semibold">{next.players[0]}</span>
          <span className="text-muted"> {copy.tv.versus} </span>
          <span className="font-semibold">{next.players[1]}</span>
          <span className="ml-[0.8vw] text-[1.2vw] text-muted">{next.label}</span>
        </p>
      )}
    </article>
  );
}

// ---------------------------------------------------------------
// Rotating panel
// ---------------------------------------------------------------

function GroupsSlide({
  tables,
  names,
  qualifiers,
  isRoundRobin,
}: {
  tables: StandingRow[][];
  names: Record<string, string>;
  qualifiers: number;
  isRoundRobin: boolean;
}) {
  const cols = tables.length === 1 ? 1 : 2;
  const t = copy.tournament.table;
  return (
    <div className="grid h-full content-start gap-[1vw]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {tables.map((rows, g) => (
        <div key={g}>
          <p className="mb-[0.4vh] text-[1.2vw] font-semibold">
            {isRoundRobin ? copy.tournament.standings : copy.tournament.groupName(g)}
          </p>
          <table className="w-full text-[1.1vw]">
            <thead className="text-muted">
              <tr>
                <th className="w-[2vw] text-left font-medium">{t.pos}</th>
                <th className="text-left font-medium">{t.player}</th>
                <th className="text-right font-medium">{t.wins}</th>
                <th className="text-right font-medium">{t.diff}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.playerId} className={r.position <= qualifiers ? "text-ink" : "text-muted"}>
                  <td className={`num ${r.position <= qualifiers ? "text-win" : ""}`}>{r.position}</td>
                  <td className="truncate">{names[r.playerId]}</td>
                  <td className="num text-right">{r.wins}</td>
                  <td className="num text-right">{r.legDiff > 0 ? `+${r.legDiff}` : r.legDiff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function BracketSlide({
  bracket,
  rounds,
  names,
}: {
  bracket: { columns: MatchRow[][]; third: MatchRow | null };
  rounds: number;
  names: Record<string, string>;
}) {
  const player = (m: MatchRow, id: string | null) => (id ? names[id] : m.isBye ? copy.tournament.bye : copy.tournament.tbd);
  return (
    <div className="flex h-full gap-[0.8vw]">
      {bracket.columns.map((matches, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col">
          <p className="mb-[0.4vh] truncate text-[1vw] text-muted uppercase">{roundLabel(roundName(i + 1, rounds))}</p>
          <div className="flex flex-1 flex-col justify-around gap-[0.5vh]">
            {[...matches, ...(i === rounds - 1 && bracket.third ? [bracket.third] : [])].map((m) => (
              <div key={m.id} className="rounded-[0.5vw] bg-surface-2 px-[0.6vw] py-[0.4vh] text-[1vw]">
                {([0, 1] as const).map((side) => {
                  const id = side === 0 ? m.p1 : m.p2;
                  const won = m.status === "done" && !m.isBye && m.winnerId !== null && m.winnerId === id;
                  return (
                    <p key={side} className={`flex justify-between gap-[0.4vw] ${won ? "font-bold" : "text-muted"}`}>
                      <span className="truncate">{player(m, id)}</span>
                      {(m.status === "done" || m.status === "live") && !m.isBye && (
                        <span className="num">{side === 0 ? m.legsP1 : m.legsP2}</span>
                      )}
                    </p>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

const TODAY_FORMAT: Record<DayCategory, (v: number) => string> = {
  average: formatAverage,
  highestCheckout: String,
  bestLeg: copy.tournament.dartsCount,
  t180: String,
  t26: String,
  t41: String,
};

type TodayTile = DayCategory | "beers";

/** Today's top 3 per category: six tiles, plus a full-width beer tile once someone has one. */
function TodaySlide({
  today,
  beers,
  names,
}: {
  today: Record<DayCategory, PodiumEntry[]>;
  beers: PodiumEntry[];
  names: Record<string, string>;
}) {
  const tiles: TodayTile[] = beers.length > 0 ? [...DAY_CATEGORIES, "beers"] : [...DAY_CATEGORIES];
  const entries = (c: TodayTile) => (c === "beers" ? beers : today[c]);
  const format = (c: DayCategory, v: number) => TODAY_FORMAT[c](v);
  return (
    <div
      className="grid h-full grid-cols-2 gap-[0.8vw]"
      style={{ gridTemplateRows: `repeat(${Math.ceil(tiles.length / 2)}, minmax(0, 1fr))` }}
    >
      {tiles.map((c) => (
        <div
          key={c}
          className={`flex min-h-0 flex-col rounded-[0.8vw] bg-surface-2 px-[1vw] py-[0.8vh] ${
            c === "beers" ? "col-span-2" : ""
          }`}
        >
          <p className="text-[1.1vw] font-semibold tracking-wide text-muted uppercase">{copy.tv.today[c]}</p>
          {entries(c).length === 0 ? (
            <p className="mt-[0.6vh] text-[1.2vw] text-muted">{copy.tv.nobodyYet}</p>
          ) : (
            <ol
              className={`mt-[0.4vh] flex flex-1 ${
                c === "beers" ? "items-center justify-between gap-[1.5vw]" : "flex-col justify-around"
              }`}
            >
              {entries(c).map((e) => (
                <li
                  key={e.playerId}
                  className={`text-[1.35vw] leading-tight ${
                    // Beers sit side by side: place and count on top, the name below.
                    c === "beers"
                      ? "grid min-w-0 flex-1 grid-cols-[auto_1fr] items-baseline gap-x-[0.6vw]"
                      : "flex items-baseline gap-[0.6vw]"
                  }`}
                >
                  <span className={`num w-[1.4vw] font-bold ${e.position === 1 ? "text-gold" : "text-muted"}`}>
                    {e.position}
                  </span>
                  <span
                    className={`min-w-0 truncate ${c === "beers" ? "order-last col-span-2" : "flex-1"} ${
                      e.position === 1 ? "font-semibold" : ""
                    }`}
                  >
                    {names[e.playerId]}
                  </span>
                  <span className={`num font-bold ${e.position === 1 ? "text-gold" : ""}`}>
                    {c === "beers" ? copy.beers.count(e.value) : format(c, e.value)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
}

/** Season highlights: nine cards, each with the record and who holds it (ties: everyone). */
function SeasonSlide({ season, names }: { season: SeasonHighlights; names: Record<string, string> }) {
  const s = copy.tv.season;
  const who = (h: Highlight) => h.playerIds.map((id) => names[id] ?? "").join(", ");
  const cards: { key: string; label: string; h: Highlight | null; value: (v: number) => string; note?: string }[] = [
    { key: "leader", label: s.leader, h: season.leader, value: s.leaderValue, note: s.gap(season.leader?.gap ?? null) },
    { key: "elo", label: s.eloClimber, h: season.eloClimber, value: (v) => `+${v}` },
    { key: "checkout", label: s.highestCheckout, h: season.highestCheckout, value: String },
    { key: "average", label: s.bestDayAverage, h: season.bestDayAverage, value: formatAverage },
    { key: "t180", label: s.t180, h: season.t180, value: String },
    { key: "leg", label: s.bestLeg, h: season.bestLeg, value: copy.tournament.dartsCount },
    { key: "podiums", label: s.podiums, h: season.podiums, value: String },
    { key: "t26", label: s.t26, h: season.t26, value: String },
    { key: "t41", label: s.t41, h: season.t41, value: String },
    ...(season.beerChampion
      ? [{ key: "beers", label: s.beerChampion, h: season.beerChampion, value: String }]
      : []),
  ];
  return (
    <div className="flex h-full flex-col gap-[0.8vh]">
      <p className="text-[1.2vw] text-gold">{s.heading(season.year, season.tournaments)}</p>
      <div
        className="grid min-h-0 flex-1 grid-cols-3 gap-[0.7vw]"
        style={{ gridTemplateRows: `repeat(${Math.ceil(cards.length / 3)}, minmax(0, 1fr))` }}
      >
        {cards.map(({ key, label, h, value, note }) => (
          <div
            key={key}
            className={`flex min-h-0 min-w-0 flex-col justify-center rounded-[0.8vw] bg-surface-2 px-[0.9vw] py-[0.6vh] ${
              key === "beers" ? "col-span-3" : ""
            }`}
          >
            <p className="truncate text-[0.95vw] text-muted uppercase">{label}</p>
            <p className="num text-[2.4vw] leading-tight font-bold">{h ? value(h.value) : "–"}</p>
            <p className="line-clamp-2 text-[1.15vw] leading-tight">{h ? who(h) : copy.tv.nobodyYet}</p>
            {note && <p className="truncate text-[0.95vw] text-win">{note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function RankingSlide({
  ranking,
}: {
  ranking: { playerId: string; name: string; position: number; points: number; average: number | null }[];
}) {
  const c = copy.ranking.columns;
  return (
    <table className="w-full text-[1.4vw]">
      <thead className="text-[1vw] text-muted uppercase">
        <tr>
          <th className="w-[3vw] text-left font-medium">{c.pos}</th>
          <th className="text-left font-medium">{c.player}</th>
          <th className="text-right font-medium">{c.points}</th>
          <th className="text-right font-medium">{c.average}</th>
        </tr>
      </thead>
      <tbody>
        {ranking.map((r) => (
          <tr key={r.playerId} className="border-t border-line">
            <td className="num py-[0.3vh] font-bold">{r.position}</td>
            <td className="truncate">{r.name}</td>
            <td className="num text-right font-bold">{r.points}</td>
            <td className="num text-right text-muted">{formatAverage(r.average)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---------------------------------------------------------------
// Up next and results ticker
// ---------------------------------------------------------------

/** The next waiting matches after those shown on free boards. */
function UpNextRow({ upNext }: { upNext: TvUpNext[] }) {
  if (upNext.length === 0) return <div />;
  return (
    <section aria-label={copy.tv.upNext} className="flex min-w-0 items-center gap-[1vw] overflow-hidden">
      <h2 className="shrink-0 text-[1.2vw] font-semibold tracking-wide text-gold uppercase">{copy.tv.upNext}</h2>
      <ol className="grid min-w-0 flex-1 gap-[0.8vw]" style={{ gridTemplateColumns: `repeat(${upNext.length}, minmax(0, 1fr))` }}>
        {upNext.map((m, i) => (
          <li
            key={m.id}
            className={`min-w-0 rounded-[0.6vw] border border-line px-[0.9vw] py-[0.5vh] ${m.blocked ? "opacity-60" : "bg-surface"}`}
          >
            <p className="truncate text-[0.95vw] text-muted">
              <span className="num font-bold text-ink">{i + 1}.</span> {m.label}
              {m.blocked && <> · {copy.tv.upNextBlocked}</>}
            </p>
            <p className="truncate text-[1.25vw] leading-tight font-semibold">{m.players[0]}</p>
            <p className="truncate text-[1.25vw] leading-tight font-semibold">
              <span className="font-normal text-muted">{copy.tv.versus}</span> {m.players[1]}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Seconds of scrolling per result in the ticker. */
const TICKER_S_PER_RESULT = 6;

/**
 * The newest result stays pinned on the left (and glows when it arrives); the earlier ones
 * scroll past. With reduced motion, or only a few results, nothing moves.
 */
function ResultsTicker({ latest }: { latest: TvResult[] }) {
  const [newest, ...rest] = latest;
  const scroll = rest.length >= 3;
  return (
    <footer className="flex min-w-0 items-center gap-[1.2vw] overflow-hidden">
      <span className="shrink-0 text-[1.2vw] font-semibold tracking-wide text-muted uppercase">{copy.tv.latest}</span>
      {!newest ? (
        <span className="text-[1.2vw] text-muted">{copy.tv.noResults}</span>
      ) : (
        <>
          <div key={newest.id} className="tv-flash shrink-0 rounded-[0.6vw] border border-gold bg-surface-2 px-[0.9vw] py-[0.5vh] text-[1.3vw]">
            <span className="mr-[0.6vw] text-[0.9vw] font-bold tracking-wide text-gold uppercase">{copy.tv.justIn}</span>
            <ResultText r={newest} />
          </div>
          {rest.length > 0 && (
            <div className="min-w-0 flex-1 overflow-hidden">
              <ul
                className={`flex w-max ${scroll ? "tv-marquee" : ""}`}
                style={{ "--tv-marquee-ms": `${rest.length * TICKER_S_PER_RESULT * 1000}ms` } as CSSProperties}
              >
                {(scroll ? [...rest, ...rest] : rest).map((r, i) => (
                  <li
                    key={`${r.id}-${i}`}
                    aria-hidden={i >= rest.length || undefined}
                    // A margin, not a gap, so one copy is exactly half the track and the loop is seamless.
                    className="mr-[1.2vw] shrink-0 rounded-[0.6vw] bg-surface px-[0.9vw] py-[0.5vh] text-[1.2vw]"
                  >
                    <ResultText r={r} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </footer>
  );
}

function ResultText({ r }: { r: TvResult }) {
  return (
    <>
      <span className="text-muted">{r.label} · </span>
      <span className={r.winnerSide === 0 ? "font-bold" : ""}>{r.p1}</span>{" "}
      <span className="num font-bold text-gold">
        {r.legsP1}–{r.legsP2}
      </span>{" "}
      <span className={r.winnerSide === 1 ? "font-bold" : ""}>{r.p2}</span>
    </>
  );
}
