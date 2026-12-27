import { Empty, LoadError } from "@/components/my-teams/states";
import { loadLivePrediction } from "@/lib/weekly-matchup/loaders";
import { callTexts, ProjectedTotals } from "./advanced-prediction";
import { Prediction } from "./prediction";

type Props = { teamKey: string; leagueKey: string };

const daysText = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The live prediction on Live Matchup: real results for the days that are over, the advanced prediction for the rest. */
export async function LivePrediction({ teamKey, leagueKey }: Props) {
  const result = await loadLivePrediction(teamKey, leagueKey);
  if (result.status === "error") return <LoadError problem={result.problem} what="the live prediction" />;
  if (result.status !== "ok" || !result.data) return null;

  const { calls, days } = result.data;
  if (!calls.length) {
    return <Empty title="Live prediction">Nothing to predict from yet. Both teams need results, or players with stats who start a game this week.</Empty>;
  }
  return (
    <Prediction
      title="Live prediction"
      description={`${daysText(days.over)} played, ${daysText(days.left)} projected`}
      unit="Full week"
      calls={callTexts(calls)}
    />
  );
}

/** What the live prediction adds up, at the end of the tab. Shares its load, and leaves errors to it. */
export async function LiveTotals({ teamKey, leagueKey }: Props) {
  const result = await loadLivePrediction(teamKey, leagueKey);
  if (result.status !== "ok" || !result.data?.calls.length) return null;
  const { mine, theirs, categories } = result.data;
  return <ProjectedTotals mine={mine} theirs={theirs} categories={categories} />;
}
