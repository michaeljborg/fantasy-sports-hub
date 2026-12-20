/**
 * SAMPLE DATA for the Matchup tab, which isn't connected to Yahoo yet. The
 * other Weekly Matchup tabs use real data: see src/lib/weekly-matchup/.
 */
import { compareAll, gamesFrom, score } from "./analysis";
import * as mock from "./mock-basketball";
import { basketballCategories } from "./sports";

/** The same made-up team for everyone. */
export function getDashboard() {
  const data = mock.sampleTeam;

  const week = mock.week;
  const today = week.today;
  const results = compareAll(basketballCategories, data.matchup.totals.me, data.matchup.totals.opponent);

  return {
    week,
    matchup: data.matchup,
    results,
    score: score(results),
    gamesLeft: {
      me: gamesFrom(data.roster, today),
      opponent: data.matchup.opponentGamesLeft,
    },
  };
}
