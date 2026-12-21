/**
 * The basic prediction: each category goes to the team with the better weekly
 * average this season. Pure functions only.
 */
import { num } from "@/lib/yahoo/parse";
import type { Record3, SeasonStats, StatCategory } from "@/lib/yahoo/team";
import { averagesPerWeek, isClose } from "./matchup";

export type CategoryCall = {
  category: StatCategory;
  /** Each team's number, as text */
  mine: string;
  theirs: string;
  /** Who has the better average: 1 you, -1 them, 0 even */
  lead: 1 | 0 | -1;
  /** The averages are close enough for it to go either way */
  tossUp: boolean;
};

/** Every category both teams have a season value for. */
export function callCategories(mine: SeasonStats, theirs: SeasonStats, weeks: number): CategoryCall[] {
  const values = new Map(theirs.categories.map((c) => [c.category.id, c.value]));
  return mine.categories.flatMap(({ category, value }) => {
    const other = values.get(category.id) ?? "";
    const [x, y] = [num(value), num(other)];
    if (x === undefined || y === undefined) return [];
    const [a, b] = averagesPerWeek([value, other], weeks);
    // From the season values: rounded averages could tie when the totals don't.
    const lead = Math.sign(x - y) * (category.higherIsBetter ? 1 : -1);
    return [
      {
        category,
        mine: a.text,
        theirs: b.text,
        lead: lead > 0 ? 1 : lead < 0 ? -1 : 0,
        tossUp: isClose(a.value, b.value, a.isCount),
      },
    ];
  });
}

/** The score if the averages hold, and if every toss-up goes against you or your way. */
export function predict(calls: Pick<CategoryCall, "lead" | "tossUp">[]): { predicted: Record3; worst: Record3; best: Record3 } {
  const tossUps = calls.filter((c) => c.tossUp).length;
  const count = (lead: number, all = true) => calls.filter((c) => c.lead === lead && (all || !c.tossUp)).length;
  const [safeWins, safeLosses] = [count(1, false), count(-1, false)];
  return {
    predicted: { w: count(1), l: count(-1), t: count(0) },
    // An even category is always a toss-up, so these have no ties.
    worst: { w: safeWins, l: safeLosses + tossUps, t: 0 },
    best: { w: safeWins + tossUps, l: safeLosses, t: 0 },
  };
}
