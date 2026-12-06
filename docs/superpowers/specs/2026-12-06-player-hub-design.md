# Player hub on "Me" + join requests — design

Date: 2026-12-06 · Status: draft for approval

## Why

After a tournament night a player should open **Me** and want to show it off: bragging rights,
seeing whether they're improving, and getting fired up for the next event. Today Me is mostly a
settings page with a link to the public profile. It becomes the player's hub, and the one place
for everything personal (and, for organizers, the league settings).

New people also need a way in: someone who isn't in the player list yet can request to join, and
an organizer accepts them.

## Goals

1. **Me = player hub with tabs**: Overview · Stats · Matches · Settings, plus **League** for organizers.
2. **Overview leads with the moments the league talks about**: 180s, highest checkout, your rival
   (head-to-head), ranking movement, plus last result and the next event.
3. **Join request** for brand-new people: full name, nickname (optional), phone (optional),
   photo (optional); an organizer approves, links to an existing player instead, or rejects.
4. Organizer **Settings** moves into Me → League; the separate "Settings" header link goes away.

## Non-goals

- No change to what is public: ranking, players, tournaments, TV, events all stay open without login.
  Invite code / linking / join request only appear **after login, on Me**.
- No per-dart data (segments, heatmaps): the scoreboard records visit totals only; not changing that.
- No share-as-image card, milestones/badges or push for new requests in this round (possible later).
- No new stats math in components (CLAUDE.md): everything computed in `src/lib/domain/`.

## Anti-goals (a failure even if it works)

- A phone number visible to anyone but organizers (including through the API).
- Me getting slow on a phone because every tab's data loads at once.
- The public profile and Me showing different numbers for the same thing.
- A new person being able to create a player without an organizer.

## Approaches considered

- **A. Separate pages under `/me` with a shared tab bar — chosen.** Each tab loads only its own
  data; back button, links and notifications work naturally; admin-only code stays in its own page.
- B. One page with `?tab=`: less work at first, but one ever-growing page mixing player and admin content.
- C. All tabs loaded at once, switched in the browser: instant switching, but slow first load on phones. Ruled out.

## Routes

| Route | Content | Who |
|---|---|---|
| `/me` | Overview | logged in |
| `/me/stats` | Stats | logged in + linked |
| `/me/matches` | Matches | logged in + linked |
| `/me/settings` | Settings | logged in |
| `/me/league` | League (organizer settings + requests + organizers) | organizer |
| `/settings` | redirect → `/me/league` (permanent) | — |

`src/app/me/layout.tsx` renders the header (avatar, name, nickname, ranking position, Elo) and the
tab bar; each tab is a `page.tsx`. Data loads inside `<Suspense>` (cacheComponents). The active tab
is marked with `aria-current="page"`. Tab bar: horizontal, scrollable on phones, tap targets ≥ 56 px,
side by side on tablets. Not logged in → every `/me/*` shows the existing "Log in" card
(`/login?next=<that tab>`). A non-organizer opening `/me/league` gets not-found.

### Who sees which tabs

- **Linked player:** Overview · Stats · Matches · Settings.
- **Linked organizer:** the same + League.
- **Logged in, not linked:** Overview shows the "Link your player" card (below); Settings tab
  (install app, logged in as, log out). Stats/Matches tabs hidden. Organizers also get League.
- The League tab and the "Me" header link show a count badge when join or link requests are open.

## Tab content

**Overview** (`/me`) — the bragging page, all-time unless noted. "This season" = the newest year with a
finished tournament, the same rule as the TV season highlights (`seasonYear`) *(my call, so the numbers match)*.
- Last result: tournament, place, points, Elo change (+/−), with a link to the tournament.
- Ranking: current position and movement since the previous tournament (↑2 / ↓1 / –).
- Headline numbers: 180s (all-time and this season), highest checkout (and where), best leg (fewest
  darts), best tournament average.
- Form: last 5 matches as W/L chips; average over the last 3 tournaments vs. season average (↑/↓).
- Rival: the opponent played most, with the head-to-head (e.g. "vs Helmuts 4–6"); also "best
  against" (most wins) when different.
- Next event: date, place and "I'm in" status / button (reuses event sign-up).
- Beer counter while a tournament they're in is open (moved from today's Me).
- Empty state for a linked player with no results yet: friendly line + next event.

**Stats** (`/me/stats`) — what the public profile shows today, for yourself: period picker
(all-time / year), stat tiles, Elo chart, average chart, tournament history.
Public `/players/[id]` keeps working and uses the same shared components.

**Matches** (`/me/matches`) — every finished match, newest first, grouped by tournament:
opponent, score, won/lost, average; each links to `/t/[id]/m/[matchId]`. Plus the full
head-to-head table.

