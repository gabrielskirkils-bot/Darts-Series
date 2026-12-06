import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { MeTabs, MeTabsPlain } from "@/components/me-tabs";
import { copy, formatElo } from "@/lib/copy";
import { getMyAccount } from "@/lib/supabase/accounts";
import { getViewer } from "@/lib/supabase/auth";
import { countOpenRequests, meTabsFor } from "@/lib/supabase/hub";
import { getAllTimeRanks } from "@/lib/supabase/ranking";
import { getPlayer } from "@/lib/supabase/queries";

/** Me: the player's hub with tabs (design 2026-12-06 player hub). */
export default function MeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Suspense fallback={<Title />}>
        <MeHeader />
      </Suspense>
      {children}
    </div>
  );
}

function Title() {
  return (
    <h1 className="font-display text-4xl font-bold tracking-wide uppercase">
      {copy.account.title}
    </h1>
  );
}

async function MeHeader() {
  const viewer = await getViewer();
  if (!viewer) return <Title />;
  const [account, ranks, summary, requests] = await Promise.all([
    getMyAccount(viewer.userId).catch(() => null),
    viewer.playerId
      ? getAllTimeRanks().catch(() => ({}) as Record<string, number>)
      : ({} as Record<string, number>),
    viewer.playerId ? getPlayer(viewer.playerId).catch(() => null) : null,
    countOpenRequests(viewer).catch(() => 0),
  ]);
  const player = account?.player ?? null;
  const tabs = meTabsFor(viewer, requests);
  const position = player ? ranks[player.id] : undefined;
  return (
    <>
      {player ? (
        <header className="flex items-center gap-4">
          <Avatar name={player.name} path={player.photoPath} size={72} />
          <div className="min-w-0">
            <h1 className="font-display truncate text-3xl font-bold tracking-wide uppercase sm:text-4xl">
              {player.name}
            </h1>
            <p className="text-sm text-muted">
              {player.nickname && <span>“{player.nickname}” · </span>}
              {position ? <span>{copy.hub.position(position)} · </span> : null}
              {summary && <span>Elo {formatElo(summary.elo)} · </span>}
              <Link
                href={`/players/${player.id}`}
                className="text-gold hover:underline"
              >
                {copy.account.viewProfile}
              </Link>
            </p>
          </div>
        </header>
      ) : (
        <Title />
      )}
      <Suspense fallback={<MeTabsPlain tabs={tabs} />}>
        <MeTabs tabs={tabs} />
      </Suspense>
    </>
  );
}
