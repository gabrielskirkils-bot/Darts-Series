import { describe, expect, it } from "vitest";
import {
  eventEnd,
  googleCalendarUrl,
  icsEscape,
  icsFile,
  icsFold,
  icsTime,
  parseEventInput,
  registrationSummary,
  upcomingEvents,
  utcToZoned,
  zonedToUtc,
  zoneOffsetMinutes,
  type CalendarEvent,
  type Registration,
} from "./events";

const RIGA = "Europe/Riga";

describe("zoned time", () => {
  it("knows Riga winter and summer offsets", () => {
    expect(zoneOffsetMinutes(Date.parse("2027-01-15T12:00:00Z"), RIGA)).toBe(120);
    expect(zoneOffsetMinutes(Date.parse("2027-07-15T12:00:00Z"), RIGA)).toBe(180);
  });

  it("converts wall time to UTC in winter and summer", () => {
    expect(zonedToUtc("2027-01-15", "18:30", RIGA)).toBe("2027-01-15T16:30:00.000Z");
    expect(zonedToUtc("2027-07-15", "18:30", RIGA)).toBe("2027-07-15T15:30:00.000Z");
  });

  it("handles the days the clocks change", () => {
    // 28 Mar 2027: 03:00 → 04:00 local. 02:30 still exists (before the jump).
    expect(zonedToUtc("2027-03-28", "02:30", RIGA)).toBe("2027-03-28T00:30:00.000Z");
    expect(zonedToUtc("2027-03-28", "05:00", RIGA)).toBe("2027-03-28T02:00:00.000Z");
    // 31 Oct 2027: 04:00 → 03:00 local; evening is winter time again.
    expect(zonedToUtc("2027-10-31", "19:00", RIGA)).toBe("2027-10-31T17:00:00.000Z");
  });

  it("crosses midnight in UTC", () => {
    expect(zonedToUtc("2027-01-01", "01:00", RIGA)).toBe("2026-12-31T23:00:00.000Z");
  });

  it("rejects bad dates and times", () => {
    expect(zonedToUtc("2027-02-30", "18:00", RIGA)).toBeNull();
    expect(zonedToUtc("2027-1-5", "18:00", RIGA)).toBeNull();
    expect(zonedToUtc("2027-01-15", "24:00", RIGA)).toBeNull();
    expect(zonedToUtc("2027-01-15", "8:00", RIGA)).toBeNull();
  });

  it("goes back from UTC to wall time", () => {
    expect(utcToZoned("2027-01-15T16:30:00.000Z", RIGA)).toEqual({ date: "2027-01-15", time: "18:30" });
    expect(utcToZoned("2026-12-31T23:00:00.000Z", RIGA)).toEqual({ date: "2027-01-01", time: "01:00" });
    expect(utcToZoned("2027-07-15T15:30:00.000Z", RIGA)).toEqual({ date: "2027-07-15", time: "18:30" });
  });
});

describe("parseEventInput", () => {
  const base = { name: " SAL #3 ", date: "2027-01-15", time: "18:00", place: " Bar ", notes: "" };

  it("accepts a valid event and trims text", () => {
    expect(parseEventInput(base, RIGA)).toEqual({
      ok: true,
      value: { name: "SAL #3", startsAt: "2027-01-15T16:00:00.000Z", endsAt: null, place: "Bar", notes: null },
    });
  });

  it("names the bad field", () => {
    expect(parseEventInput({ ...base, name: "  " }, RIGA)).toEqual({ ok: false, error: "name" });
    expect(parseEventInput({ ...base, date: "2027-13-01" }, RIGA)).toEqual({ ok: false, error: "date" });
    expect(parseEventInput({ ...base, time: "" }, RIGA)).toEqual({ ok: false, error: "time" });
    expect(parseEventInput({ ...base, endTime: "25:00" }, RIGA)).toEqual({ ok: false, error: "endTime" });
  });

  it("takes an end time the same evening or after midnight", () => {
    const same = parseEventInput({ ...base, endTime: "23:30" }, RIGA);
    expect(same.ok && same.value.endsAt).toBe("2027-01-15T21:30:00.000Z");
    const late = parseEventInput({ ...base, endTime: "01:30" }, RIGA);
    expect(late.ok && late.value.endsAt).toBe("2027-01-15T23:30:00.000Z");
  });

  it("treats an end equal to the start as the next day", () => {
    const r = parseEventInput({ ...base, endTime: "18:00" }, RIGA);
    expect(r.ok && r.value.endsAt).toBe("2027-01-16T16:00:00.000Z");
  });

  it("cuts long text", () => {
    const r = parseEventInput({ ...base, name: "x".repeat(200) }, RIGA);
    expect(r.ok && r.value.name.length).toBe(80);
  });
});

