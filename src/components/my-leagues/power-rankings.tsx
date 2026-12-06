import { Panel } from "@/components/dashboard/panel";
import { TeamCell } from "@/components/my-teams/standings";
import { Empty } from "@/components/my-teams/states";
import { ordinal } from "@/lib/fantasy/format";
import { seedPowerRankings, type PowerRankings } from "@/lib/my-leagues/power-rankings";
import { pctText, recordText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import { scoresPoints, type LeagueInfo } from "@/lib/yahoo/team";

/** Seed vs. real standing: ▲2 when the power seed is two spots better than the standings. */
function Movement({ seed, rank }: { seed: number; rank?: number }) {
  if (!rank) return <span className="text-fg-subtle">–</span>;
  const diff = rank - seed;
  return (
    <span className="inline-flex items-baseline justify-end gap-1.5">
      <span>{ordinal(rank)}</span>
      <span
        title={
          diff > 0
            ? `${diff} spot${diff === 1 ? "" : "s"} higher in the power rankings`
            : diff < 0
              ? `${-diff} spot${diff === -1 ? "" : "s"} lower in the power rankings`
              : "Same spot in both"
        }
        className={cn(
          "min-w-[2.25rem] text-xs font-medium",
          diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-fg-subtle",
        )}
      >
        {diff > 0 ? `▲${diff}` : diff < 0 ? `▼${-diff}` : "–"}
      </span>
    </span>
  );
}

/**
 * The alternate standings: every team seeded by its all-play record, with the
 * real standings alongside and the playoff cutoff applied to the power seeds.
 */
export function PowerRankingsTable({
  league,
  rankings,
  myTeamKeys,
}: {
  league: LeagueInfo;
  rankings: PowerRankings;
  myTeamKeys: string[];
}) {
  if (!rankings.weeks.length) {
    return (
      <Empty title="No power rankings yet">
        Power rankings start once the first regular-season week is final, and update every week after that.
      </Empty>
    );
  }

  const byKey = new Map(league.standings.map((r) => [r.teamKey, r]));
  const rows = seedPowerRankings(rankings, (key) => byKey.get(key)?.rank ?? 99).filter((r) => byKey.has(r.teamKey));
  const lastWeek = rankings.weeks.at(-1)!;
  const playoffTeams = league.settings.usesPlayoff ? league.settings.numPlayoffTeams : undefined;
  const how = scoresPoints(league)
    ? "Each week, every team's points against every other team's."
    : "Each week, every category against every other team, one result per category.";

  return (
    <Panel title="Power Rankings" description={`${how} Through week ${lastWeek}.`}>
      <div className="-mx-2 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-sm">
          <thead>
            <tr className="text-left text-xs text-fg-subtle">
              <th className="w-10 px-2 py-2 font-medium">#</th>
              <th className="px-2 py-2 font-medium">Team</th>
              <th className="px-2 py-2 text-right font-medium" title="Season record against every team, every week">
                All-play
              </th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Pct</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Wk {lastWeek}</th>
              <th className="hidden px-2 py-2 text-right font-medium md:table-cell">Record</th>
              <th className="px-2 py-2 text-right font-medium">Standing</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const team = byKey.get(row.teamKey)!;
              const yours = myTeamKeys.includes(row.teamKey);
              // Dashed top border on the first team below the cutoff; see Standings for why.
              const belowCutoff = playoffTeams !== undefined && playoffTeams > 0 && i === playoffTeams;
              return (
                <tr
                  key={row.teamKey}
                  className={cn(
                    "border-t",
                    belowCutoff ? "border-dashed border-fg/40" : "border-border",
                    yours && "bg-surface-muted font-semibold",
                  )}
                >
                  <td className="px-2 py-2 text-fg-muted tabular-nums">{row.seed}</td>
                  <td className="px-2 py-2">
                    <TeamCell row={team} current={false} yours={yours} />
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{recordText(row.total)}</td>
                  <td className="hidden px-2 py-2 text-right text-fg-muted tabular-nums sm:table-cell">
                    {pctText(row.pct)}
                  </td>
                  <td className="hidden px-2 py-2 text-right text-fg-muted tabular-nums sm:table-cell">
                    {row.lastWeek ? recordText(row.lastWeek) : "–"}
                  </td>
                  <td className="hidden px-2 py-2 text-right text-fg-muted tabular-nums md:table-cell">
                    {team.record ? recordText(team.record) : "–"}
                  </td>
                  <td className="px-2 py-2 text-right text-fg-muted tabular-nums">
                    <Movement seed={row.seed} rank={team.rank} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-fg-subtle">
        Standing is the real league rank. ▲ means a team is seeded higher here than in the standings, usually from
        tough matchups; ▼ means lower.
        {playoffTeams !== undefined && playoffTeams < rows.length && " The dashed line marks the playoff cutoff."}
      </p>
    </Panel>
  );
}
