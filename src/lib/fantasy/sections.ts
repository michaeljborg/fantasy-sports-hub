export const WEEKLY_MATCHUP_BASE = "/weekly-matchup";

/** Dashboard tabs, in display order. Tab order drives slide direction. `sample` tabs still show mock data. */
export const sections = [
  { id: "team", label: "My Team", path: "", sample: false },
  { id: "matchup", label: "Matchup", path: "/matchup", sample: true },
  { id: "sit-start", label: "Sit / Start", path: "/sit-start", sample: true },
  { id: "waivers", label: "Waiver Wire", path: "/waivers", sample: true },
  { id: "trades", label: "Trade Targets", path: "/trade-targets", sample: true },
] as const;

export type SectionId = (typeof sections)[number]["id"];

/** `slug` is a Yahoo team slug (see src/lib/my-teams/slug.ts). */
export function teamHref(slug: string) {
  return `${WEEKLY_MATCHUP_BASE}/${slug}`;
}

export function sectionHref(slug: string, id: SectionId) {
  return teamHref(slug) + sections.find((s) => s.id === id)!.path;
}