describe("eventEnd and upcomingEvents", () => {
  const a = { id: "a", startsAt: "2027-01-15T16:00:00.000Z", endsAt: null };
  const b = { id: "b", startsAt: "2027-01-10T16:00:00.000Z", endsAt: "2027-01-10T17:00:00.000Z" };

  it("defaults to five hours", () => {
    expect(eventEnd(a)).toBe("2027-01-15T21:00:00.000Z");
    expect(eventEnd(b)).toBe("2027-01-10T17:00:00.000Z");
  });

  it("keeps events not over yet, soonest first", () => {
    expect(upcomingEvents([a, b], new Date("2027-01-01T00:00:00Z")).map((e) => e.id)).toEqual(["b", "a"]);
    // Running now still counts as upcoming.
    expect(upcomingEvents([a, b], new Date("2027-01-15T20:00:00Z")).map((e) => e.id)).toEqual(["a"]);
    expect(upcomingEvents([a, b], new Date("2027-01-15T21:00:00Z"))).toEqual([]);
  });
});

describe("registrationSummary", () => {
  const reg = (over: Partial<Registration>): Registration => ({
    playerId: "p",
    payment: "cash",
    plusOne: false,
    paid: false,
    createdAt: "2027-01-01T00:00:00Z",
    ...over,
  });

  it("counts an empty list", () => {
    expect(registrationSummary([])).toEqual({ players: 0, plusOnes: 0, people: 0, cash: 0, card: 0, paid: 0, unpaid: 0 });
  });

  it("counts players, guests, payment and paid", () => {
    const s = registrationSummary([
      reg({ playerId: "a", plusOne: true, paid: true }),
      reg({ playerId: "b", payment: "card" }),
      reg({ playerId: "c", payment: "card", plusOne: true }),
    ]);
    expect(s).toEqual({ players: 3, plusOnes: 2, people: 5, cash: 1, card: 2, paid: 1, unpaid: 2 });
  });
});

describe("calendar", () => {
  const event: CalendarEvent = {
    uid: "e1@sal-darts",
    title: "SAL #3, Riga; finals",
    startsAt: "2027-01-15T16:00:00.000Z",
    endsAt: "2027-01-15T21:00:00.000Z",
    location: "Bārs \"Dart\", Rīga",
    description: "Bring\nyour darts",
    url: "https://darts-series.vercel.app/e/e1",
  };

  it("formats UTC times", () => {
    expect(icsTime("2027-01-15T16:00:00.000Z")).toBe("20270115T160000Z");
  });

  it("escapes text", () => {
    expect(icsEscape("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const line = "DESCRIPTION:" + "ā".repeat(60);
    const folded = icsFold(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const [i, p] of parts.entries()) {
      expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
      if (i > 0) expect(p.startsWith(" ")).toBe(true);
    }
    expect(parts.map((p, i) => (i > 0 ? p.slice(1) : p)).join("")).toBe(line);
    expect(icsFold("SHORT")).toBe("SHORT");
  });

  it("builds a valid one-event file", () => {
    const ics = icsFile(event, new Date("2027-01-01T10:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:e1@sal-darts\r\n");
    expect(ics).toContain("DTSTAMP:20270101T100000Z\r\n");
    expect(ics).toContain("DTSTART:20270115T160000Z\r\n");
    expect(ics).toContain("DTEND:20270115T210000Z\r\n");
    expect(ics).toContain("SUMMARY:SAL #3\\, Riga\\; finals\r\n");
    expect(ics).toContain("DESCRIPTION:Bring\\nyour darts\r\n");
    expect(ics).not.toMatch(/[^\r]\n/);
  });

  it("leaves out empty fields", () => {
    const ics = icsFile({ ...event, location: null, description: null, url: null }, new Date(0));
    expect(ics).not.toContain("LOCATION:");
    expect(ics).not.toContain("URL:");
  });

  it("builds a Google Calendar link", () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20270115T160000Z/20270115T210000Z");
    expect(url.searchParams.get("text")).toBe(event.title);
    expect(url.searchParams.get("location")).toBe(event.location);
    expect(url.searchParams.get("details")).toContain(event.url);
  });
});
