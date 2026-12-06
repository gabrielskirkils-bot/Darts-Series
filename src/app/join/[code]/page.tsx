import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { alertWarn, btnPrimary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { getViewer } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { AcceptInvite } from "./accept-invite";

export const metadata: Metadata = { title: copy.invites.joinTitle };

/** Invite link: log in, then link to the player of the code (SPEC 4.15). */
export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.invites.joinTitle}</h1>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <JoinContent params={params} />
      </Suspense>
    </div>
  );
}

async function JoinContent({ params }: { params: PageProps<"/join/[code]">["params"] }) {
  const { code: raw } = await params;
  const code = decodeURIComponent(raw).trim().toUpperCase().slice(0, 20);
  const [viewer, db] = await Promise.all([getViewer(), createClient()]);
  if (viewer?.playerId) redirect("/me");

  const { data } = await db.rpc("player_invite", { p_code: code });
  const invite = data?.[0];
  if (!invite) return <p className={alertWarn}>{copy.invites.invalid}</p>;

  return (
    <section className={`${card} space-y-4`}>
      <p className="text-lg">{copy.invites.joinAs(invite.name)}</p>
      {viewer ? (
        <AcceptInvite code={code} name={invite.name} />
      ) : (
        <>
          <p className="text-muted">{copy.invites.joinLogin}</p>
          <Link href={`/login?next=${encodeURIComponent(`/join/${code}`)}`} className={`${btnPrimary} min-h-12`}>
            {copy.nav.login}
          </Link>
        </>
      )}
    </section>
  );
}
