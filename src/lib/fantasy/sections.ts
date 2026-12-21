export const WEEKLY_MATCHUP_BASE = "/weekly-matchup";

/** Dashboard tabs, in display order. Tab order drives slide direction. */
export const sections = [
  { id: "team", label: "My Team", path: "" },
  { id: "matchup-preview", label: "Matchup Preview", path: "/matchup-preview" },
  { id: "matchup-analysis", label: "Matchup Analysis", path: "/matchup-analysis" },
  { id: "matchup", label: "Live Matchup", path: "/matchup" },
  { id: "sit-start", label: "Sit / Start", path: "/sit-start" },
] as const;

export type SectionId = (typeof sections)[number]["id"];

/** `slug` is a Yahoo team slug (see src/lib/my-teams/slug.ts). */
export function teamHref(slug: string) {
  return `${WEEKLY_MATCHUP_BASE}/${slug}`;
}

export function sectionHref(slug: string, id: SectionId) {
  return teamHref(slug) + sections.find((s) => s.id === id)!.path;
}
