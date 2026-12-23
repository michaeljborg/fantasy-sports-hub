import { cn } from "@/lib/navigation";

/**
 * The container for My Teams, My Leagues and Weekly Matchup content: rounded
 * outside, square inside, with the title in a gray strip.
 */
export function Panel({
  title,
  titleAction,
  description,
  controls,
  flush,
  className,
  bodyClassName,
  children,
}: {
  title: string;
  /** Small control right after the title, e.g. an InfoButton */
  titleAction?: React.ReactNode;
  description?: string;
  /** Controls for the content, on the right of the strip, e.g. a view switcher */
  controls?: React.ReactNode;
  /** Runs the content to the panel's edges, for tables and lists that pad their own rows */
  flush?: boolean;
  className?: string;
  /** Classes for the content area under the strip */
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("overflow-hidden rounded-card border border-border bg-surface shadow-card", className)}>
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-4 border-b border-border-strong bg-fg/10 px-5 py-2 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <div className="flex items-center gap-1">
            <h2 className="font-display text-xl leading-tight font-bold tracking-tight uppercase sm:text-[1.375rem]">
              {title}
            </h2>
            {titleAction}
          </div>
          {description && <p className="text-sm text-fg-muted">{description}</p>}
        </div>
        {controls && <div className="shrink-0">{controls}</div>}
      </header>
      <div className={cn(!flush && "p-5 sm:px-6", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Joins related panels (or tiles) into one, with a line between them. Set the columns with `className`. */
export function PanelGroup({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "grid gap-px overflow-hidden rounded-card border border-border bg-border-strong bg-clip-padding shadow-card empty:hidden",
        "*:min-w-0 *:rounded-none *:border-0 *:bg-surface *:shadow-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Row padding that lines up with the title strip, for the first and last cells of a flush table. */
export const FIRST_CELL = "pl-5 sm:pl-6";
export const LAST_CELL = "pr-5 sm:pr-6";
