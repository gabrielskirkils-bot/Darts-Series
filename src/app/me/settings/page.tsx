import type { Metadata } from "next";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { PhotoEditor } from "@/components/photo-editor";
import { PhoneField } from "@/components/phone-field";
import { InstallApp, PushSettings } from "@/components/push-settings";
import { alertError, btnSecondary, card } from "@/components/ui";
import { copy } from "@/lib/copy";
import { getMyAccount } from "@/lib/supabase/accounts";
import { getViewer } from "@/lib/supabase/auth";
import { getPhone } from "@/lib/supabase/hub";
import { ProfileForm } from "../account-forms";
import { setMyPhone } from "../actions";
import { LoginCard } from "../login-card";

export const metadata: Metadata = {
  title: `${copy.hub.tabs.settings} · ${copy.account.title}`,
};

const sectionTitle = "font-display text-xl font-bold uppercase";

/** Me → Settings: the player's own profile, notifications and account. */
export default function MySettingsPage() {
  return (
    <Suspense fallback={<p className="text-muted">{copy.common.loading}</p>}>
      <SettingsContent />
    </Suspense>
  );
}

async function SettingsContent() {
  const viewer = await getViewer();
  if (!viewer) return <LoginCard next="/me/settings" />;
  const account = await getMyAccount(viewer.userId).catch(() => null);
  if (!account) return <p className={alertError}>{copy.common.loadError}</p>;
  const { player } = account;
  const phone = player ? await getPhone(player.id).catch(() => null) : null;

  return (
    <div className="space-y-4">
      {player && (
        <section className={`${card} space-y-5`} aria-labelledby="my-edit">
          <h2 id="my-edit" className={sectionTitle}>
            {copy.account.edit}
          </h2>
          <PhotoEditor
            playerId={player.id}
            name={player.name}
            path={player.photoPath}
          />
          <div className="border-t border-line pt-4">
            <ProfileForm
              nickname={player.nickname}
              beerPublic={player.beerPublic}
            />
          </div>
          <div className="border-t border-line pt-4">
            <PhoneField
              id="my-phone"
              title={copy.join.myPhone}
              hint={copy.join.myPhoneHint}
              initial={phone}
              save={setMyPhone}
            />
          </div>
        </section>
      )}

      <section className={`${card} space-y-3`} aria-labelledby="my-push">
        <h2 id="my-push" className={sectionTitle}>
          {copy.push.title}
        </h2>
        {player && (
          <>
            <p className="text-sm text-muted">{copy.push.hint}</p>
            <PushSettings />
          </>
        )}
        <InstallApp />
      </section>

      <section
        className={`${card} flex flex-wrap items-center justify-between gap-3`}
      >
        {viewer.email && (
          <p className="text-sm text-muted">
            {copy.account.loggedInAs(viewer.email)}
          </p>
        )}
        <form action={signOut}>
          <button type="submit" className={`${btnSecondary} min-h-14`}>
            {copy.nav.logout}
          </button>
        </form>
      </section>
    </div>
  );
}
