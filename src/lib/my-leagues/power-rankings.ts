/**
 * Power rankings: an "all-play" record. Each week, every team's score is
 * compared with every other team's, as if it had played the whole league. In a
 * 10-team league a team gets 9 results a week (say 7–2); the season total of
 * those results seeds the power rankings.
 *
 * Points leagues compare weekly points. Category leagues compare categories:
 * against each team, whoever wins more of the scoring categories that week
 * takes the result, and an even split is a tie.
 *
 * Pure functions only: the Yahoo reads and saving live in @/lib/yahoo/team.
 */
import type { SportId } from "@/lib/fantasy/types";
import type { Record3, StatCategory } from "@/lib/yahoo/team";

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

/** Two decimals, so float noise (101.1 vs 101.10000000001) can't decide a result. */
const cents = (n: number) => Math.round(n * 100);

/** 1 if `a` beat `b`, -1 if it lost, 0 for a tie, undefined if they can't be compared. */
type Compare = (a: WeekTeamScore, b: WeekTeamScore) => 1 | -1 | 0 | undefined;

const byPoints: Compare = (a, b) => {
  if (a.points === undefined || b.points === undefined) return undefined;
  return Math.sign(cents(a.points) - cents(b.points)) as 1 | -1 | 0;
};

/** A stat value, or NaN when Yahoo has none ("", "-"). Number("") would be 0, which could win a category. */
const statValue = (value: string | undefined) => (value === undefined || value.trim() === "" ? NaN : Number(value));

function byCategories(categories: StatCategory[]): Compare {
  return (a, b) => {
    let won = 0;
    let lost = 0;
    let compared = 0;
    for (const c of categories) {
      const x = statValue(a.stats[c.id]);
      const y = statValue(b.stats[c.id]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      compared++;
      // Both parsed from Yahoo's display strings, so equal values compare exactly.
      const diff = Math.sign(x - y) * (c.higherIsBetter ? 1 : -1);
      if (diff > 0) won++;
      else if (diff < 0) lost++;
    }
    if (!compared) return undefined;
    return Math.sign(won - lost) as 1 | -1 | 0;
  };
}

/** Each team's all-play record for one week. Teams with nothing to compare are left out. */
export function allPlayWeek(teams: WeekTeamScore[], compare: Compare): Map<string, Record3> {
  const records = new Map<string, Record3>();
  for (let i = 0; i < teams.length; i++) {
    for (let j = i + 1; j < teams.length; j++) {
      const result = compare(teams[i], teams[j]);
      if (result === undefined) continue;
      const a = records.get(teams[i].teamKey) ?? { ...EMPTY };
      const b = records.get(teams[j].teamKey) ?? { ...EMPTY };
      if (result > 0) {
        a.w++;
        b.l++;
      } else if (result < 0) {
        a.l++;
        b.w++;
      } else {
        a.t++;
        b.t++;
      }
      records.set(teams[i].teamKey, a);
      records.set(teams[j].teamKey, b);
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

const add = (a: Record3, b: Record3): Record3 => ({ w: a.w + b.w, l: a.l + b.l, t: a.t + b.t });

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
