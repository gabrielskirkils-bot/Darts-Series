import Link from "next/link";
import { btnPrimary, card } from "@/components/ui";
import { copy } from "@/lib/copy";

/** Shown on every Me tab to anonymous visitors. */
export function LoginCard({ next }: { next: string }) {
  return (
    <div className={`${card} space-y-3`}>
      <p>{copy.account.loginPrompt}</p>
      <Link
        href={`/login?next=${encodeURIComponent(next)}`}
        className={btnPrimary}
      >
        {copy.nav.login}
      </Link>
    </div>
  );
}
