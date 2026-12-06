"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { copy } from "@/lib/copy";

type Tab = { href: string; label: string; badge?: number };

const base =
  "flex min-h-14 shrink-0 items-center gap-2 rounded-t-lg border-b-2 px-4 font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none";

/** The row of tabs on Me; scrolls sideways on a phone. */
export function MeTabs({ tabs }: { tabs: readonly Tab[] }) {
  const path = usePathname();
  return (
    <nav
      aria-label={copy.hub.tabsLabel}
      className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max gap-1 border-b border-line">
        {tabs.map((tab) => {
          const current = path === tab.href;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={`${base} ${current ? "border-gold text-ink" : "border-transparent text-muted hover:text-ink"}`}
              >
                {tab.label}
                {tab.badge ? (
                  <span
                    className="num rounded-full bg-brand-red px-2 py-0.5 text-xs text-ink"
                    aria-label={copy.hub.requestsBadge(tab.badge)}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Same tabs without the current mark, while the URL streams in. */
export function MeTabsPlain({ tabs }: { tabs: readonly Tab[] }) {
  return (
    <nav
      aria-label={copy.hub.tabsLabel}
      className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max gap-1 border-b border-line">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              className={`${base} border-transparent text-muted`}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
