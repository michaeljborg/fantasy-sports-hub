import { TeamCell } from "@/components/my-teams/standings";
import { Empty } from "@/components/my-teams/states";
import { allPlayPct, sumRecords, type CategoryRecords } from "@/lib/my-leagues/power-rankings";
import { pointsText, recordText } from "@/lib/my-teams/format";
import { num } from "@/lib/yahoo/parse";
import { scoresPoints, type LeagueInfo, type Record3, type StatCategory, type TeamTotals } from "@/lib/yahoo/team";
import { StatsTables, type StatsCell, type StatsView } from "./stats-tables";

const LAST = "last";

const isGoalie = (c: StatCategory) => c.positionTypes.includes("G") && !c.positionTypes.includes("P");

/** Hockey's skater categories, then its goalie categories. Other sports have one group. */
function groupsOf(league: LeagueInfo) {
  const group = (categories: StatCategory[]) => categories.map((c) => ({ id: c.id, label: c.label, title: c.name }));
  const goalies = league.categories.filter(isGoalie);
  const skaters = league.categories.filter((c) => !isGoalie(c));
  if (league.sport !== "hockey" || !goalies.length || !skaters.length) return [group(league.categories)];
  return [group(skaters), group(goalies)];
}

/** Records sort by win percentage, with ties as half a win. */
const recordCell = (r: Record3): StatsCell => ({ text: recordText(r), value: allPlayPct(r) });

function winLossView(winLoss: { weeks: number[]; records: CategoryRecords } | null): StatsView {
  const view = { id: "win-loss", label: "Win-Loss", lowerIsBetter: [], cells: {} };
  if (!winLoss) {
    return { ...view, message: "Couldn't get every week's stats from Yahoo. Try Refresh below." };
  }
  const lastWeek = winLoss.weeks.at(-1);
  if (lastWeek === undefined) {
    return { ...view, message: "Win-loss records start once the first regular-season week is final." };
  }
  return {
    ...view,
    last: { id: LAST, label: "Total", title: "All categories added up" },
    cells: Object.fromEntries(
      Object.entries(winLoss.records).map(([teamKey, records]) => [
        teamKey,
        {
          ...Object.fromEntries(Object.entries(records).map(([id, r]) => [id, recordCell(r)])),
          [LAST]: recordCell(sumRecords(Object.values(records))),
        },
      ]),
    ),
    note: `Regular-season matchups through week ${lastWeek}.`,
  };
}

function totalsView(league: LeagueInfo, totals: Record<string, TeamTotals>): StatsView {
  const cellsOf = ({ stats, points }: TeamTotals) => {
    const cells: Record<string, StatsCell> = {};
    for (const c of league.categories) cells[c.id] = { text: stats[c.id] || "–", value: num(stats[c.id]) };
    if (points !== undefined) cells[LAST] = { text: pointsText(points), value: points };
    return cells;
  };
  return {
    id: "totals",
    label: "Totals",
    last: scoresPoints(league) ? { id: LAST, label: "Fan Pts", title: "Fantasy points" } : undefined,
    cells: Object.fromEntries(Object.entries(totals).map(([teamKey, t]) => [teamKey, cellsOf(t)])),
    lowerIsBetter: league.categories.filter((c) => !c.higherIsBetter).map((c) => c.id),
  };
}

/**
 * Yahoo's league stats: each team's win-loss record per category, and its
 * season totals. Leagues without weekly matchups (rotisserie, total points)
 * only have totals.
 */
export function LeagueStats({
  league,
  totals,
  hasWinLoss,
  winLoss,
  myTeamKeys,
}: {
  league: LeagueInfo;
  totals: Record<string, TeamTotals>;
  hasWinLoss: boolean;
  /** Null if the weekly scores couldn't be loaded */
  winLoss: { weeks: number[]; records: CategoryRecords } | null;
  myTeamKeys: string[];
}) {
  const hasTotals = Object.values(totals).some((t) => Object.values(t.stats).some((v) => v !== ""));
  if (!hasTotals || !league.categories.length) {
    return <Empty title="No stats yet">League stats show up here once the season starts.</Empty>;
  }

  return (
    <StatsTables
      teams={league.standings.map((row) => {
        const yours = myTeamKeys.includes(row.teamKey);
        return { key: row.teamKey, name: row.name, yours, cell: <TeamCell row={row} current={false} yours={yours} /> };
      })}
      groups={groupsOf(league)}
      views={[...(hasWinLoss ? [winLossView(winLoss)] : []), totalsView(league, totals)]}
    />
  );
}
