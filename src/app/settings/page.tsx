import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { alertError, alertWarn, btnPrimary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { getViewer } from "@/lib/supabase/auth";
import { getSettings } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { Organizers } from "./organizers";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: copy.settings.title };

export default function SettingsPage() {
  return (
    <div className="space-y-5">
      <h1 className="font-display text-4xl font-bold tracking-wide uppercase">{copy.settings.title}</h1>
      <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}

async function SettingsContent() {
  const viewer = await getViewer();
  if (!viewer?.isOrganizer) {
    return (
      <div className="space-y-3">
        <p className={alertWarn}>{copy.settings.loginNeeded}</p>
        {!viewer && (
          <Link href="/login?next=/settings" className={btnPrimary}>
            {copy.nav.login}
          </Link>
        )}
      </div>
    );
  }
  const [settings, organizers] = await Promise.all([
    getSettings().catch(() => null),
    createClient().then((db) => db.rpc("list_organizers")),
  ]);
  if (!settings) return <p className={alertError}>{copy.common.loadError}</p>;
  return (
    <div className="space-y-6">
      <SettingsForm initial={settings} />
      <section className={`${card} space-y-3`} aria-labelledby="organizers">
        <h2 id="organizers" className="font-display text-2xl uppercase">
          {copy.organizers.title}
        </h2>
        {organizers.error ? (
          <p className={alertError}>{copy.common.loadError}</p>
        ) : (
          <Organizers
            organizers={organizers.data.map((o) => ({ email: o.email, loggedIn: o.logged_in, isMe: o.is_me }))}
          />
        )}
      </section>
    </div>
  );
}
