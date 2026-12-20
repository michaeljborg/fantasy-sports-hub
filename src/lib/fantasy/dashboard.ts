/**
 * SAMPLE DATA for the Weekly Matchup tabs that aren't connected to Yahoo yet
 * (Matchup, Sit / Start). My Team uses real data: see src/lib/weekly-matchup/.
 */
import { activeByDay, compareAll, gamesFrom, score } from "./analysis";
import * as mock from "./mock-basketball";
import { BASKETBALL_STARTING_SLOTS, basketballCategories } from "./sports";

/** The same made-up team for everyone. */
export function getDashboard() {
  const data = mock.sampleTeam;

  const week = mock.week;
  const today = week.today;
  const slots = BASKETBALL_STARTING_SLOTS;
  const results = compareAll(basketballCategories, data.matchup.totals.me, data.matchup.totals.opponent);
  const active = activeByDay(data.roster, week.days.length);

  return {
    week,
    roster: data.roster,
    matchup: data.matchup,
    results,
    score: score(results),
    gamesLeft: {
      me: gamesFrom(data.roster, today),
      opponent: data.matchup.opponentGamesLeft,
    },
    slots,
    active,
    decisionDays: active
      .map((n, day) => ({ day, n }))
      .filter(({ day, n }) => day >= today && n > slots),
  };
}
