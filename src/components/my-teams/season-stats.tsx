import { Panel } from "@/components/dashboard/panel";
import { ordinal } from "@/lib/fantasy/format";
import { pointsText, tierOf, tierText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import type { SeasonStats as Stats } from "@/lib/yahoo/team";

/**
 * Season totals per scoring category, with the team's rank in the league for
 * each. Sits in the Overview's side column, one row per category. On large
 * screens the column is capped at the Standings height, and the list scrolls if
 * it doesn't fit.
 */
export function SeasonStats({ stats, points }: { stats: Stats; points: boolean }) {
  if (points) {
    if (stats.points === undefined) return null;
    return (
      <Panel title="Season" className="shrink-0">
        <p className="font-display text-5xl leading-none font-bold tabular-nums">{pointsText(stats.points)}</p>
        {stats.pointsRank && (
          <p className={cn("mt-2 text-sm font-medium", tierText[tierOf(stats.pointsRank, stats.of)])}>
            {ordinal(stats.pointsRank)} of {stats.of} in the league
          </p>
        )}
      </Panel>
    );
  }

  if (!stats.categories.length) return null;
  return (
    <Panel title="Season stats" className="flex min-h-0 flex-col" bodyClassName="min-h-0 overflow-y-auto">
      <ul className="divide-y divide-border text-sm">
        {stats.categories.map(({ category, value, rank, of }) => (
          <li key={category.id} title={category.name} className="flex items-baseline justify-between gap-4 py-2">
            <span className="text-fg-muted">{category.label}</span>
            <span className="flex items-baseline gap-3">
              <span className="font-medium tabular-nums">{value || "–"}</span>
              <span
                className={cn("w-14 text-right text-xs font-medium tabular-nums", rank ? tierText[tierOf(rank, of)] : undefined)}
              >
                {rank ? `${ordinal(rank)} of ${of}` : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
