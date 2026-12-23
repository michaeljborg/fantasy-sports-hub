import { Panel } from "@/components/dashboard/panel";
import { ordinal } from "@/lib/fantasy/format";
import { pointsText, tierOf, tierText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import type { LeagueInfo, SeasonStats as Stats, StandingRow } from "@/lib/yahoo/team";

export type Line = { id: string; label: string; name: string; value: string; rank?: number; of: number };

const gamesOf = (row: StandingRow) => (row.record ? row.record.w + row.record.l + row.record.t : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Standard competition ranking (1, 2, 2, 4). */
function rankAmong(mine: number, all: number[], higherIsBetter: boolean) {
  return 1 + all.filter((v) => (higherIsBetter ? v > mine : v < mine)).length;
}

/**
 * Points for and against, in total and per game, ranked in the league. Read
 * from the standings, which carry them in every points league: Yahoo marks
 * football points leagues as "head" like category leagues, so the scoring type
 * can't be trusted here.
 */
export function pointsLines(league: LeagueInfo, teamKey: string): Line[] {
  const me = league.standings.find((r) => r.teamKey === teamKey);
  if (me?.pointsFor === undefined) return [];
  const games = gamesOf(me);

  const metric = (
    id: string,
    label: string,
    name: string,
    pick: (r: StandingRow) => number | undefined,
    higherIsBetter: boolean,
  ): Line | undefined => {
    const mine = pick(me);
    if (mine === undefined) return undefined;
    const all = league.standings.map(pick).filter((v): v is number => v !== undefined);
    return { id, label, name, value: pointsText(round2(mine)), rank: rankAmong(mine, all, higherIsBetter), of: all.length };
  };
  const perGame = (pick: (r: StandingRow) => number | undefined) => (r: StandingRow) => {
    const total = pick(r);
    const g = gamesOf(r);
    return total === undefined || !g ? undefined : total / g;
  };

  return [
    metric("pf", "PF", "Points for", (r) => r.pointsFor, true),
    metric("pa", "PA", "Points against (fewer is better)", (r) => r.pointsAgainst, false),
    games ? metric("pf-avg", "PF / game", `Points for per game, over ${games} games`, perGame((r) => r.pointsFor), true) : undefined,
    games
      ? metric("pa-avg", "PA / game", `Points against per game, over ${games} games (fewer is better)`, perGame((r) => r.pointsAgainst), false)
      : undefined,
  ].filter((l): l is Line => !!l);
}

/**
 * Season totals per scoring category, with the team's rank in the league for
 * each. Sits in the Overview's side column, one row per category. On large
 * screens the column is capped at the Standings height, and the rows shrink to
 * fit it. Points leagues (football, hockey) show points for and against instead.
 */
export function SeasonStats({ stats, league, teamKey }: { stats: Stats | null; league: LeagueInfo; teamKey: string }) {
  const points = pointsLines(league, teamKey);
  const lines: Line[] = points.length
    ? points
    : (stats?.categories ?? []).map(({ category, value, rank, of }) => ({
        id: category.id,
        label: category.label,
        name: category.name,
        value: value || "–",
        rank,
        of,
      }));
  if (!lines.length) return null;

  return (
    <Panel
      title="Season stats"
      flush
      className="flex min-h-0 flex-col"
      bodyClassName="flex min-h-0 flex-col overflow-hidden"
    >
      {/* Rows start at 2.5rem and shrink to fit the space beside Standings, so the list never scrolls. */}
      <ul className="flex min-h-0 flex-col divide-y divide-border-strong text-sm">
        {lines.map(({ id, label, name, value, rank, of }) => (
          <li
            key={id}
            title={name}
            className="flex min-h-0 flex-[0_1_2.5rem] items-center justify-between gap-3 px-5 whitespace-nowrap sm:px-6"
          >
            <span className="min-w-0 truncate text-fg-muted">{label}</span>
            <span className="flex shrink-0 items-baseline gap-3">
              <span className="font-medium tabular-nums">{value}</span>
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
