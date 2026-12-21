/** One team's matchup for a week, from the league scoreboard. Pure functions only. */
import { categoryResult, type WeekScores, type WeekTeamScore } from "@/lib/my-leagues/power-rankings";
import { num } from "@/lib/yahoo/parse";
import type { LeagueInfo, StatCategory, ThisWeek } from "@/lib/yahoo/team";

export type Matchup = { mine: WeekTeamScore; theirs: WeekTeamScore };

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Weeks of stats in the season totals, e.g. 8.43 three days into week 9: they
 * run through yesterday. Undefined before a full week, or without the dates.
 */
export function weeksPlayed(league: LeagueInfo, { week, weekStart, weekEnd }: ThisWeek, today: string) {
  if (!weekStart || !weekEnd) return undefined;
  const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;
  const part = days(weekStart, today) / (days(weekStart, weekEnd) + 1);
  const weeks = week - (league.startWeek ?? 1) + Math.min(1, Math.max(0, part));
  return weeks >= 1 ? weeks : undefined;
}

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

/** Like Outcome, but a small lead either way is "close". */
export type Closeness = "winning" | "close" | "losing";

export type CategoryResult = {
  category: StatCategory;
  /** As Yahoo displays them, e.g. ".475" or "312"; "0" when Yahoo has no value yet */
  mine: string;
  theirs: string;
  outcome: Closeness;
  /** False until both teams have a value: there's no result to add to the score */
  counted: boolean;
  /** 1 ahead, -1 behind, 0 tied or not counted */
  lead: 1 | 0 | -1;
  /** The difference, written like the values */
  gap: string;
  /** 0 to 1: how much of the bar is yours (0.5 = even) */
  share: number;
};

const decimalsOf = (value: string) => value.split(".")[1]?.length ?? 0;

/**
 * The largest gap that still counts as close: a placeholder until there are
 * projections. Yahoo doesn't say which categories are percentages, so it goes by
 * how the values are written. Bigger totals swing by more, but not in proportion,
 * so counts use the square root: about 10 for 600 points, 2 for 25 blocks.
 */
export function closeMargin(size: number, decimals: number) {
  if (!decimals) return Math.max(1, 0.4 * Math.sqrt(size));
  // Percentages (.475), then averages (2.51 goals against).
  return size <= 1 ? 0.015 : size * 0.05;
}

/** Whether a category's two values are close enough to flip, by the same rule as the Live Matchup tab. */
export const isClose = (a: number, b: number, isCount: boolean) =>
  // Rounded, so float noise (.475 - .46) can't decide it.
  Number(Math.abs(a - b).toFixed(6)) <= closeMargin((Math.abs(a) + Math.abs(b)) / 2, isCount ? 0 : 1);

/**
 * Two teams' season values in one category as averages per week. Percentages and
 * averages, which Yahoo writes with decimals, already are.
 */
export function averagesPerWeek(values: [string, string], weeks: number) {
  const isCount = !values.some((v) => v.includes("."));
  return values.map((text) => {
    const value = num(text);
    if (value === undefined || !isCount) return { text, value: value ?? 0, isCount };
    return { text: (value / weeks).toFixed(1), value: value / weeks, isCount };
  });
}

/**
 * Each category side by side. Without a value for both teams it shows as even: a
 * missing value read as 0 would win categories where lower is better.
 */
export function compareCategories(categories: StatCategory[], { mine, theirs }: Matchup): CategoryResult[] {
  return categories.map((category) => {
    const r = categoryResult(category, mine, theirs);
    const [a, b] = [mine, theirs].map((t) => t.stats[category.id] ?? "");
    const [x, y] = [num(a), num(b)];
    if (!r || x === undefined || y === undefined) {
      const shown = (value?: number, text = "") => (value === undefined ? "0" : text);
      return {
        category,
        mine: shown(x, a),
        theirs: shown(y, b),
        outcome: "close",
        counted: false,
        lead: 0,
        gap: "0",
        share: 0.5,
      };
    }
    const lead = r.w ? 1 : r.l ? -1 : 0;
    const decimals = Math.max(decimalsOf(a), decimalsOf(b));
    const gapText = Math.abs(x - y).toFixed(decimals);
    const gap = Number(gapText);
    // Absolute values, because plus/minus can be negative.
    const total = Math.abs(x) + Math.abs(y);
    const isPercentage = decimals > 0 && total / 2 <= 1;
    // Percentages are always near each other, so their gap is magnified.
    const share = 0.5 + lead * (isPercentage ? gap * 8 : total ? gap / total / 2 : 0);
    return {
      category,
      mine: a,
      theirs: b,
      outcome: gap <= closeMargin(total / 2, decimals) ? "close" : lead > 0 ? "winning" : "losing",
      counted: true,
      lead,
      gap: [a, b].some((v) => v.startsWith(".")) ? gapText.replace(/^0\./, ".") : gapText,
      share: Math.min(0.94, Math.max(0.06, share)),
    };
  });
}
