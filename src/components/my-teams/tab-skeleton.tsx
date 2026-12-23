import { PanelGroup } from "@/components/dashboard/panel";
import { cn } from "@/lib/navigation";

function Block({ className }: { className?: string }) {
  return <div className={cn("bg-surface-muted motion-safe:animate-pulse", className)} />;
}

/** A panel with a title strip and a few rows, shaped like the real panels. */
function PanelSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-card border border-border bg-surface shadow-card", className)}>
      <div className="h-12 border-b border-border-strong bg-fg/10" />
      <div className="space-y-3 p-5 sm:px-6">
        {Array.from({ length: rows }, (_, i) => (
          <Block key={i} className="h-8" />
        ))}
      </div>
    </div>
  );
}

/**
 * Shown the moment a tab is clicked, while its data streams in, so switching
 * tabs responds immediately.
 */
export function TabSkeleton({ variant = "list" }: { variant?: "overview" | "list" | "matchup" }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      {variant === "overview" ? (
        <>
          <Block className="h-20 rounded-card" />
          <div className="grid gap-6 lg:grid-cols-3">
            <PanelSkeleton rows={8} className="lg:col-span-2" />
            <PanelGroup className="self-start">
              <PanelSkeleton rows={4} />
              <PanelSkeleton rows={4} />
            </PanelGroup>
          </div>
        </>
      ) : variant === "matchup" ? (
        <>
          <div className="grid gap-px overflow-hidden rounded-card sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Block key={i} className="h-52" />
            ))}
          </div>
          <PanelSkeleton rows={12} />
        </>
      ) : (
        <PanelSkeleton rows={8} />
      )}
    </div>
  );
}
