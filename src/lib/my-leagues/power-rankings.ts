/**
 * Power rankings: an "all-play" record. Each week, every team's score is
 * compared with every other team's, as if it had played the whole league. In a
 * 10-team league a team gets 9 results a week (say 7–2); the season total of
 * those results seeds the power rankings.
 *
 * Points leagues compare weekly points: one result per opponent. Category
 * leagues compare every scoring category against every opponent, and each
 * category is its own result: with 9 categories in a 10-team league, a team
 * gets 9 × 9 = 81 results a week.
 *
 * Pure functions only: the Yahoo reads and saving live in @/lib/yahoo/team.
 */
import type { SportId } from "@/lib/fantasy/types";
import type { Record3, StatCategory } from "@/lib/yahoo/team";

/**
 * Bump when the algorithm changes: it's part of the saved snapshot's kind, so
 * rankings saved by an older algorithm are never read again.
 * 2: category leagues count every category as its own result.
 */
export const POWER_RANKINGS_VERSION = 2;

/** One team's score in one week, as Yahoo's scoreboard reports it. */
export type WeekTeamScore = { teamKey: string; points?: number; stats: Record<string, string> };

export type WeekScores = { week: number; teams: WeekTeamScore[] };

/** What's saved for the league: each team's all-play record per counted week. */
export type PowerRankings = {
  sport?: SportId;
  /** Finished regular-season weeks that were counted, ascending */
  weeks: number[];
  /** False when a week that should be over wasn't final at Yahoo yet; it's re-checked hourly */
  complete: boolean;
  /** `weekly[i]` is the record in `weeks[i]`; missing when the team had no score that week */
  teams: { teamKey: string; weekly: (Record3 | null)[] }[];
};

const EMPTY: Record3 = { w: 0, l: 0, t: 0 };
const add = (a: Record3, b: Record3): Record3 => ({ w: a.w + b.w, l: a.l + b.l, t: a.t + b.t });

/** Two decimals, so float noise (101.1 vs 101.10000000001) can't decide a result. */
const cents = (n: number) => Math.round(n * 100);

/** `a`'s record against `b` in one week, or undefined if they can't be compared. */
type Compare = (a: WeekTeamScore, b: WeekTeamScore) => Record3 | undefined;

/** One result for `a`: 1 a win, -1 a loss, 0 a tie. */
const result = (sign: number): Record3 => ({ w: sign > 0 ? 1 : 0, l: sign < 0 ? 1 : 0, t: sign === 0 ? 1 : 0 });

const byPoints: Compare = (a, b) => {
  if (a.points === undefined || b.points === undefined) return undefined;
  return result(Math.sign(cents(a.points) - cents(b.points)));
};

/** A stat value, or NaN when Yahoo has none ("", "-"). Number("") would be 0, which could win a category. */
const statValue = (value: string | undefined) => (value === undefined || value.trim() === "" ? NaN : Number(value));

/** One result per category both teams have a value for. */
function byCategories(categories: StatCategory[]): Compare {
  return (a, b) => {
    let record: Record3 | undefined;
    for (const c of categories) {
      const x = statValue(a.stats[c.id]);
      const y = statValue(b.stats[c.id]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      // Both parsed from Yahoo's display strings, so equal values compare exactly.
      record = add(record ?? EMPTY, result(Math.sign(x - y) * (c.higherIsBetter ? 1 : -1)));
    }
    return record;
  };
}

/** The same results from the other team's side. */
const flip = ({ w, l, t }: Record3): Record3 => ({ w: l, l: w, t });

/** Each team's all-play record for one week. Teams with nothing to compare are left out. */
export function allPlayWeek(teams: WeekTeamScore[], compare: Compare): Map<string, Record3> {
  const records = new Map<string, Record3>();
  const credit = (teamKey: string, r: Record3) => records.set(teamKey, add(records.get(teamKey) ?? EMPTY, r));
  for (let i = 0; i < teams.length; i++) {
    for (let j = i + 1; j < teams.length; j++) {
      const r = compare(teams[i], teams[j]);
      if (!r) continue;
      credit(teams[i].teamKey, r);
      credit(teams[j].teamKey, flip(r));
    }
  }
  return records;
}

/** All-play records for every counted week. `categories` is null in a points league. */
export function buildPowerRankings(
  weeks: WeekScores[],
  categories: StatCategory[] | null,
  teamKeys: string[],
  meta: { sport?: SportId; complete: boolean },
): PowerRankings {
  const compare = categories ? byCategories(categories) : byPoints;
  const sorted = [...weeks].sort((a, b) => a.week - b.week);
  const perWeek = sorted.map((w) => allPlayWeek(w.teams, compare));
  return {
    sport: meta.sport,
    weeks: sorted.map((w) => w.week),
    complete: meta.complete,
    teams: teamKeys.map((teamKey) => ({ teamKey, weekly: perWeek.map((records) => records.get(teamKey) ?? null) })),
  };
}

// ---------------------------------------------------------------------------
// For display
// ---------------------------------------------------------------------------

export type PowerRow = {
  teamKey: string;
  /** Power seed, 1 = best all-play record */
  seed: number;
  total: Record3;
  pct: number;
  /** The most recent counted week's all-play record */
  lastWeek: Record3 | null;
};

/** Win percentage with ties as half a win. */
export function allPlayPct({ w, l, t }: Record3) {
  const games = w + l + t;
  return games ? (w + t / 2) / games : 0;
}

/**
 * Seeds 1 to N by all-play win percentage, then all-play wins. Remaining ties go
 * to the better spot in the real standings (`tiebreak`: lower is better).
 */
export function seedPowerRankings(rankings: PowerRankings, tiebreak: (teamKey: string) => number): PowerRow[] {
  return rankings.teams
    .map((team) => {
      const total = team.weekly.reduce<Record3>((sum, r) => (r ? add(sum, r) : sum), EMPTY);
      return { teamKey: team.teamKey, total, pct: allPlayPct(total), lastWeek: team.weekly.at(-1) ?? null };
    })
    .sort((a, b) => b.pct - a.pct || b.total.w - a.total.w || tiebreak(a.teamKey) - tiebreak(b.teamKey))
    .map((row, i) => ({ ...row, seed: i + 1 }));
}