Header position and Elo are all-time, like the home and profile pages.

**Settings** (`/me/settings`) — photo, nickname, beer tracker opt-in, phone (optional, see below),
notifications + test, install app, "Logged in as …", log out.

**League** (`/me/league`, organizers) — open requests first (join requests + existing link
requests, which move here from `/players`; `/players` keeps a short "N requests → League" link
for organizers), then today's Settings form, then Organizers.

## Phone numbers (decided: admins manage)

Organizers see and edit any player's phone in the organizer panel on `/players/[id]` (also for
players without an account); the player sees and edits their own in Me → Settings. Nowhere else:
not on public pages, not in the players list, never returned to anonymous users.

## Linking and join requests (logged in, not linked)

The "Link your player" card on Overview offers three choices:

1. **I have an invite code** → linked at once (exists).
2. **I'm already a player** → pick name → organizer approves (exists, `player_claims`).
3. **I'm new — request to join** → form: full name (required, as it should appear in the ranking,
   2–60 chars), nickname (optional), phone (optional, free text, 6–20 chars of digits/space/+/-),
   photo (optional, same crop/resize as today).

One open request per user: sending a join request replaces an open link request and vice versa.
While open, the card shows "Request sent — waiting for an organizer" with Cancel.

Organizer view of a join request: name, nickname, phone, photo, email, date; **similar existing
players** (diacritic- and case-insensitive name match, e.g. "Emils Blums" ↔ "Emīls Blūms"), each
with "Link to this player". Actions:
- **Approve** → creates the player (active, start Elo from settings), links the user, copies
  phone to the private contact table and the photo to the player's photo; request removed.
  The organizer can correct the name before approving.
- **Link to existing player** → links the user to that player (refused if it already has an account).
  The request's phone and photo fill in only what the player doesn't have yet (never overwrite) *(my call)*.
- **Reject** → request removed; the user sees the three choices again.
- Whenever a request ends (approve, link, reject, cancel), its private photo in `join-photos` is deleted.

## Data (migration 0013)

- `join_requests(user_id pk → auth.users, full_name, nickname, phone, photo_path, email, created_at)`.
  RLS on; select for own row or organizer; writes only through functions.
- `player_contacts(player_id pk → players, phone, updated_at)`. RLS: select for organizers and the
  linked player (own row); nobody else; writes only through the functions below. Phone never appears in public views or functions.
- Functions (`security definer`, `search_path` set, checks inside):
  `request_to_join(name, nickname, phone, photo_path)` (logged in, not linked; deletes own claim),
  `cancel_join_request()`, `approve_join_request(p_user, p_name)` (organizer; one transaction:
  insert player, link, contact, remove request + claims),
  `link_join_request(p_user, p_player)` (organizer), `reject_join_request(p_user)` (organizer),
  `set_my_phone(p_phone)` (linked player), `set_player_phone(p_player, p_phone)` (organizer; any player,
  with or without an account; empty clears it). `request_player_link` also deletes the user's join request.
- Request photos: private storage bucket `join-photos`, path `<user id>/…`; the user can upload/
  delete their own; organizers can read. On approve, the server action copies it into the public
  `player-photos/<player id>/` and deletes the original.
- Per-match 3-dart average for the Matches tab: a new view over visits (only per-tournament stats exist today).
- An exact name clash on approve (unique player name) shows an error next to the similar-players list.
- Types patched in `src/lib/supabase/types.ts`; SPEC 4.14/4.15 and routes updated.

## Domain (`src/lib/domain/`, each with tests)

- `hub.ts`: `overview(profileData, now)` → last result, ranking movement, headline numbers,
  form (last 5), average trend, rival / best-against. Built on existing `playerProfile`,
  `combineTotals`, `headToHead`.
- `account.ts`: `similarPlayers(name, players)` (normalize diacritics + case + spaces) and
  `parseJoinRequest(input)` (validation, trimmed, error codes for copy).
- Edge cases to test: no matches yet, one tournament only, ties in rival (pick most recent),
  player with only byes/walkovers, archived opponents, season with no results.

## Constraints

- Next.js App Router with cacheComponents (request data inside `<Suspense>`), Supabase RLS,
  copy in `src/lib/copy.ts`, English only, `prefers-reduced-motion`, phone portrait + tablet landscape.
- Writes organizer-only except the user's own request/profile, enforced in the database.
- Push "Results are in" now opens `/me` (Overview).

## Left to the builder

Visual styling of the tiles and chips (within the existing look), exact copy wording, how the
Matches list paginates if it gets long, loading skeletons, e2e test selection (at minimum: tabs
render for anonymous → login card; `/settings` redirects; `/me/league` not found for non-organizers;
join form validation).
