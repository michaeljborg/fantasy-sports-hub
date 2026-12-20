/**
 * Data loaders for Weekly Matchup, cached in the visitor's browser like My
 * Teams' (see src/lib/my-teams/loaders.ts). Only your own teams can be opened.
 */
import { cacheLife } from "next/cache";
import { hasStats } from "@/lib/my-leagues/sections";
import { loadMine, STALE_SECONDS } from "@/lib/my-teams/loaders";
import { fallbackTo } from "@/lib/next-errors";
import { getMyTeams } from "@/lib/yahoo/api";
import { easternToday } from "@/lib/yahoo/snapshots";
import {
  currentWeekOf,
  getLeague,
  getRoster,
  getRosterDay,
  getRosterWeek,
  getScoreboard,
  getSeasonStats,
  getTeamDetails,
  getThisWeek,
  getWeekGames,
  type LeagueInfo,
} from "@/lib/yahoo/team";
import { matchupOf } from "./matchup";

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
    return {
      league,
      players,
      weekStats,
      /** Null: no opponent this week. Undefined: the scores couldn't be loaded. */
      matchup: scoreboard && matchupOf(scoreboard, teamKey),
      /** Null: no matchup this week. Undefined: the schedule couldn't be loaded. */
      games,
      today: easternToday(),
      details,
      season,
    };
  });
}

/** The Sit / Start tab. Uses the same saved reads as My Team. */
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
 * Your lineup on a past day of this week. Null for any other day, which also
 * keeps `day` (from the URL) out of the Yahoo request unless it's a real one.
 */
export async function loadPastLineup(teamKey: string, leagueKey: string, day: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadMine(teamKey, leagueKey, async () => {
    const league = await getLeague(leagueKey);
    const week = currentWeekOf(league);
    // Football has one lineup a week.
    if (!week || league.sport === "football") return null;
    const games = await loadWeekGames(league, teamKey, week);
    const today = easternToday();
    if (!games?.days.includes(day) || day >= today) return null;
    return { games, day, today, players: await getRosterDay(teamKey, day, league.sport) };
  });
}

export type PastLineupData = NonNullable<Extract<Awaited<ReturnType<typeof loadPastLineup>>, { status: "ok" }>["data"]>;
export type SitStartData = Extract<Awaited<ReturnType<typeof loadSitStart>>, { status: "ok" }>["data"];
export type MyTeamData = Extract<Awaited<ReturnType<typeof loadMyTeam>>, { status: "ok" }>["data"];
