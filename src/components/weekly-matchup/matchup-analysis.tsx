import { Empty } from "@/components/my-teams/states";
import { ThisWeekCard } from "@/components/my-teams/this-week-card";
import type { MatchupPreviewData } from "@/lib/weekly-matchup/loaders";
import { callCategories } from "@/lib/weekly-matchup/prediction";
import { isCategoryLeague } from "@/lib/yahoo/team";
import { Prediction } from "./prediction";

/** The Matchup Analysis tab: how the week should go, from weekly averages and from each lineup's games. */
export function MatchupAnalysis({
  data: { league, thisWeek, season, weeks },
  advanced,
}: {
  data: MatchupPreviewData;
  /** The advanced prediction, which loads on its own */
  advanced: React.ReactNode;
}) {
  // The tab is hidden in these leagues, but the team switcher and old links can still open it.
  if (!isCategoryLeague(league)) {
    return <Empty title="Category leagues only">This league is scored by points, so there are no categories to predict.</Empty>;
  }
  if (!weeks) return <Empty title="Too early to predict">Predictions start after the first full week.</Empty>;
  const calls = season.mine && season.theirs ? callCategories(season.mine, season.theirs, weeks) : [];
  if (!calls.length) return <Empty title="No season stats">Yahoo has no season stats to compare yet.</Empty>;

  return (
    <div className="space-y-6">
      <ThisWeekCard
        week={thisWeek}
        opponent={league.standings.find((r) => r.teamKey === thisWeek.opponent.teamKey)}
      />
      <Prediction title="Basic prediction" unit="Per week" calls={calls} />
      {advanced}
    </div>
  );
}
