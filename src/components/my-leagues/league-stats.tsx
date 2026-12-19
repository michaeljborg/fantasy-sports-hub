import { Panel } from "@/components/dashboard/panel";
import { TeamCell } from "@/components/my-teams/standings";
import { Empty } from "@/components/my-teams/states";
import { sumRecords, type CategoryRecords } from "@/lib/my-leagues/power-rankings";
import { pointsText, recordText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import { scoresPoints, type LeagueInfo, type StatCategory, type TeamTotals } from "@/lib/yahoo/team";
import { StatsView } from "./stats-view";

type Group = { label: string; categories: StatCategory[] };

const isGoalie = (c: StatCategory) => c.positionTypes.includes("G") && !c.positionTypes.includes("P");

/** Hockey's skater and goalie categories, side by side in one table. Other sports have one group. */
function groupsOf(league: LeagueInfo): Group[] {
  const all = { label: "", categories: league.categories };
  if (league.sport !== "hockey") return [all];
  const goalies = league.categories.filter(isGoalie);
  const skaters = league.categories.filter((c) => !isGoalie(c));
  if (!goalies.length || !skaters.length) return [all];
  return [
    { label: "Forwards / Defensemen", categories: skaters },
    { label: "Goalies", categories: goalies },
  ];
}

/** One row per team in standings order, one column per category, and a closing column. */
function StatsTable({
  league,
  myTeamKeys,
  cell,
  last,
}: {
  league: LeagueInfo;
  myTeamKeys: string[];
  cell: (teamKey: string, category: StatCategory) => string;
  last?: { label: string; title: string; cell: (teamKey: string) => string };
}) {
  const groups = groupsOf(league);
  // Stays put while the categories scroll sideways. The row sets the background it inherits.
  const teamColumn = "sticky left-0 z-10 bg-inherit px-2 py-2";
  // Hockey can have 15 or more categories: tighter cells let them fit on a desktop screen.
  const dense = league.categories.length > 12;
  const pad = dense ? "px-1.5 py-2" : "px-2 py-2";
  const divider = (group: number, i: number) => group > 0 && i === 0 && "border-l border-border";

  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full min-w-max text-sm">
        <thead className="text-xs text-fg-subtle">
          {groups.length > 1 && (
            <tr className="bg-surface">
              <td className={teamColumn} />
              {groups.map((g, i) => (
                <th
                  key={g.label}
                  scope="colgroup"
                  colSpan={g.categories.length}
                  className={cn(pad, "text-left font-medium text-fg-muted", divider(i, 0))}
                >
                  {/* Stays visible beside the team column while its categories scroll. */}
                  <span className={cn("sticky inline-block", dense ? "left-42" : "left-42 sm:left-54")}>{g.label}</span>
                </th>
              ))}
              {last && <td className="border-l border-border" />}
            </tr>
          )}
          <tr className="bg-surface">
            <th scope="col" className={cn(teamColumn, "text-left font-medium")}>
              Team
            </th>
            {groups.map((g, gi) =>
              g.categories.map((c, i) => (
                <th
                  key={c.id}
                  scope="col"
                  title={c.name}
                  className={cn(pad, "text-right font-medium whitespace-nowrap", divider(gi, i))}
                >
                  {c.label}
                </th>
              )),
            )}
            {last && (
              <th
                scope="col"
                title={last.title}
                className={cn(pad, "border-l border-border text-right font-medium whitespace-nowrap")}
              >
                {last.label}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {league.standings.map((team) => {
            const yours = myTeamKeys.includes(team.teamKey);
            return (
              <tr
                key={team.teamKey}
                className={cn("border-t border-border", yours ? "bg-surface-muted font-semibold" : "bg-surface")}
              >
                <td className={teamColumn}>
                  <div className={cn("w-36", !dense && "sm:w-48")}>
                    <TeamCell row={team} current={false} yours={yours} />
                  </div>
                </td>
                {groups.map((g, gi) =>
                  g.categories.map((c, i) => (
                    <td
                      key={c.id}
                      className={cn(pad, "text-right whitespace-nowrap tabular-nums", dense && "text-xs", divider(gi, i))}
                    >
                      {cell(team.teamKey, c)}
                    </td>
                  )),
                )}
                {last && (
                  <td
                    className={cn(
                      pad,
                      "border-l border-border text-right font-semibold whitespace-nowrap tabular-nums",
                      dense && "text-xs",
                    )}
                  >
                    {last.cell(team.teamKey)}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Yahoo's league stats: each team's win-loss record per category, and its
 * season totals. Leagues without category matchups (points, rotisserie) only
 * have totals.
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

  const totalsTable = (
    <StatsTable
      league={league}
      myTeamKeys={myTeamKeys}
      cell={(teamKey, c) => totals[teamKey]?.stats[c.id] || "–"}
      last={
        scoresPoints(league)
          ? {
              label: "Fan Pts",
              title: "Fantasy points",
              cell: (teamKey) => {
                const points = totals[teamKey]?.points;
                return points === undefined ? "–" : pointsText(points);
              },
            }
          : undefined
      }
    />
  );
  if (!hasWinLoss) {
    return (
      <Panel title="Stats" description="Season totals.">
        {totalsTable}
      </Panel>
    );
  }

  const lastWeek = winLoss?.weeks.at(-1);
  const winLossTable =
    winLoss && lastWeek !== undefined ? (
      <>
        <StatsTable
          league={league}
          myTeamKeys={myTeamKeys}
          cell={(teamKey, c) => {
            const record = winLoss.records[teamKey]?.[c.id];
            return record ? recordText(record) : "–";
          }}
          last={{
            label: "Total",
            title: "All categories added up",
            cell: (teamKey) => recordText(sumRecords(Object.values(winLoss.records[teamKey] ?? {}))),
          }}
        />
        <p className="mt-4 text-xs text-fg-subtle">Regular-season matchups through week {lastWeek}.</p>
      </>
    ) : (
      <p className="py-6 text-sm text-fg-muted">
        {winLoss
          ? "Win-loss records start once the first regular-season week is final."
          : "Couldn't load the weekly results from Yahoo. Reload the page to try again."}
      </p>
    );

  return (
    <Panel title="Stats" description="Each team's record and season totals per category.">
      <StatsView winLoss={winLossTable} totals={totalsTable} />
    </Panel>
  );
}
