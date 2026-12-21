/**
 * Sit / start recommendations: benched players who should start instead of
 * someone in the lineup, judged by what it does to this week's matchup.
 * Explained in docs/RECOMMENDATIONS.md; update it when you change a rule here.
 *
 * Pure functions only: no Yahoo reads and no UI. It builds on the advanced
 * prediction, so both always agree on what a lineup is worth.
 */
import { groupOf } from "@/lib/my-teams/roster";
import { gameDays, type WeekGames } from "@/lib/schedule";
import type { RosterPlayer, StatCategory } from "@/lib/yahoo/team";
import {
  compareProjections,
  projectTeam,
  type DayLineup,
  type PlayerInput,
  type ProjectedCategory,
  type TeamProjection,
} from "./advanced-prediction";
import { canStart, maxStarters } from "./lineup";
import { closeMargin } from "./matchup";

/** The smallest gain worth a swap, in categories: 0.05 is 5 points of win chance in one category. */
const MIN_GAIN = 0.05;
/** How far a week's result typically lands from the projection, in toss-up margins. */
const SPREAD = 3;

export type Effect = {
  category: StatCategory;
  /** Change in your projected total for the week */
  change: number;
  isPercentage: boolean;
  /** Better for you, e.g. fewer turnovers */
  helps: boolean;
};

export type Recommendation = {
  /** "YYYY-MM-DD" */
  day: string;
  start: RosterPlayer;
  /** Null when there's an open slot */
  sit: RosterPlayer | null;
  /** The player to sit adds nothing that day: no game, or ruled out */
  idle: boolean;
  /** They can't take the slot directly, so another starter has to change slots too */
  shuffle: boolean;
  /** Categories won on average, gained by this swap */
  gain: number;
  effects: Effect[];
};

export type Recommendations = {
  /** In day order */
  swaps: Recommendation[];
  /** The matchup with every swap made */
  after: ProjectedCategory[];
};

/** 0 to 1: the chance of winning a category, from the gap and how much such a stat swings. */
export function winChance({ category, mine, theirs, isPercentage }: ProjectedCategory) {
  const gap = (mine - theirs) * (category.higherIsBetter ? 1 : -1);
  const margin = closeMargin((Math.abs(mine) + Math.abs(theirs)) / 2, isPercentage ? 1 : 0);
  // 1.7 makes this S-curve follow the normal distribution.
  return 1 / (1 + Math.exp((-1.7 * gap) / (SPREAD * margin)));
}

/** What going from one projection to another does, over the categories both have. */
function compare(before: ProjectedCategory[], after: ProjectedCategory[]) {
  let gain = 0;
  const effects: Effect[] = [];
  for (const b of before) {
    const a = after.find((c) => c.category.id === b.category.id);
    if (!a) continue;
    const change = a.mine - b.mine;
    gain += winChance(a) - winChance(b);
    if (change) {
      const helps = change > 0 === b.category.higherIsBetter;
      effects.push({ category: b.category, change, isPercentage: b.isPercentage, helps });
    }
  }
  return { gain, effects };
}

/** Slots nobody is in. */
function openSlots(slots: string[], starters: RosterPlayer[]) {
  const open = [...slots];
  for (const { slot } of starters) {
    const i = slot ? open.indexOf(slot) : -1;
    if (i >= 0) open.splice(i, 1);
  }
  return open;
}

/**
 * The best swaps from today on. Takes the one that helps most, applies it, and
 * looks again, since each swap changes what the next one is worth.
 */
export function recommend({
  lineups,
  week,
  roster,
  theirs,
  categories,
  slots,
}: {
  /** Your lineup for each day of the week */
  lineups: DayLineup[];
  week: WeekGames;
  /** Your players, with the games they start and their averages */
  roster: PlayerInput[];
  theirs: TeamProjection;
  categories: StatCategory[];
  /** The league's starting slots, e.g. PG, SG, Util */
  slots: string[];
}): Recommendations {
  const inputs = new Map(roster.map((p) => [p.player.playerKey, p]));
  const averagesOf = (p: RosterPlayer) => inputs.get(p.playerKey)?.perGame;
  /** Your matchup with some players starting more or fewer games than now */
  const project = (extra: Map<string, number>) =>
    compareProjections(
      categories,
      projectTeam(
        roster.map((p) => ({ ...p, games: p.games + (extra.get(p.player.playerKey) ?? 0) })),
        categories,
      ),
      theirs,
    );
  const plus = (extra: Map<string, number>, start: RosterPlayer, sit: RosterPlayer | null) => {
    const next = new Map(extra).set(start.playerKey, (extra.get(start.playerKey) ?? 0) + 1);
    return sit ? next.set(sit.playerKey, (next.get(sit.playerKey) ?? 0) - 1) : next;
  };

  const days = lineups
    .filter((l) => !l.past)
    .map(({ day, players }) => {
      const plays = (p: RosterPlayer) =>
        canStart(p) && gameDays(week, p.proTeam).includes(week.days.indexOf(day));
      const starters = players.filter((p) => groupOf(p.slot) === "starters");
      return {
        day,
        plays,
        starters,
        /** Who may still be sat. A starter with a game but no averages can't be judged, so they stay. */
        sittable: starters.filter((p) => !plays(p) || averagesOf(p)),
        bench: players.filter((p) => groupOf(p.slot) === "bench" && plays(p) && averagesOf(p)),
      };
    });

  const slotFor = (player: RosterPlayer, starters: RosterPlayer[]) =>
    openSlots(slots, starters).find((slot) => player.eligible.includes(slot));

  const swaps: Recommendation[] = [];
  let extra = new Map<string, number>();
  let current = project(extra);
  for (;;) {
    let best: { swap: Recommendation; on: (typeof days)[number]; next: typeof extra; after: typeof current } | undefined;
    for (const on of days) {
      const open = openSlots(slots, on.starters);
      for (const start of on.bench) {
        const isDirect = (sit: RosterPlayer | null) =>
          (sit ? [sit.slot] : open).some((slot) => slot !== undefined && start.eligible.includes(slot));
        // With equal gains the first option wins: the fewest moves, then an open slot.
        const options = [null, ...on.sittable].sort((a, b) => Number(isDirect(b)) - Number(isDirect(a)));
        for (const sit of options) {
          const lineup = [...on.starters.filter((p) => p !== sit), start];
          if (lineup.length > slots.length || maxStarters(lineup, slots) < lineup.length) continue;
          const idle = sit !== null && !on.plays(sit);
          const next = plus(extra, start, idle ? null : sit);
          const after = project(next);
          const { gain, effects } = compare(current, after);
          if (gain < MIN_GAIN || (best && gain <= best.swap.gain + 1e-9)) continue;
          best = { swap: { day: on.day, start, sit, idle, shuffle: !isDirect(sit), gain, effects }, on, next, after };
        }
      }
    }
    if (!best) break;
    const { swap, on } = best;
    swaps.push(swap);
    // Neither player is moved again that day.
    on.bench = on.bench.filter((p) => p !== swap.start);
    on.sittable = on.sittable.filter((p) => p !== swap.sit);
    on.starters = [
      ...on.starters.filter((p) => p !== swap.sit),
      { ...swap.start, slot: swap.shuffle ? undefined : (swap.sit?.slot ?? slotFor(swap.start, on.starters)) },
    ];
    extra = best.next;
    current = best.after;
  }
  return { swaps: swaps.sort((a, b) => a.day.localeCompare(b.day)), after: current };
}
