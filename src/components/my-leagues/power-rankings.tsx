import { Panel } from "@/components/dashboard/panel";
import { TeamCell } from "@/components/my-teams/standings";
import { Empty } from "@/components/my-teams/states";
import { InfoButton } from "@/components/ui/dialog";
import { ordinal } from "@/lib/fantasy/format";
import { seedPowerRankings, type PowerRankings, type PowerRow } from "@/lib/my-leagues/power-rankings";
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

/** What the info button explains: the math, then each column. */
function HowItWorks({
  league,
  leader,
  teamCount,
  lastWeek,
  hasCutoff,
}: {
  league: LeagueInfo;
  leader: PowerRow;
  teamCount: number;
  lastWeek: number;
  hasCutoff: boolean;
}) {
  const points = scoresPoints(league);
  const opponents = teamCount - 1;
  const categories = league.categories.length;
  const heading = "font-semibold text-fg";
  const columns = [
    ["#", "Power Rankings seed. 1 is the best all-play win percentage."],
    ["Team", "Team name and manager. Your team is highlighted."],
    ["All-play Record", "Season total of those weekly results: wins–losses, then ties if there are any."],
    ["Pct", "All-play win percentage. This sets the order."],
    [`Wk ${lastWeek}`, "All-play record for the latest final week only."],
    ["Actual Record", "The team's real record in the league standings, from its scheduled matchups."],
    [
      "Standing",
      "The team's real place in the standings. ▲ means it's seeded that many spots higher here, ▼ that many lower, and – the same.",
    ],
  ];

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className={heading}>The math</h3>
        <p>
          Your actual record depends on who you happened to play. All-play removes that luck: each week, every team is
          compared with every other team, as if it had played the whole league.
        </p>
        <p>
          {points
            ? `Outscoring a team that week is a win. With ${teamCount} teams, each team gets ${opponents} results a week.`
            : `Each category against each team is its own win, loss or tie. With ${teamCount} teams and ${categories} categories, each team gets up to ${opponents} × ${categories} = ${opponents * categories} results a week.`}
        </p>
        <p className="rounded-xl bg-surface-muted px-3 py-2 text-fg">
          Pct = (wins + ½ × ties) ÷ all results
          <span className="mt-0.5 block text-xs text-fg-muted">
            The #1 seed&apos;s {recordText(leader.total)} works out to {pctText(leader.pct)}.
          </span>
        </p>
        <p>
          Teams are seeded by Pct. Ties go to the team with more all-play wins, then to the one higher in the real
          standings. Only final regular-season weeks count.
        </p>
      </section>
      <section>
        <h3 className={heading}>The columns</h3>
        <dl className="mt-2 divide-y divide-border">
          {columns.map(([name, meaning]) => (
            <div key={name} className="grid grid-cols-[6.5rem_1fr] gap-3 py-2">
              <dt className="font-medium text-fg">{name}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
        {hasCutoff && <p className="mt-2">The dashed line marks the playoff cutoff, applied to these seeds.</p>}
        <p className="mt-2 text-xs text-fg-subtle md:hidden">Some columns only show on wider screens.</p>
      </section>
    </div>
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
    <Panel
      title="Power Rankings"
      titleAction={
        rows.length > 0 && (
          <InfoButton title="How Power Rankings work">
            <HowItWorks
              league={league}
              leader={rows[0]}
              teamCount={rows.length}
              lastWeek={lastWeek}
              hasCutoff={!!playoffTeams && playoffTeams < rows.length}
            />
          </InfoButton>
        )
      }
      description={`${how} Through week ${lastWeek}.`}
    >
      <div className="-mx-2 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-sm">
          <thead>
            <tr className="text-left text-xs text-fg-subtle">
              <th className="w-10 px-2 py-2 font-medium">#</th>
              <th className="px-2 py-2 font-medium">Team</th>
              <th
                className="px-2 py-2 text-right font-medium whitespace-nowrap"
                title="Season record against every team, every week"
              >
                All-play Record
              </th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Pct</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Wk {lastWeek}</th>
              <th className="hidden px-2 py-2 text-right font-medium whitespace-nowrap md:table-cell">Actual Record</th>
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
    </Panel>
  );
}
