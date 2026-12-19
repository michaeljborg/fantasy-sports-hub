/**
 * Headers for My Leagues: one for a league, one for a team's profile. Built on
 * the My Teams header, so the placeholders match its size.
 */
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SectionTabs, SectionTabsView, type TabItem } from "@/components/dashboard/section-tabs";
import { TeamSwitcher, TeamSwitcherMenu } from "@/components/dashboard/team-switcher";
import { BackLink, HeaderFrame, YahooLink } from "@/components/my-teams/team-chrome";
import { SPORT_LABEL, SportIcon, TeamLogo } from "@/components/yahoo-ui";
import { ordinal } from "@/lib/fantasy/format";
import { recordText } from "@/lib/my-teams/format";
import { sections } from "@/lib/my-teams/sections";
import { leagueSlug, teamNumberOf } from "@/lib/my-teams/slug";
import { leagueFromParams, profileFromParams, type LeagueParams, type ProfileParams } from "@/lib/my-leagues/load";
import { loadLeague, loadProfileHeader } from "@/lib/my-leagues/loaders";
import {
  hasStats,
  leagueHref,
  leagueSections,
  MY_LEAGUES_BASE,
  profileHref,
  profilesBase,
} from "@/lib/my-leagues/sections";
import type { LeagueInfo } from "@/lib/yahoo/team";

function Eyebrow({ league }: { league: LeagueInfo }) {
  return (
    <>
      {league.sport && <SportIcon sport={league.sport} className="size-4 text-fg" />}
      {[league.sport && SPORT_LABEL[league.sport], league.season && `${league.season} season`]
        .filter(Boolean)
        .join(", ")}
    </>
  );
}

function Switcher(props: React.ComponentProps<typeof TeamSwitcher>) {
  return (
    <Suspense fallback={<TeamSwitcherMenu {...props} />}>
      <TeamSwitcher {...props} />
    </Suspense>
  );
}

export async function LeagueHeader({ params }: { params: LeagueParams }) {
  const { slug, leagueKey } = await leagueFromParams(params);
  const result = await loadLeague(leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  // The page below shows the error.
  if (result.status === "error") return null;

  const { league, leagues } = result.data;
  const options = leagues.map((l) => ({
    id: leagueSlug(l.leagueKey),
    name: l.leagueName,
    league: SPORT_LABEL[l.sport],
  }));

  return (
    <HeaderFrame
      logo={<TeamLogo name={league.name} url={league.logoUrl} size="lg" />}
      eyebrow={<Eyebrow league={league} />}
      title={league.name}
    >
      {options.length > 1 && (
        <Switcher current={slug} teams={options} base={MY_LEAGUES_BASE} heading="Your leagues" label="Switch league" />
      )}
      {league.numTeams && <span>{league.numTeams} teams</span>}
      {league.currentWeek && !league.isFinished && <span>Week {league.currentWeek}</span>}
      {league.url && <YahooLink href={league.url} />}
    </HeaderFrame>
  );
}

export async function LeagueTabs({ params }: { params: LeagueParams }) {
  const { leagueKey } = await leagueFromParams(params);
  // Same cached read as the header, which handles anything but "ok".
  const result = await loadLeague(leagueKey);
  const sport = result.status === "ok" ? result.data.league.sport : undefined;
  const tabs: TabItem[] = leagueSections
    .filter((s) => s.id !== "stats" || hasStats(sport))
    .map((s) => ({ id: s.id, label: s.label, href: leagueHref(leagueKey, s.id) }));
  // No prefetch: the first view of a week's power rankings makes a Yahoo call per week.
  return (
    <Suspense fallback={<SectionTabsView items={tabs} />}>
      <SectionTabs items={tabs} />
    </Suspense>
  );
}

export async function ProfileBackLink({ params }: { params: ProfileParams }) {
  const { leagueKey } = await leagueFromParams(params);
  return <BackLink href={leagueHref(leagueKey)} label="League" />;
}

export async function ProfileHeader({ params }: { params: ProfileParams }) {
  const { leagueKey, teamKey } = await profileFromParams(params);
  const result = await loadProfileHeader(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  // The tab shows the error; for your own team, it redirects to My Teams.
  if (result.status === "error" || !result.data) return null;

  const { league, team } = result.data;
  const options = league.standings.map((r) => ({
    id: teamNumberOf(r.teamKey),
    name: r.name,
    league: [r.rank && ordinal(r.rank), r.manager].filter(Boolean).join(", "),
  }));

  return (
    <HeaderFrame
      logo={<TeamLogo name={team.name} url={team.logoUrl} size="lg" />}
      eyebrow={<Eyebrow league={league} />}
      title={team.name}
    >
      <Switcher
        current={teamNumberOf(teamKey)}
        teams={options}
        base={profilesBase(leagueKey)}
        heading={league.name}
        label="Switch team"
      />
      {team.manager && <span>{team.manager}</span>}
      {team.record && <span className="font-medium text-fg tabular-nums">{recordText(team.record)}</span>}
      {team.rank && (
        <span>
          {ordinal(team.rank)}
          {league.numTeams ? ` of ${league.numTeams}` : ""}
        </span>
      )}
    </HeaderFrame>
  );
}

export async function ProfileTabs({ params }: { params: ProfileParams }) {
  const { teamKey } = await profileFromParams(params);
  const tabs: TabItem[] = sections.map((s) => ({ id: s.id, label: s.label, href: profileHref(teamKey, s.id) }));
  // No prefetch: people browse many profiles, and each would load all four tabs from Yahoo.
  return (
    <Suspense fallback={<SectionTabsView items={tabs} />}>
      <SectionTabs items={tabs} />
    </Suspense>
  );
}
