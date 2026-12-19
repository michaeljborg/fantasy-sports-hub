import { leagueSlug, teamNumberOf } from "@/lib/my-teams/slug";
import { leagueKeyOf } from "@/lib/yahoo/keys";
import { sections, type SectionId } from "@/lib/my-teams/sections";
import type { SportId } from "@/lib/fantasy/types";

export const MY_LEAGUES_BASE = "/my-leagues";

/** Tabs of a league page, in display order. */
export const leagueSections = [
  { id: "overview", label: "Overview", path: "" },
  { id: "power-rankings", label: "Power Rankings", path: "/power-rankings" },
  { id: "stats", label: "Stats", path: "/stats" },
] as const;

/** Yahoo has no league stats page for football, so neither do we. */
export const hasStats = (sport?: SportId) => sport !== "football";

export type LeagueSectionId = (typeof leagueSections)[number]["id"];

export function leagueHref(leagueKey: string, id: LeagueSectionId = "overview") {
  return `${MY_LEAGUES_BASE}/${leagueSlug(leagueKey)}${leagueSections.find((s) => s.id === id)!.path}`;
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
