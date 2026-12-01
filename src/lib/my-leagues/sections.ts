import { leagueSlug, teamNumberOf } from "@/lib/my-teams/slug";
import { leagueKeyOf } from "@/lib/yahoo/keys";
import { sections, type SectionId } from "@/lib/my-teams/sections";

export const MY_LEAGUES_BASE = "/my-leagues";

export function leagueHref(leagueKey: string) {
  return `${MY_LEAGUES_BASE}/${leagueSlug(leagueKey)}`;
}

/** Base path of a league's team profiles. */
export function profilesBase(leagueKey: string) {
  return `${leagueHref(leagueKey)}/teams`;
}

/** A team's public profile. It has the same tabs as My Teams. */
export function profileHref(teamKey: string, id: SectionId = "overview") {
  const path = sections.find((s) => s.id === id)!.path;
  return `${profilesBase(leagueKeyOf(teamKey))}/${teamNumberOf(teamKey)}${path}`;
}
