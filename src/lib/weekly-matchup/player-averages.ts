/**
 * Turns Yahoo's per-game averages, and the live prediction's stats so far, into
 * the advanced prediction's input. Kept apart from the algorithm, so a change at Yahoo doesn't touch it.
 */
import { num } from "@/lib/yahoo/parse";
import type { StatCategory } from "@/lib/yahoo/team";
import type { Shots } from "./advanced-prediction";

/** Basketball's percentages -> the stat with their makes and attempts, e.g. "4.1/10.0" per game. */
const SHOTS: Record<string, string> = {
  "5": "9004003", // FG%: FGM/A
  "8": "9007006", // FT%: FTM/A
};

/** Percentages and ratios ("3PT%", "A/T") can't be added up across players. */
const isRate = (c: StatCategory) => /[%/]/.test(c.label);

/** The categories the advanced prediction can work out: those that add up, and those with makes and attempts. */
export const projectable = (categories: StatCategory[]) => categories.filter((c) => c.id in SHOTS || !isRate(c));

function shotsOf(value?: string): Shots | undefined {
  const [made, attempted] = (value ?? "").split("/").map(num);
  return made === undefined || attempted === undefined ? undefined : { made, attempted };
}

/** Yahoo's stats by category ID, as numbers or makes and attempts. */
function valuesOf(stats: Record<string, string> | undefined, categories: StatCategory[]) {
  const values: Record<string, number | Shots> = {};
  for (const { id } of projectable(categories)) {
    const value = id in SHOTS ? shotsOf(stats?.[SHOTS[id]]) : num(stats?.[id]);
    if (value !== undefined) values[id] = value;
  }
  return values;
}

/** One player's averages by category ID. Null if Yahoo has none, e.g. before their first game. */
export function averagesOf(stats: Record<string, string> | undefined, categories: StatCategory[]) {
  const averages = valuesOf(stats, categories);
  return Object.keys(averages).length ? averages : null;
}

/** A team's stats on several days, added up by category ID. Undefined without any days. */
export function addDays(days: Record<string, string>[], categories: StatCategory[]) {
  if (!days.length) return undefined;
  const totals: Record<string, number | Shots> = {};
  for (const stats of days) {
    const values = valuesOf(stats, categories);
    for (const { id, label } of projectable(categories)) {
      const value = values[id];
      if (value === undefined) {
        // A day without games has neither. Only a percentage means the makes and attempts are missing.
        if (id in SHOTS && num(stats[id])) throw new Error(`Yahoo didn't send the makes and attempts for ${label}`);
        continue;
      }
      const sum = totals[id];
      if (typeof value === "number") totals[id] = (typeof sum === "number" ? sum : 0) + value;
      else {
        const shots = typeof sum === "object" ? sum : { made: 0, attempted: 0 };
        totals[id] = { made: shots.made + value.made, attempted: shots.attempted + value.attempted };
      }
    }
  }
  return totals;
}
