import { Panel } from "@/components/dashboard/panel";
import { ordinal } from "@/lib/fantasy/format";
import { pointsText, tierOf, tierText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import type { SeasonStats as Stats } from "@/lib/yahoo/team";

/**
 * Season totals per scoring category, with the team's rank in the league for
 * each. Sits in the Overview's side column, one row per category. On large
 * screens the column is capped at the Standings height, and the rows shrink to
 * fit it.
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
    <Panel title="Season stats" className="flex min-h-0 flex-col" bodyClassName="flex min-h-0 flex-col overflow-hidden">
      {/* Rows start at 2.5rem and shrink to fit the space beside Standings, so the list never scrolls. */}
      <ul className="flex min-h-0 flex-col divide-y divide-border text-sm">
        {stats.categories.map(({ category, value, rank, of }) => (
          <li
            key={category.id}
            title={category.name}
            className="flex min-h-0 flex-[0_1_2.5rem] items-center justify-between gap-3 whitespace-nowrap"
          >
            <span className="min-w-0 truncate text-fg-muted">{category.label}</span>
            <span className="flex shrink-0 items-baseline gap-3">
              <span className="font-medium tabular-nums">{value || "–"}</span>
              <span
                className={cn(
                  "min-w-[4.5rem] text-right text-xs font-medium tabular-nums",
                  rank ? tierText[tierOf(rank, of)] : undefined,
                )}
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
