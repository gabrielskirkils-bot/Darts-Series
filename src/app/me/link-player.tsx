import { alertError, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { claimablePlayers } from "@/lib/domain/account";
import type { LinkRequest } from "@/lib/supabase/accounts";
import { listPlayers } from "@/lib/supabase/queries";
import { InviteCodeForm } from "../join/[code]/accept-invite";
import { ClaimForm, PendingRequest } from "./account-forms";

/** Logged in but not linked yet: invite code, "I'm already a player" or (Task 6) "I'm new". */
export async function LinkPlayer({ request }: { request: LinkRequest | null }) {
  const players = request ? [] : await listPlayers().catch(() => null);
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
      <div className="border-t border-line pt-4">
        {request ? (
          <PendingRequest playerName={request.playerName} />
        ) : (
          <ClaimForm
            players={claimablePlayers(players).map((p) => ({
              id: p.id,
              name: p.name,
            }))}
          />
        )}
      </div>
    </section>
  );
}
