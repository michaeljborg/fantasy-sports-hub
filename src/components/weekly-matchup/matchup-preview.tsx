import { pointsLines } from "@/components/my-teams/season-stats";
import { ThisWeekCard } from "@/components/my-teams/this-week-card";
import { ordinal } from "@/lib/fantasy/format";
import { cn } from "@/lib/navigation";
import type { MatchupPreviewData } from "@/lib/weekly-matchup/loaders";
import { num } from "@/lib/yahoo/parse";
import { RankChart, rankedCategories } from "./season-profile";
import { ViewPanel, type PanelView } from "./view-panel";

type Side = { value: string; rank: number };
type Row = { id: string; label: string; name: string; mine: Side; theirs: Side };
/** One team's number and league rank, e.g. a category or points for. */
type Stat = { id: string; label: string; name: string; value: string; rank?: number };

/** The stats both teams have a league rank for, side by side. */
function pair(mine: Stat[], theirs: Stat[]): Row[] {
  const byId = new Map(theirs.map((s) => [s.id, s]));
  return mine.flatMap(({ id, label, name, value, rank }) => {
    const other = byId.get(id);
    if (rank === undefined || other?.rank === undefined) return [];
    return [{ id, label, name, mine: { value, rank }, theirs: { value: other.value, rank: other.rank } }];
  });
}

/** The Matchup Preview tab: who you play, and both teams' season profiles together. */
export function MatchupPreview({ data, teamKey }: { data: MatchupPreviewData; teamKey: string }) {
  const { league, thisWeek } = data;
  return (
    <div className="space-y-6">
      <ThisWeekCard
        week={thisWeek}
        opponent={league.standings.find((r) => r.teamKey === thisWeek.opponent.teamKey)}
      />
      <SeasonProfiles data={data} teamKey={teamKey} />
    </div>
  );
}

/** Category totals as averages per week. Percentages and averages (written with decimals) already are. */
const perWeek = (rows: Row[], weeks: number) =>
  rows.map((r) => {
    if ([r.mine, r.theirs].some((side) => side.value.includes("."))) return r;
    const average = (side: Side) => {
      const total = num(side.value);
      return total === undefined ? side : { ...side, value: (total / weeks).toFixed(1) };
    };
    return { ...r, mine: average(r.mine), theirs: average(r.theirs) };
  });

/** Both teams' league ranks together, with a switch between season totals and averages. */
function SeasonProfiles({
  data: { league, thisWeek, season, weeks },
  teamKey,
}: {
  data: MatchupPreviewData;
  teamKey: string;
}) {
  const opponent = thisWeek.opponent.name || "Opponent";
  const points = pair(pointsLines(league, teamKey), pointsLines(league, thisWeek.opponent.teamKey));
  const isAverage = (r: Row) => r.id.endsWith("-avg");

  const [mine, theirs] = [rankedCategories(season.mine), rankedCategories(season.theirs)];
  const toStat = ({ category, value, rank }: (typeof mine)[number]): Stat => ({ ...category, value, rank });
  const categories = pair(mine.map(toStat), theirs.map(toStat));
  const compared = new Set(categories.map((r) => r.id));

  // Every team has played the same weeks, so averages don't change the category ranks or the chart.
  const content = (pointsRows: Row[], categoryRows: Row[]) => (
    <div className="space-y-6">
      {!pointsRows.length && !categoryRows.length && (
        <p className="text-sm text-fg-muted">No season stats to compare yet.</p>
      )}
      {pointsRows.length > 0 && <CompareTable label="Points" rows={pointsRows} opponent={opponent} />}
      {categoryRows.length > 0 && (
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-2 lg:gap-10">
          {/* Fewer than three categories don't make a shape. */}
          {categoryRows.length > 2 && (
            <div className="space-y-4">
              <RankChart
                categories={mine.filter((c) => compared.has(c.category.id))}
                opponent={{ name: opponent, ranks: new Map(categoryRows.map((r) => [r.id, r.theirs.rank])) }}
              />
              <Legend opponent={opponent} />
            </div>
          )}
          <CompareTable label="Category" rows={categoryRows} opponent={opponent} />
        </div>
      )}
    </div>
  );

  const views: PanelView[] = [
    {
      id: "totals",
      label: "Totals",
      content: content(points.filter((r) => !isAverage(r)), categories),
    },
  ];
  const averagePoints = points.filter(isAverage);
  if (averagePoints.length || (categories.length && weeks)) {
    views.push({
      id: "average",
      label: "Average",
      content: content(averagePoints, weeks ? perWeek(categories, weeks) : []),
    });
  }
  return <ViewPanel title="Season profiles" switchLabel="Season stats" views={views} />;
}

function Legend({ opponent }: { opponent: string }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
      <li className="flex items-center gap-2">
        <span aria-hidden className="w-5 border-t-2 border-(--accent)" />
        You
      </li>
      <li className="flex min-w-0 items-center gap-2 text-fg-muted">
        <span aria-hidden className="w-5 shrink-0 border-t-2 border-dashed border-fg-subtle" />
        <span className="truncate">{opponent}</span>
      </li>
    </ul>
  );
}

/** Your side on the left, theirs on the right. The better rank is in bold. */
function CompareTable({ label, rows, opponent }: { label: string; rows: Row[]; opponent: string }) {
  return (
    <table className="w-full table-fixed text-sm tabular-nums">
      <thead>
        <tr className="border-b border-border text-xs text-fg-subtle">
          <th scope="col" className="pb-2 text-left font-medium">You</th>
          <th scope="col" className="w-24 pb-2 text-center font-medium">{label}</th>
          <th scope="col" className="truncate pb-2 text-right font-medium">{opponent}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="py-2">
              <SideCell side={r.mine} better={r.mine.rank < r.theirs.rank} />
            </td>
            <th scope="row" title={r.name} className="py-2 text-center font-medium">
              {r.label}
            </th>
            <td className="py-2">
              <SideCell side={r.theirs} better={r.theirs.rank < r.mine.rank} flip />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Rank on the outside, value next to the label. */
function SideCell({ side: { value, rank }, better, flip }: { side: Side; better: boolean; flip?: boolean }) {
  return (
    <span className={cn("flex items-center justify-between gap-2", flip && "flex-row-reverse")}>
      <span
        className={cn(
          "font-display text-2xl leading-none",
          better ? "font-extrabold text-success" : "font-semibold text-fg-muted",
        )}
      >
        {ordinal(rank)}
        {better && <span className="sr-only"> (better)</span>}
      </span>
      <span className={better ? "font-semibold" : "text-fg-muted"}>{value}</span>
    </span>
  );
}
