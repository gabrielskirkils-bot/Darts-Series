// Checkout suggestions (SPEC section 4.7). The suggested route is the *easiest* one for
// amateurs, compared in this order:
//   1. fewest hard darts (trebles, 25, Bull, a double used before the last dart)
//   2. fewest darts
//   3. easiest setup: singles < T20 < T19 < T18 < other trebles < 25 < Bull < doubles
//   4. preferred finishing double (D20, D16, D8, …, Bull last)
// `minCheckoutDarts` is the true minimum number of darts, used to validate "darts used".

import { isFinishable } from "./rules";

export type Segment = { label: string; value: number };

/** `level`: how hard a setup dart is (0 = single); `cost`: fine-grained tie-break. */
type CostedSegment = Segment & { level: number; cost: number; hard: boolean };

/** Finishing doubles in order of preference. Bull is always last. */
const DOUBLE_PREFERENCE = [20, 16, 8, 18, 12, 10, 4, 14, 6, 19, 17, 15, 13, 11, 9, 7, 5, 3, 2, 1];

const FINISHING: CostedSegment[] = [
  ...DOUBLE_PREFERENCE.map((n, i) => ({ label: `D${n}`, value: n * 2, level: 0, cost: i, hard: false })),
  { label: "Bull", value: 50, level: 0, cost: DOUBLE_PREFERENCE.length, hard: true },
];

const SETUP: CostedSegment[] = (() => {
  const list: CostedSegment[] = [];
  const tiny = (n: number) => (20 - n) / 100; // bigger numbers first among equals
  for (let n = 20; n >= 1; n--) list.push({ label: `S${n}`, value: n, level: 0, cost: tiny(n), hard: false });
  for (let n = 20; n >= 1; n--) {
    const level = n === 20 ? 1 : n === 19 ? 2 : n === 18 ? 3 : 4;
    list.push({ label: `T${n}`, value: n * 3, level, cost: tiny(n), hard: true });
  }
  list.push({ label: "25", value: 25, level: 5, cost: 0, hard: true });
  list.push({ label: "Bull", value: 50, level: 6, cost: 0, hard: true });
  for (let n = 20; n >= 1; n--) list.push({ label: `D${n}`, value: n * 2, level: 7, cost: tiny(n), hard: true });
  return list;
})();

type Route = { darts: CostedSegment[]; finish: CostedSegment };

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);
const hardDarts = (route: Route) => route.darts.filter((d) => d.hard).length + (route.finish.hard ? 1 : 0);

/** Negative if `a` is the better route by everything except hardness. */
function compareByDarts(a: Route, b: Route): number {
  return (
    a.darts.length - b.darts.length ||
    sum(a.darts.map((d) => d.level)) - sum(b.darts.map((d) => d.level)) ||
    a.finish.cost - b.finish.cost ||
    sum(a.darts.map((d) => d.cost)) - sum(b.darts.map((d) => d.cost)) ||
    (a.darts[0]?.level ?? 0) - (b.darts[0]?.level ?? 0)
  );
}

/** Negative if `a` is easier: fewer hard darts first, then `compareByDarts`. */
function compareByEase(a: Route, b: Route): number {
  return hardDarts(a) - hardDarts(b) || compareByDarts(a, b);
}

/** Every route of up to three darts that finishes `remaining` on a double or Bull. */
function allRoutes(remaining: number): Route[] {
  const routes: Route[] = [];
  for (const finish of FINISHING) {
    const rest = remaining - finish.value;
    if (rest === 0) routes.push({ darts: [], finish });
    if (rest <= 0) continue;
    for (const a of SETUP) {
      if (a.value === rest) routes.push({ darts: [a], finish });
      for (const b of SETUP) {
        // Cheaper setup dart first, so each pair is listed once.
        if (a.value + b.value === rest && a.cost <= b.cost) routes.push({ darts: [a, b], finish });
      }
    }
  }
  return routes;
}

function best(routes: Route[], compare: (a: Route, b: Route) => number): Route | null {
  let result: Route | null = null;
  for (const route of routes) if (!result || compare(route, result) < 0) result = route;
  return result;
}

/** Biggest setup dart first (e.g. T20 S1 D20), then the finishing double. */
const label = (route: Route) => [
  ...[...route.darts].sort((x, y) => y.value - x.value).map((d) => d.label),
  route.finish.label,
];

const easiestCache = new Map<number, string[] | null>();
const fewestCache = new Map<number, 1 | 2 | 3 | null>();

/**
 * Suggested (easiest) checkout route for `remaining` (2–170): treble-free when possible,
 * e.g. 50 → ["S10", "D20"], 80 → ["S20", "S20", "D20"], 100 → ["T20", "D20"].
 * Returns null when the score can't be finished in three darts.
 */
export function suggestCheckout(remaining: number): string[] | null {
  if (easiestCache.has(remaining)) return easiestCache.get(remaining) ?? null;
  const route = isFinishable(remaining) ? best(allRoutes(remaining), compareByEase) : null;
  const result = route ? label(route) : null;
  easiestCache.set(remaining, result);
  return result;
}

/** Fewest darts that can finish `remaining`, or null if it can't be finished. */
export function minCheckoutDarts(remaining: number): 1 | 2 | 3 | null {
  if (fewestCache.has(remaining)) return fewestCache.get(remaining) ?? null;
  const route = isFinishable(remaining) ? best(allRoutes(remaining), compareByDarts) : null;
  const result = route ? ((route.darts.length + 1) as 1 | 2 | 3) : null;
  fewestCache.set(remaining, result);
  return result;
}
