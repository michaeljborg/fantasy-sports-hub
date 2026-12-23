import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import { NAV_FORWARD } from "@/lib/navigation";

/** Clickable preview of another page, used on Weekly Matchup's My Team tab. Goes in a PanelGroup, which draws the frame. */
export function SummaryTile({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      transitionTypes={NAV_FORWARD}
      className="group flex h-full flex-col -outline-offset-2 transition-colors duration-150 hover:bg-surface-muted/60"
    >
      <span className="flex min-h-10 items-center justify-between gap-2 border-b border-border-strong bg-fg/10 px-5 py-1.5 font-display text-lg leading-tight font-bold uppercase">
        {title}
        <ArrowUpRightIcon className="size-4 text-fg-subtle transition-[translate,color] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-(--accent)" />
      </span>
      <div className="flex flex-1 flex-col p-5">{children}</div>
    </Link>
  );
}
