# Player hub on Me + join requests — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `/me` into a tabbed player hub (Overview · Stats · Matches · Settings, + League for organizers) and let brand-new people request to join.

**Architecture:** Nested App Router pages under `src/app/me/` share a `layout.tsx` with a tab bar; each tab fetches only its own data inside `<Suspense>`. All numbers come from pure functions in `src/lib/domain/` (tested with Vitest). Join requests, private phones and the per-match average live in one new migration (0013) with RLS and `security definer` functions.

**Tech Stack:** Next.js 16 App Router (cacheComponents), TypeScript strict, Tailwind 4, Supabase (Postgres, Auth, Storage), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-player-hub-design.md` (read it first; this plan argues from it). Also `CLAUDE.md` and `SPEC.md` 4.14/4.15.

## Global Constraints

- English everywhere; every UI string in `src/lib/copy.ts`.
- No stats or standings computed in components — only in `src/lib/domain/` or SQL views; every domain function has a `*.test.ts` next to it.
- No `Date.now()` / `new Date()` in domain code; pass `now` in. In server components call `await connection()` before reading the clock.
- Request data goes inside `<Suspense>` (cacheComponents). Server actions call `refresh()`.
- Schema changes only as `supabase/migrations/0013_player_hub.sql`, applied through the Supabase MCP; patch `src/lib/supabase/types.ts` by hand. Never edit 0001–0012.
- Every new public-schema table has RLS on; every `security definer` function sets `search_path = ''` (or `public`) and checks `auth.uid()` / `is_organizer()` itself.
- Phone numbers: readable only by organizers and the linked player for their own row. Never in a view, public function or anonymous response.
- Tap targets ≥ 56 px; works on phone portrait (375×812) and tablet landscape (1024×768); respects `prefers-reduced-motion`.
- TV and public pages keep working without login. `/settings` must redirect (permanent) to `/me/league`.
- Organizer emails and real phone numbers never go into migrations, tests or git.
- Done = `npm run lint && npm run typecheck && npm test && npm run test:e2e` green, production build passes, checked in the browser at both sizes.

## Review Focus

1. **A player with no finished matches** opens every tab → friendly empty states, no crash, no `NaN`/`null` shown. (Task 2 tests `overview` on empty data; Task 5 e2e not possible without login → covered by domain tests.)
2. **Phone leakage**: an anonymous or non-organizer client selects `player_contacts` / `join_requests` of someone else → gets zero rows. (Task 1 rolled-back SQL test.)
3. **Double requests**: a user with an open link request submits a join request (and vice versa) → only the newest exists. (Task 1 SQL test.)
4. **Approve with a name that already exists exactly** → clear error shown, nothing half-created (no player without link, request still there). (Task 1 SQL test: transaction rolls back.)
5. **Old links**: `/settings` bookmarks and the "Results are in" push → land on `/me/league` and `/me`. (Task 7 e2e for redirect; Task 4 changes push URL.)

---

### Task 1: Migration 0013 — join requests, contacts, per-match stats

**Files:**
- Create: `supabase/migrations/0013_player_hub.sql`
- Modify: `src/lib/supabase/types.ts`

**Interfaces:**
- Produces (SQL):
  - table `join_requests(user_id uuid pk → auth.users on delete cascade, full_name text not null, nickname text, phone text, photo_path text, email text, created_at timestamptz default now())`; RLS select: `user_id = auth.uid() or is_organizer()`; no write policies.
  - table `player_contacts(player_id uuid pk → players on delete cascade, phone text not null, updated_at timestamptz default now())`; RLS select: `is_organizer() or exists(players p where p.id = player_id and p.user_id = auth.uid())`; no write policies.
  - functions (all `security definer`, `search_path` set, `grant execute … to authenticated`, `revoke … from anon, public`):
    - `request_to_join(p_name text, p_nickname text, p_phone text, p_photo text) returns void` — P0001 if already linked; 22023 if name not 2–60 chars after trim or phone not `^[0-9 +\-]{6,20}$`; deletes own `player_claims`; upsert own row (email from JWT).
    - `cancel_join_request() returns void`.
    - `approve_join_request(p_user uuid, p_name text) returns uuid` (new player id) — organizer only (42501); P0002 no request; P0001 user already linked; inserts player (active, elo = settings start), sets `user_id`, inserts contact if phone, deletes request and that user's claims. Unique-name clash raises 23505 and rolls everything back.
    - `link_join_request(p_user uuid, p_player uuid) returns void` — organizer; P0001 if player has an account or user linked; links; inserts contact only if the player has none; deletes request + claims. Returns nothing; the server action handles the photo.
    - `reject_join_request(p_user uuid) returns void` — organizer.
    - `set_my_phone(p_phone text) returns void` — linked player; empty/null deletes the row; same phone check.
    - `set_player_phone(p_player uuid, p_phone text) returns void` — organizer; same rules.
    - `request_player_link` replaced (`create or replace`, same signature) so it also deletes the caller's `join_requests` row.
  - storage bucket `join-photos` (private, 1 MB, image/webp + image/jpeg); policies: insert/delete where `(storage.foldername(name))[1] = auth.uid()::text`; select for that user or `is_organizer()`; organizers may delete any.
  - view `player_match_stats` (`security_invoker = true`): `match_id, tournament_id, player_id, points, darts` from done matches' visits (bust → 0 points), same player mapping as `player_tournament_stats`.

- [ ] **Step 1:** Write the migration; apply with `mcp__supabase__apply_migration` (name `player_hub`).
- [ ] **Step 2:** Run rolled-back DO-block tests via `mcp__supabase__execute_sql` (pattern: `set local role authenticated; perform set_config('request.jwt.claims', …, true); … raise exception 'RESULT (rolled back): %'`), asserting:
  - anon and a non-organizer user see 0 rows from `join_requests` (other user's) and `player_contacts`;
  - `request_to_join` then `request_player_link` leaves 0 join rows and 1 claim; the reverse leaves 1 join row and 0 claims;
  - `approve_join_request` with a name equal to an existing player raises 23505 and the request still exists afterwards;
  - `set_player_phone` as non-organizer raises 42501.
  Expected: each block ends with the `RESULT` message showing the asserted values.
- [ ] **Step 3:** Run `mcp__supabase__get_advisors`-equivalent check (`list_tables` + query `pg_proc` for definer functions without `proconfig`) → none new.
- [ ] **Step 4:** Add the two tables, the view and the eight functions to `src/lib/supabase/types.ts`; `npm run typecheck` passes.
- [ ] **Step 5:** Commit `feat(db): join requests, private phones, per-match stats (0013)`.

### Task 2: Domain — hub overview

**Files:**
- Create: `src/lib/domain/hub.ts`, `src/lib/domain/hub.test.ts`

**Interfaces:**
- Consumes: `ProfileData`, `playerProfile`, `rankingView`, `FinishedTournament` (`ranking.ts`); `seasonYear` (`highlights.ts`); `combineTotals`, `threeDartAverage` (`stats.ts`).
- Produces:
  ```ts
  export type HubOverview = {
    lastResult: { tournament: FinishedTournament; place: number; points: number; eloChange: number | null } | null;
    ranking: { position: number; movement: number | null } | null; // movement: + = climbed, null = no previous
    headline: {
      t180: number; t180Season: number;
      highestCheckout: { value: number; tournament: FinishedTournament } | null;
      bestLeg: number | null;
      bestAverage: { value: number; tournament: FinishedTournament } | null;
    };
    form: { last5: ("W" | "L")[]; recentAverage: number | null; seasonAverage: number | null };
    rival: { opponentId: string; won: number; lost: number } | null;
    bestAgainst: { opponentId: string; won: number; lost: number } | null;
    season: number | null;
  };
  export function hubOverview(data: ProfileData, today: string): HubOverview; // today = "YYYY-MM-DD" (Riga)
  ```
- Rules: all-time unless "Season"; season = `seasonYear(data.tournaments, today)`. Ranking movement = all-time position now minus position before the player's last finished tournament (positive = climbed). `recentAverage` = average over the player's last 3 tournaments with visits; `seasonAverage` over the season. Rival = most matches played; tie → most recent meeting. `bestAgainst` = most wins (tie → fewer losses), omitted (`null`) when same opponent as rival. `bestAverage` ignores tournaments with fewer than `MIN_AVERAGE_DARTS` darts. Matches with `isManual` count for W/L but not averages (they have no visits).

- [ ] **Step 1:** Write tests in `hub.test.ts` with a small fixture builder (3 tournaments across two years, 3 opponents):
  - `empty player → lastResult null, ranking null, last5 [], rival null, headline t180 0`;
  - `last5 newest first, max 5`;
  - `ranking movement +2 when climbing from 4th to 2nd`, `null after the first tournament`;
  - `rival tie → most recent opponent`; `bestAgainst null when equal to rival`;
  - `season uses newest year with a finished tournament (January shows last year)`;
  - `bestAverage skips a tournament under 30 darts`;
  - `manual match counts in last5 but not averages`;
  - `archived opponent still appears as rival`.
- [ ] **Step 2:** `npx vitest run src/lib/domain/hub.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `hubOverview` reusing `playerProfile(data, { kind: "all" })` for tiles/headToHead/recent where they already exist (check the `Period` shape in `ranking.ts`).
- [ ] **Step 4:** Test passes; `npm test` all green.
- [ ] **Step 5:** Commit `feat(domain): hub overview`.

