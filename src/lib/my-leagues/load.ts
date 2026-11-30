import { notFound } from "next/navigation";
import { leagueKeyFromSlug } from "@/lib/my-teams/slug";

export type LeagueParams = Promise<{ league: string }>;
export type ProfileParams = Promise<{ league: string; team: string }>;

/** The league key from the URL; a malformed slug -> not found. */
export async function leagueFromParams(params: LeagueParams) {
  const { league: slug } = await params;
  const leagueKey = leagueKeyFromSlug(slug);
  if (!leagueKey) notFound();
  return { slug, leagueKey };
}

/** The team comes from its number, so it's always in the URL's league. */
export async function profileFromParams(params: ProfileParams) {
  const { leagueKey } = await leagueFromParams(params);
  const { team } = await params;
  if (!/^[1-9]\d*$/.test(team)) notFound();
  return { leagueKey, teamKey: `${leagueKey}.t.${team}` };
}
