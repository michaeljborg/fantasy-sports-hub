import { cn } from "@/lib/navigation";
import type { Closeness } from "@/lib/weekly-matchup/matchup";
import { outcomeStyles } from "./outcome";

/**
 * Tug-of-war bar: your share fills from the left, colored by outcome.
 * The center tick marks an even split.
 */
export function CategoryBar({
  outcome,
  share,
  animate = false,
  delay = 0,
  className,
}: {
  outcome: Closeness;
  /** 0 to 1 */
  share: number;
  animate?: boolean;
  delay?: number;
  className?: string;
}) {
  return (
    <div className={cn("relative h-2 rounded-full bg-surface-muted", className)}>
      <div
        className={cn(
          "absolute inset-y-0 left-0 origin-left rounded-full",
          outcomeStyles[outcome].fill,
          animate && "motion-safe:animate-fill",
        )}
        style={{ width: `${share * 100}%`, animationDelay: `${delay}ms` }}
      />
      <div aria-hidden="true" className="absolute -inset-y-1 left-1/2 w-px bg-fg/35" />
    </div>
  );
}