### Task 3: Domain — join request parsing, similar players, match averages

**Files:**
- Modify: `src/lib/domain/account.ts`, `src/lib/domain/account.test.ts`
- Create: `src/lib/domain/matches.ts`, `src/lib/domain/matches.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // account.ts
  export type JoinInput = { fullName: string; nickname: string | null; phone: string | null };
  export type JoinError = "nameLength" | "phoneFormat" | "nicknameLength";
  export function parseJoinRequest(raw: { fullName?: unknown; nickname?: unknown; phone?: unknown }):
    { ok: true; value: JoinInput } | { ok: false; error: JoinError };
  export function parsePhone(raw: unknown): { ok: true; value: string | null } | { ok: false }; // "" → null
  export function normalizeName(name: string): string; // NFD, strip diacritics, lowercase, collapse spaces
  export function similarPlayers<T extends { name: string }>(name: string, players: readonly T[]): T[];
  // matches.ts
  export type MatchRow = ProfileMatch & { average: number | null; opponentId: string; won: boolean };
  export function myMatches(playerId: string, matches: readonly ProfileMatch[],
    stats: readonly { matchId: string; playerId: string; points: number; darts: number }[],
    tournaments: readonly FinishedTournament[]): { tournament: FinishedTournament; matches: MatchRow[] }[];
  ```
