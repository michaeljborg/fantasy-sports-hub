/**
 * Data loaders for Weekly Matchup, cached in the visitor's browser like My
 * Teams' (see src/lib/my-teams/loaders.ts). Only your own teams can be opened.
 */
import { cacheLife } from "next/cache";
import { hasStats } from "@/lib/my-leagues/sections";
import { loadMine, STALE_SECONDS } from "@/lib/my-teams/loaders";
import { fallbackTo } from "@/lib/next-errors";
import { gamesOf, type WeekGames } from "@/lib/schedule";
import { getMyTeams } from "@/lib/yahoo/api";
import { easternToday, openDay } from "@/lib/yahoo/snapshots";
import {
  currentWeekOf,
  getLeague,
  getMatchupDayStats,
  getMatchupLineups,
  getRoster,
  getRosterAverages,
  getRosterDay,
  getRosterWeek,
  getScoreboard,
  getSeasonStats,
  getTeamDetails,
  getThisWeek,
  getWeekGames,
  isCategoryLeague,
  mapLimit,
  type LeagueInfo,
  type RosterPlayer,
  type StatCategory,
} from "@/lib/yahoo/team";
import { compareProjections, countGames, projectTeam, type DayLineup } from "./advanced-prediction";
import { benchedOn, gamesLeft, startingSlots } from "./lineup";
import { matchupOf, weeksPlayed } from "./matchup";
import { addDays, averagesOf, projectable } from "./player-averages";
import { recommend } from "./recommendations";

/** The team in the URL, all your teams (for the switcher) and the week's dates. */
export async function loadMatchupHeader(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    // The week is optional here: the header still shows without it.
    const [teams, league] = await Promise.all([getMyTeams(), getLeague(leagueKey).catch(fallbackTo(null))]);
    const week = league ? currentWeekOf(league) : undefined;
    return {
      team: teams.find((t) => t.teamKey === teamKey)!,
      teams,
      week,
      /** Undefined if the league couldn't be loaded */
      hasCategories: league ? isCategoryLeague(league) : undefined,
      dates: week ? await getThisWeek(teamKey, week, league?.sport).catch(fallbackTo(null)) : null,
    };
  });
}

/** Who plays when this week. Null when the team has no matchup this week. */
async function loadWeekGames(league: LeagueInfo, teamKey: string, week: number) {
  const dates = await getThisWeek(teamKey, week, league.sport);
  if (!league.sport || !dates?.weekStart || !dates.weekEnd) return null;
  return getWeekGames(league.leagueKey, week, league.sport, dates.weekStart, dates.weekEnd);
}

/** The My Team tab: this week's score, the roster, and the team's season ranks. */
export async function loadMyTeam(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    // Only the roster is required: the page still renders if Yahoo rejects the rest.
    const [players, weekStats, scoreboard, games, details, season] = await Promise.all([
      getRoster(teamKey),
      week ? getRosterWeek(teamKey, week).catch(fallbackTo(null)) : null,
      week ? getScoreboard(leagueKey, week, league.sport).catch(fallbackTo(undefined)) : null,
      week ? loadWeekGames(league, teamKey, week).catch(fallbackTo(undefined)) : null,
      getTeamDetails(teamKey).catch(fallbackTo(null)),
      hasStats(league.sport) ? getSeasonStats(league, teamKey).catch(fallbackTo(null)) : null,
    ]);
    const matchup = scoreboard && matchupOf(scoreboard, teamKey);
    return {
      league,
      players,
      weekStats,
      /** Null: no opponent this week. Undefined: the scores couldn't be loaded. */
      matchup,
      /** Null: no matchup this week. Undefined: the schedule couldn't be loaded. */
      games,
      today: easternToday(),
      details,
      season,
      /** The opponent's, from the same saved league totals as yours */
      theirSeason:
        season && matchup ? await getSeasonStats(league, matchup.theirs.teamKey).catch(fallbackTo(null)) : null,
    };
  });
}

/**
 * The Matchup Preview and Matchup Analysis tabs: this week's opponent and both teams' season ranks,
 * which come from one saved read of the whole league's totals. Null without an
 * opponent this week.
 */
export async function loadMatchupPreview(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    const thisWeek = week ? await getThisWeek(teamKey, week, league.sport) : null;
    if (!thisWeek) return null;
    const seasonOf = (key: string) =>
      hasStats(league.sport) ? getSeasonStats(league, key).catch(fallbackTo(null)) : null;
    const [mine, theirs] = await Promise.all([seasonOf(teamKey), seasonOf(thisWeek.opponent.teamKey)]);
    return {
      league,
      thisWeek,
      /** Null for football, or if they couldn't be loaded */
      season: { mine, theirs },
      /** For averages per week. Missing in the first week */
      weeks: weeksPlayed(league, thisWeek, easternToday()),
    };
  });
}

/** The advanced and live predictions need stats that add up across players. */
export const canProject = (league: LeagueInfo) => league.sport === "basketball" && isCategoryLeague(league);

