import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { PhoneField } from "@/components/phone-field";
import { PhotoEditor } from "@/components/photo-editor";
import { periodFromParam } from "@/components/period-picker";
import { ProfileStats, Tile } from "@/components/profile";
import { alertError, card } from "@/components/ui";
import { copy, formatElo, formatEloChange } from "@/lib/copy";
import { playerProfile, rankingYears } from "@/lib/domain/ranking";
import { getViewer } from "@/lib/supabase/auth";
import { getPhone } from "@/lib/supabase/hub";
import { fetchBeerPlayers } from "@/lib/supabase/beers";
import { getPlayer, listPlayers } from "@/lib/supabase/queries";
import { getPlayerMatches, getRankingData } from "@/lib/supabase/ranking";
import { createClient } from "@/lib/supabase/server";
import { setPlayerPhone } from "../actions";
import { EditPlayerForm } from "../player-form";
import { AccountLink, BeerToggle, InviteCode, PlayerAdminActions } from "./player-admin";

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: PageProps<"/players/[id]">): Promise<Metadata> {
  const { id } = await params;
  const player = UUID_RE.test(id) ? await getPlayer(id).catch(() => null) : null;
  return player ? { title: player.name } : {};
}

export default function PlayerPage({ params, searchParams }: PageProps<"/players/[id]">) {
  return (
    <div className="space-y-5">
      <Link href="/players" className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
        ← {copy.players.back}
      </Link>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <PlayerContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** The player's current unused, unexpired invite code (organizers; RLS). */
async function activeInvite(playerId: string): Promise<{ code: string; expiresAt: string } | null> {
  const db = await createClient();
  const { data } = await db
    .from("player_invites")
    .select("code, expires_at")
    .eq("player_id", playerId)
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { code: data.code, expiresAt: data.expires_at } : null;
}

async function PlayerContent({
  params,
  searchParams,
}: {
  params: PageProps<"/players/[id]">["params"];
  searchParams: PageProps<"/players/[id]">["searchParams"];
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID_RE.test(id)) notFound();

  const data = await Promise.all([getPlayer(id), getViewer(), getRankingData(), getPlayerMatches(id)]).catch(
    () => null,
  );
  if (!data) return <p className={alertError}>{copy.common.loadError}</p>;
  const [player, viewer, ranking, matches] = data;
  if (!player) notFound();
  const canEdit = viewer?.isOrganizer ?? false;
  const [allPlayers, beerPlayers, invite, phone] = canEdit
    ? await Promise.all([
        listPlayers().catch(() => []),
        createClient()
          .then((db) => fetchBeerPlayers(db, [id]))
          .catch(() => new Set<string>()),
        player.hasAccount || !player.active ? null : activeInvite(id).catch(() => null),
        getPhone(id).catch(() => null),
      ])
    : [[], new Set<string>(), null, null];

  const years = rankingYears(ranking.tournaments);
  const period = periodFromParam(query.year, years);
  const profile = playerProfile({ ...ranking, playerId: id, matches }, period);
  const name = (pid: string) => ranking.players.get(pid)?.name ?? copy.tournament.unknownPlayer;
  const hasResults = profile.history.length > 0;

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        <Avatar name={player.name} path={player.photoPath} size={80} />
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-bold tracking-wide uppercase">
            {player.name}
            {!player.active && (
              <span className="ml-3 align-middle rounded bg-surface-2 px-2 py-1 text-sm font-medium text-muted normal-case">
                {copy.players.archived}
              </span>
            )}
          </h1>
          {player.nickname && <p className="text-lg text-muted">“{player.nickname}”</p>}
          {viewer?.playerId === player.id && (
            <Link href="/me" className="text-sm text-gold hover:underline">
              {copy.account.itsYou} · {copy.account.edit}
            </Link>
          )}
        </div>
      </header>

      <dl className="grid grid-cols-3 gap-3 sm:max-w-xl">
        <Tile
          label={copy.profile.position}
          value={profile.ranking ? copy.profile.positionValue(profile.ranking.position) : "–"}
        />
        <Tile label={copy.profile.points} value={profile.ranking?.points ?? 0} />
        <Tile
          label={copy.profile.elo}
          value={formatElo(profile.elo ?? player.elo)}
          extra={
            profile.eloChange !== null ? (
              <span
                className={`num text-lg ${profile.eloChange >= 0 ? "text-win" : "text-alert"}`}
                title={copy.profile.eloChangeHint}
              >
                {formatEloChange(profile.eloChange)}
              </span>
            ) : undefined
          }
        />
      </dl>

      {!hasResults && <p className="text-muted">{copy.players.profileEmpty}</p>}

      {hasResults && (
        <>
          <ProfileStats
            profile={profile}
            name={name}
            years={years}
            period={period}
            basePath={`/players/${id}`}
            withMatches
          />
        </>
      )}

      {canEdit && (
        <section className={`${card} space-y-4`}>
          <h2 className="font-display text-xl font-bold uppercase">{copy.players.editTitle}</h2>
          <EditPlayerForm player={player} players={allPlayers} />
          <div className="border-t border-line pt-4">
            <PhotoEditor playerId={player.id} name={player.name} path={player.photoPath} />
          </div>
          <div className="border-t border-line pt-4">
            <PhoneField
              id="player-phone"
              title={copy.join.playerPhone}
              hint={copy.join.playerPhoneHint}
              initial={phone}
              save={setPlayerPhone.bind(null, player.id)}
            />
          </div>
          <BeerToggle id={player.id} on={beerPlayers.has(player.id)} />
          <AccountLink id={player.id} linked={player.hasAccount} />
          {!player.hasAccount && player.active && <InviteCode playerId={player.id} name={player.name} initial={invite} />}
          <PlayerAdminActions id={player.id} active={player.active} canDelete={!player.hasEntries} />
        </section>
      )}
    </div>
  );
}