- Values: name 2–60 chars trimmed; nickname ≤ 30; phone `^[0-9 +\-]{6,20}$` after trim. Similar = equal normalized names, or one normalized name contains the other's surname and first initial matches; max 5, exact matches first. `myMatches` groups by tournament newest first; matches inside newest `finishedAt` first.

- [ ] **Step 1:** Tests: `"Emils Blums" similar to "Emīls Blūms"`; `"  Anna   Ozola " normalizes to "anna ozola"`; `phone "+371 2000 0000" ok`, `"abc" phoneFormat`, `"" → null`; `name "A" nameLength`; `myMatches groups by tournament newest first`, `average null for manual match`, `opponentId/won from player's side`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run → PASS; `npm test` green.
- [ ] **Step 5:** Commit `feat(domain): join request parsing, similar players, match list`.

### Task 4: Me layout, tab bar, Overview

**Files:**
- Create: `src/app/me/layout.tsx`, `src/components/me-tabs.tsx`, `src/app/me/overview.tsx`, `src/lib/supabase/hub.ts`
- Modify: `src/app/me/page.tsx` (becomes Overview), `src/lib/copy.ts` (section `hub`), `src/lib/notifications.ts` (results push URL → `/me`), `src/components/site-header.tsx` (remove Settings link; badge on Me for organizers with open requests)