/** What both predictions start from. Null outside basketball category leagues, or without an opponent this week. */
async function loadProjectedWeek(teamKey: string, leagueKey: string) {
  const league = await getLeague(leagueKey);
  const week = currentWeekOf(league);
  if (!week || !canProject(league)) return null;
  const thisWeek = await getThisWeek(teamKey, week, league.sport);
  if (!thisWeek) return null;
  const games = await loadWeekGames(league, teamKey, week);
  if (!games) throw new Error("The week's game schedule is missing");
  return { league, games, opponentKey: thisWeek.opponent.teamKey, categories: projectable(league.categories) };
}

/** Each player's games in these lineups, with their averages. */
const rosterOf = (
  lineups: DayLineup[],
  games: WeekGames,
  averages: Awaited<ReturnType<typeof getRosterAverages>>,
  categories: StatCategory[],
) =>
  countGames(lineups, games).map((p) => ({
    ...p,
    perGame: averagesOf(averages[p.player.playerKey], categories),
  }));

/**
 * The advanced prediction on Matchup Analysis (docs/ADVANCED-PREDICTION.md), and
 * the sit / start recommendations worked out from it (docs/RECOMMENDATIONS.md).
 * Null outside basketball category leagues, or without an opponent this week.
 * One Yahoo call per day of the week for both lineups, and one per team for the
 * averages: 9 on a first visit, then only today and the days to come each hour.
 */
export async function loadAdvancedPrediction(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const projected = await loadProjectedWeek(teamKey, leagueKey);
    if (!projected) return null;
    const { league, games, opponentKey, categories } = projected;
    const today = easternToday();
    // Every day is needed: a missing one would look like a day without games.
    const [lineups, myAverages, theirAverages] = await Promise.all([
      mapLimit(games.days, 3, async (day) => {
        const past = day < today;
        return { day, past, teams: await getMatchupLineups(teamKey, opponentKey, day, past) };
      }),
      getRosterAverages(teamKey),
      getRosterAverages(opponentKey),
    ]);
    const lineupsOf = (key: string) => lineups.map(({ day, past, teams }) => ({ day, past, players: teams[key] }));
    const roster = rosterOf(lineupsOf(teamKey), games, myAverages, categories);
    const mine = projectTeam(roster, categories);
    const theirs = projectTeam(rosterOf(lineupsOf(opponentKey), games, theirAverages, categories), categories);
    const slots = startingSlots(league.rosterSlots);
    return {
      categories,
      mine,
      theirs,
      calls: compareProjections(categories, mine, theirs),
      /** Null without the league's slots: there's no telling who fits */
      recommendations: slots.length
        ? recommend({ lineups: lineupsOf(teamKey), week: games, roster, theirs, categories, slots })
        : null,
    };
  });
}

/**
 * The live prediction on Live Matchup (docs/ADVANCED-PREDICTION.md): the advanced
 * prediction, with both teams' real stats for the days that are over. Null when
 * that one is. One Yahoo call per day, for the stats or the lineups, and one per
 * team for the averages; lineups and averages are shared with the advanced one.
 */
export async function loadLivePrediction(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const projected = await loadProjectedWeek(teamKey, leagueKey);
    if (!projected) return null;
    const { games, opponentKey, categories } = projected;
    const open = openDay();
    const hasGames = (day: string) =>
      Object.values(games.games).some((list) => list.some((g) => games.days[g.day] === day));
    const over = games.days.filter((day) => day < open);
    const left = games.days.filter((day) => day >= open);
    // Every day is needed: a missing one would look like a day without games.
    const [played, lineups, myAverages, theirAverages] = await Promise.all([
      mapLimit(over.filter(hasGames), 3, (day) => getMatchupDayStats(teamKey, opponentKey, day)),
      mapLimit(left, 3, async (day) => ({ day, teams: await getMatchupLineups(teamKey, opponentKey, day, false) })),
      getRosterAverages(teamKey),
      getRosterAverages(opponentKey),
    ]);
    const project = (key: string, averages: typeof myAverages) =>
      projectTeam(
        rosterOf(
          lineups.map(({ day, teams }) => ({ day, past: false, players: teams[key] })),
          games,
          averages,
          categories,
        ),
        categories,
        addDays(played.map((teams) => teams[key]), categories),
      );
    const mine = project(teamKey, myAverages);
    const theirs = project(opponentKey, theirAverages);
    return {
      categories,
      mine,
      theirs,
      calls: compareProjections(categories, mine, theirs),
      /** Days with real results, and days still projected */
      days: { over: over.length, left: left.length },
    };
  });
}

/**
 * The Live Matchup tab. Null without an opponent this week. Uses the same saved reads
 * as My Team, plus the opponent's roster to count the games they have left.
 */
