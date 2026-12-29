/** The Weekly Matchup header and tab bar, built on the My Teams header, so its placeholders fit here too. */
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SectionTabs, SectionTabsView, type TabItem } from "@/components/dashboard/section-tabs";
import { TeamSwitcher, TeamSwitcherMenu } from "@/components/dashboard/team-switcher";
import { HeaderFrame } from "@/components/my-teams/team-chrome";
import { SPORT_LABEL, SportIcon, TeamLogo } from "@/components/yahoo-ui";
import { ordinal } from "@/lib/fantasy/format";
import { sectionHref, sections, WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { recordText, weekRangeText } from "@/lib/my-teams/format";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { teamSlug } from "@/lib/my-teams/slug";
import { loadMatchupHeader } from "@/lib/weekly-matchup/loaders";

export async function MatchupHeader({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadMatchupHeader(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  // Only your own teams can be opened.
  if (result.status === "not-found") notFound();
  // The tab shows the error.
  if (result.status === "error") return null;

  const { team, teams, week, dates } = result.data;
  const options = teams.map((t) => ({ id: teamSlug(t.teamKey), name: t.teamName, league: t.leagueName }));
  const eyebrow = week
    ? [`Week ${week}`, weekRangeText(dates?.weekStart, dates?.weekEnd), dates?.isPlayoffs && "playoffs"]
    : [SPORT_LABEL[team.sport], `${team.season} season`];

  return (
    <HeaderFrame
      logo={<TeamLogo name={team.teamName} url={team.logoUrl} size="lg" />}
      eyebrow={
        <>
          <SportIcon sport={team.sport} className="size-4 text-fg" />
          {eyebrow.filter(Boolean).join(", ")}
        </>
      }
      title={team.teamName}
    >
      {options.length > 1 ? (
        <Suspense fallback={<TeamSwitcherMenu current={slug} teams={options} />}>
          <TeamSwitcher current={slug} teams={options} />
        </Suspense>
      ) : (
        <span>{team.leagueName}</span>
      )}
      {team.record && <span className="font-medium text-fg tabular-nums">{recordText(team.record)}</span>}
      {team.rank && (
        <span>
          {ordinal(team.rank)}
          {team.leagueSize ? ` of ${team.leagueSize}` : ""}
        </span>
      )}
    </HeaderFrame>
  );
}

export async function MatchupTabs({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  // Same cached read as the header, which handles anything but "ok".
  const result = await loadMatchupHeader(teamKey, leagueKey);
  const noCategories = result.status === "ok" && result.data.hasCategories === false;
  const tabs: TabItem[] = sections
    .filter((s) => s.id !== "matchup-analysis" || !noCategories)
    .map((s) => ({
      id: s.id,
      label: s.label,
      shortLabel: s.shortLabel,
      href: sectionHref(slug, s.id),
      nested: s.id === "sit-start",
    }));
  return (
    <Suspense fallback={<SectionTabsView items={tabs} />}>
      <SectionTabs items={tabs} />
    </Suspense>
  );
}
