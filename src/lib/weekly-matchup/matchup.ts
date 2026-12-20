/** One team's matchup for a week, from the league scoreboard. Pure functions only. */
import { categoryResult, type WeekScores, type WeekTeamScore } from "@/lib/my-leagues/power-rankings";
import type { StatCategory } from "@/lib/yahoo/team";

export type Matchup = { mine: WeekTeamScore; theirs: WeekTeamScore };

/** Null when the team has no opponent that week, e.g. a playoff bye. */
export function matchupOf({ teams, matchups }: WeekScores, teamKey: string): Matchup | null {
  const opponentKey = matchups.find((keys) => keys.includes(teamKey))?.find((key) => key !== teamKey);
  const mine = teams.find((t) => t.teamKey === teamKey);
  const theirs = teams.find((t) => t.teamKey === opponentKey);
  return mine && theirs ? { mine, theirs } : null;
}

export type Outcome = "winning" | "losing" | "tied";

/** Who leads each scoring category. No outcome until both teams have a value. */
export function categoryOutcomes(categories: StatCategory[], { mine, theirs }: Matchup) {
  return categories.map((category): { category: StatCategory; outcome?: Outcome } => {
    const r = categoryResult(category, mine, theirs);
    return { category, outcome: r && (r.w ? "winning" : r.l ? "losing" : "tied") };
  });
}
