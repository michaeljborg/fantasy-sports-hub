import { Panel } from "@/components/dashboard/panel";
import { RadarChart } from "@/components/dashboard/radar-chart";
import { pointsLines } from "@/components/my-teams/season-stats";
import { Tile } from "@/components/my-teams/standings";
import { ordinal } from "@/lib/fantasy/format";
import { tierOf, tierText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import { num } from "@/lib/yahoo/parse";
import type { CategoryStat, LeagueInfo, SeasonStats } from "@/lib/yahoo/team";

type Ranked = CategoryStat & { rank: number };

/** The categories the team has a league rank in. */
export const rankedCategories = (season: SeasonStats | null) =>
  (season?.categories ?? []).filter((c): c is Ranked => c.rank !== undefined);

/**
 * Where the team ranks in the league: points for and against in points
 * leagues, and every scoring category where Yahoo has season totals (not in
 * football).
 */
export function SeasonProfile({
  league,
  season,
  teamKey,
}: {
  league: LeagueInfo;
  season: SeasonStats | null;
  teamKey: string;
}) {
  const points = pointsLines(league, teamKey);
  const categories = rankedCategories(season);
  if (!points.length && !categories.length) return null;

  return (
    <Panel title="Season profile" description="Where your team ranks in the league" bodyClassName="space-y-6">
      {points.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {points.map((l) => (
            <div key={l.id} title={l.name}>
              <Tile label={l.label} value={l.value} detail={l.rank && `${ordinal(l.rank)} of ${l.of}`} />
            </div>
          ))}
        </div>
      )}
      {categories.length > 0 && (
        <div className="grid items-center gap-6 lg:grid-cols-2 lg:gap-10">
          {/* Fewer than three categories don't make a shape. */}
          {categories.length > 2 && <RankChart categories={categories} />}
          <RankTable categories={categories} />
        </div>
      )}
    </Panel>
  );
}

/**
 * Spider chart: 1st place on the outer edge, last place at the center. With an
 * `opponent` (ranks by category ID), both teams share the chart.
 */
export function RankChart({
  categories,
  opponent,
}: {
  categories: Ranked[];
  opponent?: { name: string; ranks: Map<string, number> };
}) {
  const { of } = categories[0];
  const strength = (rank: number) => (of > 1 ? (of - rank) / (of - 1) : 1);
  const third = of / 3;
  const axes = categories.map(({ category, rank }) => {
    const theirs = opponent?.ranks.get(category.id);
    const versus = opponent && theirs !== undefined ? `, ${opponent.name} ${ordinal(theirs)}` : "";
    return {
      key: category.id,
      label: category.label,
      value: strength(rank),
      other: theirs === undefined ? undefined : strength(theirs),
      figure: ordinal(rank),
      detail: `${category.name}: ${versus ? "you " : ""}${ordinal(rank)}${versus} of ${of}`,
    };
  });
  return (
    <RadarChart
      axes={axes}
      rings={[strength(third + 0.5), strength(of - third + 0.5)]}
      label={`Season category ranks: ${axes.map((a) => a.detail).join("; ")}`}
    />
  );
}

/** A table with a border of its own, next to a chart. */
export const boxedTable =
  "border border-border-strong [&_:is(td,th):first-child]:pl-3 [&_:is(td,th):last-child]:pr-3";

function RankTable({ categories }: { categories: Ranked[] }) {
  return (
    <table className={cn(boxedTable, "w-full text-sm tabular-nums")}>
      <thead>
        <tr className="border-b border-border-strong bg-fg/10 text-xs text-fg-muted">
          <th scope="col" className="w-16 py-2 text-left font-medium">Rank</th>
          <th scope="col" className="py-2 text-left font-medium">Category</th>
          <th scope="col" className="w-20 py-2 text-right font-medium">You</th>
          <th scope="col" title="League average" className="w-20 py-2 text-right font-medium">Average</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-strong">
        {categories.map(({ category, value, rank, of, average }) => (
          <tr key={category.id}>
            <td className={cn("py-2 font-display text-2xl leading-none font-extrabold", tierText[tierOf(rank, of)])}>
              {ordinal(rank)}
            </td>
            <th scope="row" className="max-w-0 truncate py-2 text-left font-normal">
              <span className="font-semibold">{category.label}</span>
              <span className="ml-2 text-fg-muted">{category.name}</span>
            </th>
            <td className="py-2 text-right font-semibold">
              <span className="sr-only">{comparedText(num(value), num(average))}</span>
              {value}
            </td>
            <td className="py-2 text-right text-fg-muted">{average ?? "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** For screen readers, next to the team's value. */
function comparedText(mine?: number, average?: number) {
  if (mine === undefined || average === undefined || mine === average) return "";
  return `${mine > average ? "Above" : "Below"} the league average: `;
}
