/**
 * The advanced prediction: each player's per-game averages × the games they start
 * this week, added up per team and compared. Explained in docs/ADVANCED-PREDICTION.md;
 * update it when you change a rule here. The live prediction is the same, with
 * real results for the days that are over (`soFar`).
 *
 * Pure functions only: no Yahoo reads and no UI, so the algorithm can change on
 * its own. The caller turns Yahoo's data into `PlayerInput`.
 */
import { groupOf } from "@/lib/my-teams/roster";
import { gameDays, type WeekGames } from "@/lib/schedule";
import type { RosterPlayer, StatCategory } from "@/lib/yahoo/team";
import { canStart } from "./lineup";
import { isClose } from "./matchup";

/** Makes and attempts per game, for percentage categories. */
export type Shots = { made: number; attempted: number };

/** A team's lineup on one day of the week. */
export type DayLineup = {
  /** "YYYY-MM-DD" */
  day: string;
  /** The day is over, so today's injuries don't apply to it */
  past: boolean;
  players: RosterPlayer[];
};

export type PlayerGames = {
  player: RosterPlayer;
  /** Games on days they're in a starting slot */
  games: number;
  /** Games on days they're on the bench, which don't count */
  benched: number;
};

export type PlayerInput = PlayerGames & {
  /** Averages by category ID: a number, or makes and attempts for a percentage. Null without any stats. */
  perGame: Record<string, number | Shots> | null;
};

export type PlayerProjection = PlayerGames & { totals: Record<string, number | Shots> };

export type TeamProjection = {
  /** Live prediction: the team's real totals on the days that are over, included in `totals` */
  soFar?: Record<string, number | Shots>;
  /** By category ID. A percentage without attempts is left out. */
  totals: Record<string, number>;
  /** Everyone who starts or sits a game, with their totals for the week */
  players: PlayerProjection[];
  /** Players who start a game but have no averages, e.g. a rookie's debut: they count as nothing */
  noAverages: RosterPlayer[];
};

/**
 * How many games each player starts and sits, from the lineup set for each day.
 * Anyone on the roster for part of the week counts for those days only.
 */
export function countGames(lineups: DayLineup[], week: WeekGames): PlayerGames[] {
  const byKey = new Map<string, PlayerGames>();
  for (const { day, past, players } of lineups) {
    const index = week.days.indexOf(day);
    for (const player of players) {
      const entry = byKey.get(player.playerKey) ?? { player, games: 0, benched: 0 };
      // The latest day has their current team and injury.
      entry.player = player;
      byKey.set(player.playerKey, entry);
      if (!gameDays(week, player.proTeam).includes(index)) continue;
      // Ruled out: no game to start or sit.
      if (!past && !canStart(player)) continue;
      const slot = groupOf(player.slot);
      if (slot === "starters") entry.games++;
      else if (slot === "bench") entry.benched++;
    }
  }
  return [...byKey.values()].filter((p) => p.games || p.benched);
}

const times = (average: number | Shots, games: number) =>
  typeof average === "number"
    ? average * games
    : { made: average.made * games, attempted: average.attempted * games };

/** One team's totals for the week: the players' projections, plus what the team already has. */
export function projectTeam(
  roster: PlayerInput[],
  categories: StatCategory[],
  soFar?: TeamProjection["soFar"],
): TeamProjection {
  const players = roster.flatMap(({ player, games, benched, perGame }) =>
    perGame
      ? [
          {
            player,
            games,
            benched,
            totals: Object.fromEntries(
              categories.flatMap(({ id }) => (perGame[id] === undefined ? [] : [[id, times(perGame[id], games)]])),
            ),
          },
        ]
      : [],
  );

  const totals: TeamProjection["totals"] = {};
  for (const { id } of categories) {
    const values = [soFar?.[id], ...players.map((p) => p.totals[id])].filter((v) => v !== undefined);
    const shots = values.filter((v) => typeof v !== "number");
    if (shots.length) {
      // All makes over all attempts: averaging the players' percentages would
      // count a player with 2 shots as much as one with 20.
      const attempted = shots.reduce((sum, s) => sum + s.attempted, 0);
      if (attempted > 0) totals[id] = shots.reduce((sum, s) => sum + s.made, 0) / attempted;
    } else if (values.length) {
      totals[id] = values.reduce<number>((sum, v) => sum + (typeof v === "number" ? v : 0), 0);
    }
  }
  return { soFar, totals, players, noAverages: roster.filter((p) => !p.perGame && p.games > 0).map((p) => p.player) };
}

/** Whether the category is worked out from makes and attempts. */
export const isPercentage = ({ soFar, players }: TeamProjection, id: string) =>
  [soFar, ...players.map((p) => p.totals)].some((totals) => typeof totals?.[id] === "object");

export type ProjectedCategory = {
  category: StatCategory;
  mine: number;
  theirs: number;
  /** Who has the better total: 1 you, -1 them, 0 even */
  lead: 1 | 0 | -1;
  /** Close enough to go either way (docs/MATCHUP-RULES.md) */
  tossUp: boolean;
  isPercentage: boolean;
};

/** The two teams' totals, category by category. Categories without a total for both are left out. */
export function compareProjections(
  categories: StatCategory[],
  mine: TeamProjection,
  theirs: TeamProjection,
): ProjectedCategory[] {
  return categories.flatMap((category) => {
    const [x, y] = [mine.totals[category.id], theirs.totals[category.id]];
    if (x === undefined || y === undefined) return [];
    const percentage = [mine, theirs].some((t) => isPercentage(t, category.id));
    // Rounded, so float noise can't decide a tie.
    const sign = Math.sign(Number((x - y).toFixed(6))) * (category.higherIsBetter ? 1 : -1);
    const lead = sign > 0 ? 1 : sign < 0 ? -1 : 0;
    return [{ category, mine: x, theirs: y, lead, tossUp: isClose(x, y, !percentage), isPercentage: percentage }];
  });
}
