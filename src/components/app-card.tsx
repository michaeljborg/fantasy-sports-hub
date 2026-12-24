import Link from "next/link";
import { AppIconTile } from "@/components/app-icon-tile";
import { accentStyle, type FantasyApp } from "@/lib/apps";
import { NAV_FORWARD } from "@/lib/navigation";

/** Home page button for an app: its icon, name and tagline. */
export function AppCard({ app }: { app: FantasyApp }) {
  return (
    <Link
      href={app.href}
      transitionTypes={NAV_FORWARD}
      style={accentStyle(app)}
      className="flex h-16 items-center gap-2.5 rounded-xl border border-fg/30 bg-surface px-3.5 shadow-card transition-[translate,scale,border-color] duration-200 ease-out hover:border-(--accent) active:scale-[0.985] motion-safe:hover:-translate-y-0.5 sm:h-22 sm:gap-3 sm:rounded-2xl sm:px-4"
    >
      <AppIconTile app={app} plain />
      <div className="min-w-0">
        <h3 className="font-display text-xl leading-[0.95] font-bold tracking-tight uppercase sm:text-[1.375rem] sm:leading-[0.95]">
          {app.name}
        </h3>
        <p className="mt-0.5 text-[0.6875rem] leading-tight text-fg-muted sm:mt-1 sm:text-[0.8125rem] sm:leading-tight">
          {app.status === "soon" ? "Coming soon" : app.tagline}
        </p>
      </div>
    </Link>
  );
}
