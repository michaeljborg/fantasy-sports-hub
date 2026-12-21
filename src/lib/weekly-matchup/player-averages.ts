/**
 * Turns Yahoo's per-game averages into the advanced prediction's input. Kept
 * apart from the algorithm, so a change at Yahoo doesn't touch it.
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

/** One player's averages by category ID. Null if Yahoo has none, e.g. before their first game. */
export function averagesOf(stats: Record<string, string> | undefined, categories: StatCategory[]) {
  const averages: Record<string, number | Shots> = {};
  for (const { id } of projectable(categories)) {
    const value = id in SHOTS ? shotsOf(stats?.[SHOTS[id]]) : num(stats?.[id]);
    if (value !== undefined) averages[id] = value;
  }
  return Object.keys(averages).length ? averages : null;
}
