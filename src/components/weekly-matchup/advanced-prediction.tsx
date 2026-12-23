import { Panel } from "@/components/dashboard/panel";
import { Empty, LoadError } from "@/components/my-teams/states";
import { pctText } from "@/lib/my-teams/format";
import type { Shots, TeamProjection } from "@/lib/weekly-matchup/advanced-prediction";
import { loadAdvancedPrediction } from "@/lib/weekly-matchup/loaders";
import type { StatCategory } from "@/lib/yahoo/team";
import { Prediction } from "./prediction";
import { RecommendationsPanel } from "./recommendations";
import { PlayerCell } from "./roster";
import { ViewPanel } from "./view-panel";

const totalText = (value: number, isPercentage: boolean) => (isPercentage ? pctText(value) : value.toFixed(1));

/** The advanced prediction on Matchup Analysis: players' averages × the games they start this week. */
export async function AdvancedPrediction({ teamKey, leagueKey }: { teamKey: string; leagueKey: string }) {
  const result = await loadAdvancedPrediction(teamKey, leagueKey);
  if (result.status === "error") return <LoadError problem={result.problem} what="the advanced prediction" />;
  if (result.status !== "ok") return null;
  if (!result.data) return <Empty title="Advanced prediction">Only available for basketball.</Empty>;

  const { categories, mine, theirs, calls, recommendations } = result.data;
  if (!calls.length) {
    return <Empty title="Advanced prediction">Neither lineup can be projected yet. Both teams need players with stats who start a game this week.</Empty>;
  }
  return (
    <>
      <Prediction
        title="Advanced prediction"
        unit="This week"
        calls={calls.map((c) => ({
          ...c,
          mine: totalText(c.mine, c.isPercentage),
          theirs: totalText(c.theirs, c.isPercentage),
        }))}
      />
      {recommendations && <RecommendationsPanel now={calls} recommendations={recommendations} />}
      <ViewPanel
        title="Projected totals"
        switchLabel="Team"
        flush
        views={[
          { id: "mine", label: "You", content: <TotalsTable team={mine} categories={categories} /> },
          { id: "theirs", label: "Opponent", content: <TotalsTable team={theirs} categories={categories} /> },
        ]}
      />
    </>
  );
}

export function AdvancedPredictionSkeleton() {
  return (
    <Panel title="Advanced prediction">
      <div aria-busy="true" aria-label="Loading" className="h-32 bg-surface-muted motion-safe:animate-pulse" />
    </Panel>
  );
}

function playerText(value: number | Shots | undefined) {
  if (value === undefined) return "–";
  return typeof value === "number" ? value.toFixed(1) : `${value.made.toFixed(1)}/${value.attempted.toFixed(1)}`;
}

/** Each player's games and totals for the week, then the team's. */
function TotalsTable({ team, categories }: { team: TeamProjection; categories: StatCategory[] }) {
  const isPercentage = (id: string) => team.players.some((p) => typeof p.totals[id] === "object");
  const cell = "px-2 py-2 text-right whitespace-nowrap last:pr-5 sm:last:pr-6";
  const nameCell = "sticky left-0 z-10 bg-surface py-2 pr-2 pl-5 text-left sm:pl-6";
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border-strong text-xs text-fg-subtle">
              <th scope="col" className={`${nameCell} font-medium`}>Player</th>
              <th scope="col" title="Games in a starting slot" className={`${cell} font-medium`}>Games</th>
              <th scope="col" title="Games on the bench, not counted" className={`${cell} font-medium`}>Benched</th>
              {categories.map((c) => (
                <th key={c.id} scope="col" title={c.name} className={`${cell} font-medium`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {team.players.map(({ player, games, benched, totals }) => (
              <tr key={player.playerKey} className="border-b border-border-strong">
                <th scope="row" className={`${nameCell} font-normal`}>
                  <PlayerCell player={player} />
                </th>
                <td className={`${cell} font-medium`}>{games}</td>
                <td className={`${cell} text-fg-muted`}>{benched}</td>
                {categories.map((c) => (
                  <td key={c.id} className={cell}>{playerText(totals[c.id])}</td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className={nameCell}>Total</th>
              <td className={cell}>{team.players.reduce((sum, p) => sum + p.games, 0)}</td>
              <td className={cell}>{team.players.reduce((sum, p) => sum + p.benched, 0)}</td>
              {categories.map((c) => (
                <td key={c.id} className={cell}>
                  {team.totals[c.id] === undefined ? "–" : totalText(team.totals[c.id], isPercentage(c.id))}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {team.noAverages.length > 0 && (
        <p className="border-t border-border-strong px-5 py-3 text-sm text-fg-muted sm:px-6">
          Not counted, no averages from Yahoo: {team.noAverages.map((p) => p.name).join(", ")}
        </p>
      )}
    </>
  );
}