export async function loadMatchup(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    if (!week) return null;
    // Only the score is required: the page still renders without the games left.
    const [score, players, games] = await Promise.all([
      getScoreboard(leagueKey, week, league.sport).then(async (scoreboard) => {
        const matchup = matchupOf(scoreboard, teamKey);
        const opponents = matchup && (await getRoster(matchup.theirs.teamKey).catch(fallbackTo(null)));
        return { matchup, final: scoreboard.final, opponents };
      }),
      getRoster(teamKey).catch(fallbackTo(null)),
      loadWeekGames(league, teamKey, week).catch(fallbackTo(null)),
    ]);
    const { matchup, final, opponents } = score;
    if (!matchup) return null;

    const today = easternToday();
    const dayIndex = games ? games.days.indexOf(today) : -1;
    // Without the league's slots there's no telling who fits.
    const canCount = league.sport === "football" || league.rosterSlots.length > 0;
    return {
      league,
      matchup,
      /** Yahoo has the week's results as final */
      final,
      /** Missing when today isn't in the matchup's week, or the schedule couldn't be loaded */
      day: games && dayIndex >= 0 ? { number: dayIndex + 1, of: games.days.length } : undefined,
      /** Null if a roster or the schedule couldn't be loaded */
      gamesLeft:
        games && players && opponents && canCount
          ? {
              mine: gamesLeft(players, league.rosterSlots, games, today),
              theirs: gamesLeft(opponents, league.rosterSlots, games, today),
            }
          : null,
    };
  });
}

/** The Schedule tab. Uses the same saved reads as My Team. */
export async function loadSitStart(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    const [players, games] = await Promise.all([
      getRoster(teamKey),
      week ? loadWeekGames(league, teamKey, week).catch(fallbackTo(undefined)) : null,
    ]);
    return {
      league,
      players,
      /** Null: no matchup this week. Undefined: the schedule couldn't be loaded. */
      games,
      today: easternToday(),
    };
  });
}

/**
 * Your lineup on one day of this week other than today: as it was on a past day,
 * as set so far for a day to come. Days to come share the advanced prediction's
 * saved lineups.
 */
async function lineupOn(league: LeagueInfo, teamKey: string, week: number, day: string, today: string) {
  if (day < today) return getRosterDay(teamKey, day, league.sport);
  const thisWeek = await getThisWeek(teamKey, week, league.sport);
  if (!thisWeek) throw new Error("This week's matchup is missing");
  return (await getMatchupLineups(teamKey, thisWeek.opponent.teamKey, day, false))[teamKey];
}

/**
 * The Schedule tab on another day of this week. Null for today, which is the
 * tab itself, and any day outside the week, which also keeps `day` (from the
 * URL) out of the Yahoo request unless it's a real one.
 */
export async function loadOtherDay(teamKey: string, leagueKey: string, day: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    // Football has one lineup a week.
    if (!week || league.sport === "football") return null;
    const games = await loadWeekGames(league, teamKey, week);
    const today = easternToday();
    if (!games?.days.includes(day) || day === today) return null;
    return { games, day, today, players: await lineupOn(league, teamKey, week, day, today) };
  });
}

/**
 * Who's on your bench with a game, each day of this week, from that day's own
 * lineup: slots are set per day, so today's says nothing about the others. Null
 * without a daily lineup. Up to 6 Yahoo calls, one per day other than today;
 * days to come share the advanced prediction's saved lineups.
 */
export async function loadBenched(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    if (!week || league.sport === "football") return null;
    const [games, current] = await Promise.all([loadWeekGames(league, teamKey, week), getRoster(teamKey)]);
    if (!games) return null;
    const today = easternToday();
    return mapLimit(games.days, 3, async (day) => {
      const players =
        day === today ? current : await lineupOn(league, teamKey, week, day, today).catch(fallbackTo(null));
      const gameOf = (p: RosterPlayer) => gamesOf(games, p.proTeam).find((g) => games.days[g.day] === day);
      return {
        day,
        /** Null if that day's lineup couldn't be loaded. */
        players: players && benchedOn(players, games, day).map((player) => ({ player, game: gameOf(player) })),
      };
    });
  });
}

export type BenchedDay = NonNullable<Extract<Awaited<ReturnType<typeof loadBenched>>, { status: "ok" }>["data"]>[number];
export type OtherDayData = NonNullable<Extract<Awaited<ReturnType<typeof loadOtherDay>>, { status: "ok" }>["data"]>;
export type MatchupPreviewData = NonNullable<
  Extract<Awaited<ReturnType<typeof loadMatchupPreview>>, { status: "ok" }>["data"]
>;
export type MatchupData = NonNullable<Extract<Awaited<ReturnType<typeof loadMatchup>>, { status: "ok" }>["data"]>;
export type SitStartData = Extract<Awaited<ReturnType<typeof loadSitStart>>, { status: "ok" }>["data"];
export type MyTeamData = Extract<Awaited<ReturnType<typeof loadMyTeam>>, { status: "ok" }>["data"];
