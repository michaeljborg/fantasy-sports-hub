"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
import { cn, NAV_BACK, NAV_FORWARD } from "@/lib/navigation";

export type TabItem = {
  id: string;
  label: string;
  href: string;
  badge?: string;
  /** The tab has pages of its own under `href`, and stays active on them. */
  nested?: boolean;
};

type Props = {
  items: TabItem[];
  /** Load each tab ahead of the click (Link prefetch={true}); used by My Teams. */
  prefetch?: boolean;
};

/**
 * Sticky tab bar. Tabs to the right slide content forward, tabs to the left
 * slide it back, and the active underline morphs between tabs.
 */
export function SectionTabs(props: Props) {
  const pathname = usePathname();
  const current = props.items.findIndex(
    (item) => item.href === pathname || (item.nested && pathname.startsWith(`${item.href}/`)),
  );
  return <SectionTabsView {...props} current={current} />;
}

/** Hook-free version, used as the Suspense fallback (no active tab). */
export function SectionTabsView({ items, current = -1, prefetch }: Props & { current?: number }) {
  return (
    <nav
      aria-label="Dashboard sections"
      className="sticky top-16 z-40 -mx-4 mt-8 border-b border-border bg-bg/95 px-4 sm:-mx-6 sm:px-6"
    >
      <ul className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item, i) => {
          const active = i === current;
          const { badge } = item;
          return (
            <li key={item.id} className="shrink-0">
              <Link
                href={item.href}
                prefetch={prefetch ? true : undefined}
                transitionTypes={active || current < 0 ? undefined : i > current ? NAV_FORWARD : NAV_BACK}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-2 px-3 py-3.5 text-sm font-medium whitespace-nowrap transition-[color,scale] duration-150 active:scale-95",
                  active ? "text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                {item.label}
                {badge && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums",
                      active ? "bg-(--accent) text-bg" : "bg-surface-muted text-fg-muted",
                    )}
                  >
                    {badge}
                  </span>
                )}
                {active && (
                  <ViewTransition name="section-tab-indicator" share="morph" default="none">
                    <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-(--accent)" />
                  </ViewTransition>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
