"use client";

import { useSyncExternalStore } from "react";
import { copy, formatDuration } from "@/lib/copy";
import { matchDurationMs } from "@/lib/domain/match";

// One shared once-a-second tick for every clock on the page.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let now = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const getNow = () => now || Date.now();
// The server renders no time, so the first client render matches it.
const getServerNow = () => null;

/** Live match length ("12:34"), ticking once a second. Renders nothing without a start time. */
export function MatchClock({ startedAt, className = "" }: { startedAt: string | null; className?: string }) {
  const current = useSyncExternalStore(subscribe, getNow, getServerNow);
  if (!startedAt || current === null) return null;
  const ms = matchDurationMs({ startedAt }, current);
  if (ms === null) return null;
  return (
    <span className={`num tabular-nums ${className}`} aria-label={copy.matchClock(formatDuration(ms))}>
      <span aria-hidden>⏱ </span>
      {formatDuration(ms)}
    </span>
  );
}
