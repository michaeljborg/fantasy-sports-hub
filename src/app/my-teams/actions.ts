"use server";

import { refresh } from "next/cache";
import { leagueKeyFromSlug, teamKeyFromSlug } from "@/lib/my-teams/slug";
import { fallbackTo } from "@/lib/next-errors";
import { assertInLeague } from "@/lib/yahoo/api";
import { NoAccessError } from "@/lib/yahoo/client";
import { leagueKeyOf } from "@/lib/yahoo/keys";
import { getSession } from "@/lib/yahoo/session";
import { clearSnapshots } from "@/lib/yahoo/snapshots";
import { currentWeekOf, getLeague, getThisWeek } from "@/lib/yahoo/team";

/** This week's opponent, or undefined if there's none or it can't be loaded. */
async function opponentOf(teamKey: string, leagueKey: string) {
  const league = await getLeague(leagueKey);
  const week = currentWeekOf(league);
  return week ? (await getThisWeek(teamKey, week, league.sport))?.opponent.teamKey : undefined;
}

/**
 * Forgets the saved Yahoo data for a team, this week's opponent and their
 * league, or for a league (by slug), plus your team list, then re-renders the
 * page, which fetches them fresh from Yahoo. Shared data is refreshed for
 * everyone in the league.
 */
export async function refreshYahoo(slug: string) {
  const session = await getSession();
  const teamKey = teamKeyFromSlug(slug);
  const leagueKey = teamKey ? leagueKeyOf(teamKey) : leagueKeyFromSlug(slug);
  if (!session?.userId || !leagueKey) return;

  try {
    await assertInLeague(leagueKey);
  } catch (error) {
    if (error instanceof NoAccessError) return;
    throw error;
  }
  // Weekly Matchup also uses the opponent's roster.
  const opponentKey = teamKey ? await opponentOf(teamKey, leagueKey).catch(fallbackTo(undefined)) : undefined;
  // "" is the team list.
  const keys = [teamKey, opponentKey, leagueKey].filter((key): key is string => !!key);
  await clearSnapshots(session.userId, [...keys, ""]);
  refresh();
}