**Interfaces:**
- Consumes: `hubOverview` (Task 2); `getViewer`, `getMyAccount`, `getRankingData`, `getPlayerMatches`, `listEventsSince`, existing `SignUp`/event components, `BeerCounter`.
- Produces:
  - `MeTabs({ tabs }: { tabs: { href: string; label: string }[] })` — client component, `usePathname()` for `aria-current="page"`, horizontal scroll on phones, each link `min-h-14`.
  - `meTabsFor(viewer: Viewer, linked: boolean): { href; label }[]` in `src/lib/supabase/hub.ts` (pure enough to unit-test? keep it trivial: linked → overview, stats, matches, settings; not linked → overview, settings; organizer → + league).
  - `countOpenRequests(): Promise<number>` (join + link requests; organizer only, 0 otherwise) in `src/lib/supabase/hub.ts`.
- Layout: not logged in → the existing login card with `next` = current tab (layout can't read pathname; render the card in each page via a shared `<LoginCard next="/me/…"/>` instead, layout shows tabs only for viewers).
- Overview sections in this order: Link-your-player card (unlinked only, Task 6 fills option 3) · Last result · Ranking · Headline numbers · Form · Rival / best against · Next event · Beer counter.

- [ ] **Step 1:** Build layout + tabs + Overview using `HubOverview`; move the current unlinked flow (invite code, claim, pending) into the Overview page.
- [ ] **Step 2:** `npm run typecheck && npm run lint` clean.
- [ ] **Step 3:** Browser check `/me` logged out at 375×812 and 1024×768 (login card); logged-in views via the temporary `/*TEMP*/` fixture technique (render `<Overview>` with a fixture), then remove every `TEMP` line (`grep -c TEMP` → 0).
- [ ] **Step 4:** Commit `feat(me): tabbed hub layout and overview`.

### Task 5: Stats and Matches tabs; shared profile components

**Files:**
- Create: `src/components/profile/stat-tiles.tsx`, `src/components/profile/charts.tsx`, `src/components/profile/history.tsx`, `src/components/profile/head-to-head.tsx`, `src/app/me/stats/page.tsx`, `src/app/me/matches/page.tsx`, `src/lib/supabase/matches.ts`
- Modify: `src/app/players/[id]/page.tsx` (import the moved components; no visual change)

**Interfaces:**
- Consumes: `playerProfile`, `PeriodPicker`, `myMatches` (Task 3), view `player_match_stats` (Task 1).
- Produces: `StatTiles`, `ChartOrNote`, `History`, `HeadToHead`, `Recent` moved verbatim from `players/[id]/page.tsx` with the same props; `getMatchStats(playerId: string): Promise<{ matchId; playerId; points; darts }[]>` in `src/lib/supabase/matches.ts`.
- `/me/stats` supports `?year=` exactly like `/players/[id]` (period picker `basePath="/me/stats"`). `/me/matches`: tournaments as sections, each match row links to `/t/[id]/m/[matchId]`, then the full head-to-head table.

- [ ] **Step 1:** Move components; `/players/[id]` renders identically (compare `get_page_text` before/after for one player).
- [ ] **Step 2:** Build both pages; unlinked or logged out → link/login card.
- [ ] **Step 3:** typecheck, lint, `npm test` green.
- [ ] **Step 4:** Commit `feat(me): stats and matches tabs`.

### Task 6: Settings tab, join request flow, phones

**Files:**
- Create: `src/app/me/settings/page.tsx`, `src/app/me/join-form.tsx`, `src/components/join-photo.tsx`
- Modify: `src/app/me/actions.ts`, `src/app/me/account-forms.tsx`, `src/app/me/overview.tsx` (option 3 + pending join state), `src/components/photo-editor.tsx` (export the `shrink` helper), `src/app/players/[id]/page.tsx` + `player-admin.tsx` (organizer phone field), `src/app/players/actions.ts`, `src/lib/copy.ts`

**Interfaces:**
- Consumes: `parseJoinRequest`, `parsePhone` (Task 3); RPCs from Task 1.
- Produces (server actions, return `AccountResult`):
  `requestToJoin(_prev, formData)`, `cancelJoinRequest()`, `setMyPhone(_prev, formData)` in `me/actions.ts`; `setPlayerPhone(playerId: string, phone: string)` in `players/actions.ts`.
- `JoinPhoto` uploads to bucket `join-photos` at `<user id>/<Date.now()>.<ext>` using `shrink`; the path goes into the form as a hidden field.
- Settings page: photo + nickname + beer opt-in (existing forms) · phone · notifications + install · "Logged in as" · log out. Unlinked: install + logged in as + log out only.
- Organizer phone field sits in the organizer panel on `/players/[id]`; phone is fetched only when `viewer.isOrganizer`.

- [ ] **Step 1:** Implement; error codes from RPCs map to copy (22023 → field error, P0001 → already linked).
- [ ] **Step 2:** typecheck, lint, tests green.
- [ ] **Step 3:** Rolled-back SQL test as a logged-in non-organizer: `select * from player_contacts` → 0 rows of others.
- [ ] **Step 4:** Commit `feat(me): settings tab, join requests, phones`.

### Task 7: League tab, requests review, `/settings` redirect, SPEC, e2e

**Files:**
- Create: `src/app/me/league/page.tsx`, `src/app/me/league/join-requests.tsx`, `src/app/me/league/actions.ts`, `e2e/hub.spec.ts`
- Modify: `src/app/settings/page.tsx` (→ `permanentRedirect("/me/league")`; move `organizers.tsx`, `settings-form.tsx`, `actions.ts` under `src/app/me/league/`), `src/app/players/page.tsx` (replace request list with "N requests → League" link), `src/app/players/link-requests.tsx` (move to league), `src/lib/copy.ts`, `SPEC.md` (4.14, 4.15, routes), `src/proxy.ts` only if needed

**Interfaces:**
- Consumes: `similarPlayers` (Task 3), `countOpenRequests` (Task 4), RPCs (Task 1).
- Produces: `approveJoin(userId: string, name: string)`, `linkJoin(userId: string, playerId: string)`, `rejectJoin(userId: string)` → `AccountResult`. Approve/link also: copy the photo from `join-photos` to `player-photos/<player id>/` (link: only if the player has no photo) via the server client, update `players.photo_path`, then delete the `join-photos` object; reject/cancel delete it too.
- Non-organizer on `/me/league` → `notFound()`.

- [ ] **Step 1:** e2e `hub.spec.ts` (both projects): `/settings redirects to /me/league` (final URL), `/me/stats and /me/matches show the login card when logged out`, `/me/league is not found for anonymous`, `header has no Settings link when logged out`.
- [ ] **Step 2:** Run `npx playwright test e2e/hub.spec.ts` → FAIL.
- [ ] **Step 3:** Implement League + redirect + moves; update SPEC.
- [ ] **Step 4:** `npm run lint && npm run typecheck && npm test && npm run test:e2e` green; production build (`NEXT_DIST_DIR=.next-build-check npx next build`, then delete the folder) passes.
- [ ] **Step 5:** Browser check every tab at 375×812 and 1024×768 with TEMP fixtures for logged-in views; remove TEMP code.
- [ ] **Step 6:** Commit `feat(me): league tab, request review, settings redirect` and push.
