import Link from "next/link";
import { FIRST_CELL, LAST_CELL, Panel } from "@/components/dashboard/panel";
import { TeamLogo } from "@/components/yahoo-ui";
import { ordinal } from "@/lib/fantasy/format";
import { pctText, pointsText, recordText } from "@/lib/my-teams/format";
import { profileHref } from "@/lib/my-leagues/sections";
import { teamHref } from "@/lib/my-teams/sections";
import { teamSlug } from "@/lib/my-teams/slug";
import { cn, NAV_FORWARD } from "@/lib/navigation";
import type { LeagueInfo, StandingRow } from "@/lib/yahoo/team";

export function Tile({
  label,
  value,
  detail,
}: {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
}) {
  return (
    <div className="bg-surface-muted/60 px-4 py-3">
      <p className="text-xs text-fg-muted">{label}</p>
      <p className="mt-1 font-display text-2xl leading-none font-bold tabular-nums">{value}</p>
      {detail && <p className="mt-1 text-xs text-fg-subtle">{detail}</p>}
    </div>
  );
}

/**
 * The league table, after one team's standing as tiles (if `teamKey` is given).
 * Teams link to their profile in My Leagues; your own link to My Teams.
 */
export function Standings({
  league,
  teamKey,
  myTeamKeys,
}: {
  league: LeagueInfo;
  /** The team the page is about; its row is highlighted and isn't a link */
  teamKey?: string;
  myTeamKeys: string[];
}) {
  const me = league.standings.find((r) => r.teamKey === teamKey);
  const playoffTeams = league.settings.usesPlayoff ? league.settings.numPlayoffTeams : undefined;

  return (
    <Panel title="Standings" flush>
      {me && (
        <div className="grid grid-cols-2 gap-3 px-5 pt-5 pb-3 sm:grid-cols-4 sm:px-6">
          <Tile
            label="Rank"
            value={me.rank ? ordinal(me.rank) : "–"}
            detail={league.numTeams ? `of ${league.numTeams}` : undefined}
          />
          <Tile
            label="Record"
            value={me.record ? recordText(me.record) : "–"}
            detail={me.winPct !== undefined ? `${pctText(me.winPct)} win rate` : undefined}
          />
          <Tile label="Streak" value={me.streak ?? "–"} />
          <Tile
            label={me.clinchedPlayoffs ? "Playoffs" : "Playoff seed"}
            value={me.clinchedPlayoffs ? "Clinched" : me.playoffSeed ? ordinal(me.playoffSeed) : "–"}
            detail={me.clinchedPlayoffs && me.playoffSeed ? `${ordinal(me.playoffSeed)} seed` : undefined}
          />
        </div>
      )}
      <StandingsTable
        rows={league.standings}
        teamKey={teamKey}
        myTeamKeys={myTeamKeys}
        playoffTeams={playoffTeams}
      />
    </Panel>
  );
}

/** Logo, name and manager. The name links to the team: yours in My Teams, others' profiles in My Leagues. */
export function TeamCell({ row, current, yours }: { row: StandingRow; current: boolean; yours: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <TeamLogo name={row.name} url={row.logoUrl} size="sm" />
      <span className="min-w-0">
        {current ? (
          <span className="block truncate">{row.name}</span>
        ) : (
          // No prefetch={true}: loading every team ahead would be dozens of Yahoo calls.
          <Link
            href={yours ? teamHref(teamSlug(row.teamKey)) : profileHref(row.teamKey)}
            transitionTypes={NAV_FORWARD}
            className="block truncate underline-offset-4 hover:underline"
          >
            {row.name}
          </Link>
        )}
        {row.manager && <span className="block truncate text-xs font-normal text-fg-subtle">{row.manager}</span>}
      </span>
    </span>
  );
}

function StandingsTable({
  rows,
  teamKey,
  myTeamKeys,
  playoffTeams,
}: {
  rows: StandingRow[];
  teamKey?: string;
  myTeamKeys: string[];
  playoffTeams?: number;
}) {
  if (!rows.length) return null;
  const hasPoints = rows.some((r) => r.pointsFor !== undefined);
  // The last column, unless the screen is wide enough for the points columns.
  const streakCell = cn("px-2 py-2 text-right", LAST_CELL, hasPoints && "md:pr-2");

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-sm">
        <thead>
          <tr className="text-left text-xs text-fg-subtle">
            <th className={cn(FIRST_CELL, "w-14 px-2 py-2 font-medium")}>#</th>
            <th className="px-2 py-2 font-medium">Team</th>
            <th className="px-2 py-2 text-right font-medium">Record</th>
            <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Pct</th>
            <th className={cn(streakCell, "font-medium")}>Streak</th>
            {hasPoints && <th className="hidden px-2 py-2 text-right font-medium md:table-cell">For</th>}
            {hasPoints && (
              <th className={cn(LAST_CELL, "hidden px-2 py-2 text-right font-medium md:table-cell")}>Against</th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const current = row.teamKey === teamKey;
            const yours = myTeamKeys.includes(row.teamKey);
            // On the league page, with no current team, yours is the highlighted row.
            const highlight = teamKey ? current : yours;
            // The first team below the cutoff. The table merges row borders, and a solid
            // border beats a dashed one, so the dashed line must be this row's only top border.
            const belowCutoff = playoffTeams !== undefined && playoffTeams > 0 && i === playoffTeams;
            return (
              <tr
                key={row.teamKey}
                aria-current={current ? "true" : undefined}
                className={cn(
                  "border-t",
                  belowCutoff ? "border-dashed border-fg/40" : "border-border-strong",
                  highlight && "bg-surface-muted font-semibold",
                )}
              >
                <td className={cn(FIRST_CELL, "px-2 py-2 text-fg-muted tabular-nums")}>{row.rank ?? "–"}</td>
                <td className="px-2 py-2">
                  <TeamCell row={row} current={current} yours={yours} />
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{row.record ? recordText(row.record) : "–"}</td>
                <td className="hidden px-2 py-2 text-right text-fg-muted tabular-nums sm:table-cell">
                  {row.winPct !== undefined ? pctText(row.winPct) : "–"}
                </td>
                <td className={cn(streakCell, "text-fg-muted")}>{row.streak ?? "–"}</td>
                {hasPoints && (
                  <td className="hidden px-2 py-2 text-right text-fg-muted tabular-nums md:table-cell">
                    {row.pointsFor !== undefined ? pointsText(row.pointsFor) : "–"}
                  </td>
                )}
                {hasPoints && (
                  <td className={cn(LAST_CELL, "hidden px-2 py-2 text-right text-fg-muted tabular-nums md:table-cell")}>
                    {row.pointsAgainst !== undefined ? pointsText(row.pointsAgainst) : "–"}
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
