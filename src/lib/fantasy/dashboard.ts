/**
 * SAMPLE DATA for the Weekly Matchup tabs that aren't connected to Yahoo yet
 * (Matchup, Sit / Start, Waiver Wire, Trade Targets). My Team uses real data:
 * see src/lib/weekly-matchup/.
 */
import { activeByDay, compareAll, gamesFrom, score } from "./analysis";
import * as mock from "./mock-basketball";
import { BASKETBALL_STARTING_SLOTS, basketballCategories } from "./sports";

/** The same made-up team for everyone. `slug` is the team in the URL, for links between the tabs. */
function getDashboard(slug: string) {
  const data = mock.sampleTeam;

  const categories = basketballCategories;
  const week = mock.week;
  const today = week.today;
  const slots = BASKETBALL_STARTING_SLOTS;
  const results = compareAll(categories, data.matchup.totals.me, data.matchup.totals.opponent);
  const active = activeByDay(data.roster, week.days.length);

  /** Close categories are the ones a streamer can swing. */
  const flipKeys = results.filter((r) => r.outcome === "close").map((r) => r.category.key);

  // Placeholder fit score: helps a flippable cat (x2), plus games left this week.
  const freeAgents = data.freeAgents
    .map((fa) => {
      const gamesLeft = fa.games.filter((d) => d >= today).length;
      const flipHelps = fa.helps.filter((k) => flipKeys.includes(k));
      return { ...fa, gamesLeft, flipHelps, fit: flipHelps.length * 2 + gamesLeft };
    })
    .sort((a, b) => b.fit - a.fit);

  return {
    team: { id: slug },
    categories,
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
    flipKeys,
    seasonRanks: data.seasonRanks,
    leagueSize: data.leagueSize,
    freeAgents,
    tradeTargets: data.tradeTargets,
  };
}

/** For the sample pages under /weekly-matchup/[team]. */
export async function loadDashboard(params: Promise<{ team: string }>) {
  const { team } = await params;
  return getDashboard(team);
}
