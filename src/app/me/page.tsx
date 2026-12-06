import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { PhotoEditor } from "@/components/photo-editor";
import { InstallApp, PushSettings } from "@/components/push-settings";
import { BeerCounter } from "@/components/scoreboard/beer-bar";
import { alertError, btnPrimary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { claimablePlayers } from "@/lib/domain/account";
import { beersByPlayer } from "@/lib/domain/highlights";
import { getMyAccount, getMyOpenTournament } from "@/lib/supabase/accounts";
import { getViewer } from "@/lib/supabase/auth";
import { fetchBeerCounts } from "@/lib/supabase/beers";
import { listPlayers } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { InviteCodeForm } from "../join/[code]/accept-invite";
import { ClaimForm, PendingRequest, ProfileForm } from "./account-forms";

export const metadata: Metadata = { title: copy.account.title };

/** The logged-in user's own player profile (SPEC 4.15). */
export default function MePage() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.account.title}</h1>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <MeContent />
      </Suspense>
    </div>
  );
}

async function MeContent() {
  const viewer = await getViewer();
  if (!viewer) {
    return (
      <div className={`${card} space-y-3`}>
        <p>{copy.account.loginPrompt}</p>
        <Link href="/login?next=/me" className={btnPrimary}>
          {copy.nav.login}
        </Link>
      </div>
    );
  }

  const account = await getMyAccount(viewer.userId).catch(() => null);
  if (!account) return <p className={alertError}>{copy.common.loadError}</p>;
  const { player, request } = account;
  const email = viewer.email ? <p className="text-sm text-muted">{copy.account.loggedInAs(viewer.email)}</p> : null;

  if (!player) {
    const players = request ? [] : await listPlayers().catch(() => null);
    if (!players) return <p className={alertError}>{copy.common.loadError}</p>;
    return (
      <div className="space-y-3">
        {email}
        <section className={`${card} space-y-5`}>
          <InviteCodeForm />
          <div className="border-t border-line pt-4">
            {request ? (
              <PendingRequest playerName={request.playerName} />
            ) : (
              <ClaimForm players={claimablePlayers(players).map((p) => ({ id: p.id, name: p.name }))} />
            )}
          </div>
        </section>
      </div>
    );
  }

  const open = await getMyOpenTournament(player.id).catch(() => null);
  const beers =
    open && player.beerPublic
      ? beersByPlayer(await fetchBeerCounts(await createClient(), [open.id]).catch(() => []), open.id)[player.id] ?? 0
      : null;

  return (
    <div className="space-y-4">
      {email}
      <header className="flex items-center gap-4">
        <Avatar name={player.name} path={player.photoPath} size={64} />
        <div className="min-w-0">
          <p className="font-display truncate text-2xl uppercase">{player.name}</p>
          {player.nickname && <p className="text-muted">“{player.nickname}”</p>}
          <Link href={`/players/${player.id}`} className="text-sm text-gold hover:underline">
            {copy.account.viewProfile}
          </Link>
        </div>
      </header>

      {open && beers !== null && (
        <section className={`${card} space-y-2`} aria-labelledby="my-beers">
          <h2 id="my-beers" className="font-semibold">
            {copy.account.myBeers(open.name)}
          </h2>
          <BeerCounter tournamentId={open.id} playerId={player.id} name={player.name} initial={beers} />
        </section>
      )}

      <section className={`${card} space-y-3`} aria-labelledby="my-push">
        <h2 id="my-push" className="font-display text-xl font-bold uppercase">
          {copy.push.title}
        </h2>
        <p className="text-sm text-muted">{copy.push.hint}</p>
        <PushSettings />
        <InstallApp />
      </section>

      <section className={`${card} space-y-5`} aria-labelledby="my-edit">
        <h2 id="my-edit" className="font-display text-xl font-bold uppercase">
          {copy.account.edit}
        </h2>
        <PhotoEditor playerId={player.id} name={player.name} path={player.photoPath} />
        <div className="border-t border-line pt-4">
          <ProfileForm nickname={player.nickname} beerPublic={player.beerPublic} />
        </div>
      </section>
    </div>
  );
}
