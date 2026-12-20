/**
 * The Weekly Matchup header and tab bar, built on the My Teams header, with
 * placeholders of the same size.
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { SectionTabs, SectionTabsView, type TabItem } from "@/components/dashboard/section-tabs";
import { TeamSwitcher, TeamSwitcherMenu } from "@/components/dashboard/team-switcher";
import { HeaderFrame, TeamHeaderSkeleton } from "@/components/my-teams/team-chrome";
import { SPORT_LABEL, SportIcon, TeamLogo } from "@/components/yahoo-ui";
import { ordinal } from "@/lib/fantasy/format";
import { sectionHref, sections, teamHref, WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import type { SportId } from "@/lib/fantasy/types";
import { recordText, weekRangeText } from "@/lib/my-teams/format";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { teamSlug } from "@/lib/my-teams/slug";
import { cn } from "@/lib/navigation";
import { loadMatchupHeader } from "@/lib/weekly-matchup/loaders";
import type { YahooTeam } from "@/lib/yahoo/api";

const SPORTS: SportId[] = ["basketball", "hockey", "football"];

const headerRow = "flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between";

export async function MatchupHeader({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadMatchupHeader(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  // Only your own teams can be opened.
  if (result.status === "not-found") notFound();
  // The tab shows the error.
  if (result.status === "error") return null;

  const { team, teams, week, dates } = result.data;
  const options = teams
    .filter((t) => t.sport === team.sport)
    .map((t) => ({ id: teamSlug(t.teamKey), name: t.teamName, league: t.leagueName }));
  const eyebrow = week
    ? [`Week ${week}`, weekRangeText(dates?.weekStart, dates?.weekEnd), dates?.isPlayoffs && "playoffs"]
    : [SPORT_LABEL[team.sport], `${team.season} season`];

  return (
    <div className={headerRow}>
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
      <SportSwitcher current={team.sport} teams={teams} />
    </div>
  );
}

/** Each sport opens your first team in it. */
function SportSwitcher({ current, teams }: { current: SportId; teams: YahooTeam[] }) {
  const base = "rounded-full px-3 py-1.5 font-medium";
  return (
    <nav
      aria-label="Sport"
      className="inline-flex shrink-0 self-start rounded-full border border-border bg-surface p-1 text-sm motion-safe:animate-fade-in sm:self-auto"
    >
      {SPORTS.map((sport) => {
        const first = teams.find((t) => t.sport === sport);
        if (sport === current) {
          return (
            <span key={sport} aria-current="page" className={cn(base, "bg-(--accent) text-bg")}>
              {SPORT_LABEL[sport]}
            </span>
          );
        }
        if (!first) {
          return (
            <span key={sport} aria-disabled="true" title="No team this season" className={cn(base, "text-fg-subtle")}>
              {SPORT_LABEL[sport]}
            </span>
          );
        }
        return (
          <Link
            key={sport}
            href={teamHref(teamSlug(first.teamKey))}
            className={cn(base, "text-fg-muted transition-[color,scale] duration-150 hover:text-fg active:scale-95")}
          >
            {SPORT_LABEL[sport]}
          </Link>
        );
      })}
    </nav>
  );
}

/** Same box sizes as MatchupHeader; the sport switcher is 42px tall. */
export function MatchupHeaderSkeleton() {
  return (
    <div className={headerRow}>
      <TeamHeaderSkeleton />
      <div className="h-[42px] w-64 shrink-0 rounded-full bg-surface-muted motion-safe:animate-pulse" />
    </div>
  );
}

export async function MatchupTabs({ params }: { params: TeamParams }) {
  const { slug } = await keysFromParams(params);
  const tabs: TabItem[] = sections.map((s) => ({
    id: s.id,
    label: s.label,
    href: sectionHref(slug, s.id),
    badge: s.sample ? "Sample" : undefined,
  }));
  return (
    <Suspense fallback={<SectionTabsView items={tabs} />}>
      <SectionTabs items={tabs} />
    </Suspense>
  );
}
