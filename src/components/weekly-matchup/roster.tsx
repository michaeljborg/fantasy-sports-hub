import { WeekDots } from "@/components/dashboard/week-dots";
import { GROUPS, PlayerStatus, POSITION_TYPE_LABEL } from "@/components/my-teams/roster-list";
import { TeamLogo } from "@/components/yahoo-ui";
import { dayText, pointsText, weekdayText } from "@/lib/my-teams/format";
import { groupOf } from "@/lib/my-teams/roster";
import { gameDays, type WeekGames } from "@/lib/schedule";
import { cn } from "@/lib/navigation";
import {
  isPointsLeague,
  scoresPoints,
  type LeagueInfo,
  type PlayerWeek,
  type RosterPlayer,
  type StatCategory,
} from "@/lib/yahoo/team";
import { RosterPanel, type RosterView } from "./roster-panel";

type Column = { id: string; label: string; title: string; value: (p: RosterPlayer) => React.ReactNode; left?: boolean };
type StatsOf = (p: RosterPlayer) => PlayerWeek["stats"] | undefined;

/**
 * Your players by slot. Points leagues show each player's points this week and
 * this season side by side; category leagues switch between the two.
 */
export function Roster({
  league,
  players,
  weekStats,
  games,
  today,
}: {
  league: LeagueInfo;
  players: RosterPlayer[];
  /** Null when there's no current week, or Yahoo has no weekly stats */
  weekStats: Record<string, PlayerWeek> | null;
  games?: WeekGames | null;
  /** "YYYY-MM-DD" */
  today: string;
}) {
  // Football teams play once a week, so there's nothing to compare.
  const schedule = games && league.sport !== "football" ? [gamesColumn(games, today)] : [];
  // Yahoo calls football points leagues "head", like category leagues, so check the standings too.
  if (isPointsLeague(league) || scoresPoints(league)) {
    return <RosterPanel views={[pointsView(players, weekStats, schedule)]} />;
  }

  const view = (id: string, label: string, description: string, statsOf: StatsOf): RosterView => ({
    id,
    label,
    description,
    content: <CategoryTables league={league} players={players} statsOf={statsOf} schedule={schedule} />,
  });
  const season = view("season", "Season", "Season totals", (p) => p.stats);
  const week = weekStats && view("week", "This week", "Totals so far this week", (p) => weekStats[p.playerKey]?.stats);
  return <RosterPanel views={week ? [week, season] : [season]} />;
}

/** A mark per day of the week, filled when the player's team plays. */
function gamesColumn(games: WeekGames, today: string): Column {
  const days = games.days.map((day) => ({ short: weekdayText(day), date: dayText(day) }));
  // Past the week's end, every day is behind us.
  const next = games.days.findIndex((day) => day >= today);
  return {
    id: "games",
    label: "Games",
    title: "Days with a game this week",
    left: true,
    value: (p) => <WeekDots games={gameDays(games, p.proTeam)} days={days} today={next < 0 ? days.length : next} />,
  };
}

function pointsView(
  players: RosterPlayer[],
  weekStats: Record<string, PlayerWeek> | null,
  schedule: Column[],
): RosterView {
  const text = (points?: number) => (points === undefined ? undefined : pointsText(points));
  const week: Column = {
    id: "week",
    label: "This week",
    title: "Fantasy points this week",
    value: (p) => text(weekStats?.[p.playerKey]?.points),
  };
  const season: Column = {
    id: "season",
    label: "Season",
    title: "Fantasy points this season",
    value: (p) => text(p.points),
  };
  return {
    id: "points",
    label: "Points",
    description: "Fantasy points per player",
    content: <RosterTable players={players} columns={[...schedule, ...(weekStats ? [week, season] : [season])]} />,
  };
}

/** One table, or two in hockey: skaters and goalies score different categories. */
function CategoryTables({
  league,
  players,
  statsOf,
  schedule,
}: {
  league: LeagueInfo;
  players: RosterPlayer[];
  statsOf: StatsOf;
  schedule: Column[];
}) {
  const columnsOf = (categories: StatCategory[]): Column[] => [
    ...schedule,
    ...categories.map((c) => ({ id: c.id, label: c.label, title: c.name, value: (p: RosterPlayer) => statsOf(p)?.[c.id] })),
  ];
  if (league.sport !== "hockey") return <RosterTable players={players} columns={columnsOf(league.categories)} />;

  const types = [...new Set(players.map((p) => p.positionType ?? ""))];
  return (
    <div className="space-y-6">
      {types.map((type) => (
        <div key={type}>
          <h3 className="mb-2 text-sm font-semibold text-fg-muted">{POSITION_TYPE_LABEL[type] ?? type}</h3>
          <RosterTable
            players={players.filter((p) => (p.positionType ?? "") === type)}
            columns={columnsOf(league.categories.filter((c) => !c.positionTypes.length || c.positionTypes.includes(type)))}
          />
        </div>
      ))}
    </div>
  );
}

/** Starters, bench and injured list. The player column stays put while the stats scroll sideways. */
function RosterTable({ players, columns }: { players: RosterPlayer[]; columns: Column[] }) {
  return (
    <div className="-mx-5 overflow-x-auto sm:-mx-6">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-border text-xs text-fg-subtle">
            <th scope="col" className="w-16 py-2 pr-2 pl-5 text-left font-medium sm:w-20 sm:pl-6">
              Slot
            </th>
            <th scope="col" className="sticky left-0 z-10 bg-surface px-2 py-2 text-left font-medium">
              Player
            </th>
            {columns.map((c) => (
              <th
                key={c.id}
                scope="col"
                title={c.title}
                className={cn("px-2 py-2 font-medium whitespace-nowrap last:pr-5 sm:last:pr-6", c.left ? "text-left" : "text-right")}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map((group) => {
          const rows = players.filter((p) => groupOf(p.slot) === group.id);
          if (!rows.length) return null;
          return (
            <tbody key={group.id}>
              <tr>
                <th
                  colSpan={columns.length + 2}
                  scope="colgroup"
                  className="bg-surface-muted/50 px-5 py-1.5 text-left text-xs font-semibold text-fg-muted sm:px-6"
                >
                  {group.title}
                </th>
              </tr>
              {rows.map((p) => (
                <tr key={p.playerKey} className="border-b border-border last:border-0">
                  <td className="py-2 pr-2 pl-5 text-xs font-semibold text-fg-muted sm:pl-6">{p.slot ?? "–"}</td>
                  <th scope="row" className="sticky left-0 z-10 bg-surface px-2 py-2 text-left font-normal">
                    <PlayerCell player={p} />
                  </th>
                  {columns.map((c) => (
                    <td
                      key={c.id}
                      className={cn("px-2 py-2 whitespace-nowrap last:pr-5 sm:last:pr-6", c.left ? "text-left" : "text-right")}
                    >
                      {c.value(p) || "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

export function PlayerCell({ player, width = "w-40 sm:w-56" }: { player: RosterPlayer; width?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", width)}>
      <TeamLogo name={player.name} url={player.headshotUrl} size="sm" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-medium">{player.name}</span>
          <PlayerStatus player={player} />
        </span>
        <span className="block truncate text-xs text-fg-subtle">
          {[player.proTeam, player.positions?.replaceAll(",", ", ")].filter(Boolean).join(" · ")}
        </span>
      </span>
    </span>
  );
}
