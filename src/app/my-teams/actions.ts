"use server";

import { refresh } from "next/cache";
import { leagueKeyFromSlug, teamKeyFromSlug } from "@/lib/my-teams/slug";
import { assertInLeague } from "@/lib/yahoo/api";
import { NoAccessError } from "@/lib/yahoo/client";
import { leagueKeyOf } from "@/lib/yahoo/keys";
import { getSession } from "@/lib/yahoo/session";
import { clearSnapshots } from "@/lib/yahoo/snapshots";

/**
 * Forgets the saved Yahoo data for a team and its league, or for a league (by
 * slug), plus your team list, then re-renders the page, which fetches them
 * fresh from Yahoo. Shared data is refreshed for everyone in the league.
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
  // "" is the team list.
  await clearSnapshots(session.userId, teamKey ? [teamKey, leagueKey, ""] : [leagueKey, ""]);
  refresh();
}
