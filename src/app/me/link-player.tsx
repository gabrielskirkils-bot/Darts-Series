import { alertError, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { claimablePlayers } from "@/lib/domain/account";
import type { LinkRequest } from "@/lib/supabase/accounts";
import { getMyJoinRequest } from "@/lib/supabase/hub";
import { listPlayers } from "@/lib/supabase/queries";
import { InviteCodeForm } from "../join/[code]/accept-invite";
import { ClaimForm, PendingRequest } from "./account-forms";
import { JoinForm, PendingJoin } from "./join-form";

/** Logged in but not linked: invite code, "I'm already a player" or "I'm new — request to join". */
export async function LinkPlayer({
  userId,
  request,
}: {
  userId: string;
  request: LinkRequest | null;
}) {
  const [join, players] = await Promise.all([
    getMyJoinRequest(userId).catch(() => null),
    request ? [] : listPlayers().catch(() => null),
  ]);
  if (!players) return <p className={alertError}>{copy.common.loadError}</p>;
  return (
    <section className={`${card} space-y-5`} aria-labelledby="link-title">
      <div>
        <h2
          id="link-title"
          className="font-display text-2xl font-bold uppercase"
        >
          {copy.hub.linkTitle}
        </h2>
        <p className="text-sm text-muted">{copy.hub.linkIntro}</p>
      </div>
      <InviteCodeForm />
      {request ? (
        <div className="border-t border-line pt-4">
          <PendingRequest playerName={request.playerName} />
        </div>
      ) : join ? (
        <div className="border-t border-line pt-4">
          <PendingJoin name={join.fullName} />
        </div>
      ) : (
        <>
          <div className="border-t border-line pt-4">
            <ClaimForm
              players={claimablePlayers(players).map((p) => ({
                id: p.id,
                name: p.name,
              }))}
            />
          </div>
          <details className="group border-t border-line pt-4">
            <summary className="flex min-h-14 cursor-pointer items-center font-semibold text-gold">
              {copy.join.title}
            </summary>
            <div className="pt-2">
              <JoinForm userId={userId} />
            </div>
          </details>
        </>
      )}
    </section>
  );
}
