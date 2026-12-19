/**
 * Data loaders for My Leagues, cached in the visitor's browser like My Teams'
 * (see src/lib/my-teams/loaders.ts). Public data only: never import getPending
 * here. The reads themselves check that you're in the league.
 */
import { cacheLife } from "next/cache";
import { fallbackTo } from "@/lib/next-errors";
import { load, STALE_SECONDS } from "@/lib/my-teams/loaders";
import { getMyTeams, type YahooTeam } from "@/lib/yahoo/api";
import { NoAccessError } from "@/lib/yahoo/client";
import {
  currentWeekOf,
  getDraft,
  getLeague,
  getLeagueTotals,
  getMoves,
  getPowerRankings,
  getRoster,
  getSeasonStats,
  getTeamDetails,
  getThisWeek,
  isHeadToHead,
  scoresPoints,
  type LeagueInfo,
} from "@/lib/yahoo/team";
import { hasStats } from "./sections";

/** Your leagues, once each, in team-list order. */
const leaguesOf = (teams: YahooTeam[]) => [...new Map(teams.map((t) => [t.leagueKey, t])).values()];

/** The league in the URL, and all your leagues for the switcher. */
export async function loadLeague(leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return load(leagueKey, undefined, async () => {
    const [league, teams] = await Promise.all([getLeague(leagueKey), getMyTeams()]);
    return { league, leagues: leaguesOf(teams), myTeamKeys: teams.map((t) => t.teamKey) };
  });
}

/** The league and its power rankings (saved once for every member). */
export async function loadPowerRankings(leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return load(leagueKey, undefined, async () => {
    const [league, teams] = await Promise.all([getLeague(leagueKey), getMyTeams()]);
    const rankings = await getPowerRankings(league);
    return { league, rankings, myTeamKeys: teams.map((t) => t.teamKey) };
  });
}

/**
 * Every team's season totals, and its win-loss per category in head-to-head
 * category leagues. `null` when the league has no Stats tab (football).
 */
export async function loadLeagueStats(leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return load(leagueKey, undefined, async () => {
    const [league, teams] = await Promise.all([getLeague(leagueKey), getMyTeams()]);
    if (!hasStats(league.sport)) return null;
    const hasWinLoss = isHeadToHead(league) && !scoresPoints(league);
    const [totals, weekly] = await Promise.all([
      getLeagueTotals(leagueKey),
      // Saved with the power rankings. Totals still show if this fails.
      hasWinLoss ? getPowerRankings(league).catch(fallbackTo(null)) : null,
    ]);
    return {
      league,
      totals,
      hasWinLoss,
      winLoss: weekly && { weeks: weekly.weeks, records: weekly.categoryRecords ?? {} },
      myTeamKeys: teams.map((t) => t.teamKey),
    };
  });
}

/**
 * Reads for one team's profile. `null` when it's your own team, which opens in
 * My Teams instead. A team number the league doesn't have is not found.
 */
const loadProfile = <T>(
  teamKey: string,
  leagueKey: string,
  read: (league: LeagueInfo, teams: YahooTeam[]) => Promise<T>,
) =>
  load(leagueKey, teamKey, async () => {
    const teams = await getMyTeams();
    if (teams.some((t) => t.teamKey === teamKey)) return null;
    const league = await getLeague(leagueKey);
    if (!league.standings.some((r) => r.teamKey === teamKey)) throw new NoAccessError();
    return read(league, teams);
  });

export async function loadProfileHeader(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadProfile(teamKey, leagueKey, async (league) => ({
    league,
    team: league.standings.find((r) => r.teamKey === teamKey)!,
  }));
}

export async function loadProfileOverview(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadProfile(teamKey, leagueKey, async (league, teams) => {
    const week = currentWeekOf(league);
    const [details, season, thisWeek] = await Promise.all([
      getTeamDetails(teamKey),
      // Optional extras: the page still renders if either is rejected.
      getSeasonStats(league, teamKey).catch(fallbackTo(null)),
      week ? getThisWeek(teamKey, week, league.sport).catch(fallbackTo(null)) : null,
    ]);
    return { league, details, season, thisWeek, myTeamKeys: teams.map((t) => t.teamKey) };
  });
}

export async function loadProfileRoster(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadProfile(teamKey, leagueKey, async (league) => ({ league, players: await getRoster(teamKey) }));
}

export async function loadProfileDraft(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadProfile(teamKey, leagueKey, async (league) => {
    const [details, picks, roster] = await Promise.all([
      getTeamDetails(teamKey),
      getDraft(teamKey, leagueKey, league.sport),
      // Only used for the "On roster" markers.
      getRoster(teamKey).catch(fallbackTo([])),
    ]);
    return { league, details, picks, rosterKeys: roster.map((p) => p.playerKey) };
  });
}

/** Completed moves only. */
export async function loadProfileActivity(teamKey: string, leagueKey: string) {
  "use cache: private";
  cacheLife({ stale: STALE_SECONDS });
  return loadProfile(teamKey, leagueKey, async () => ({ history: await getMoves(teamKey, leagueKey) }));
}
