import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { profileFromParams, type ProfileParams } from "@/lib/my-leagues/load";
import { loadProfileOverview } from "@/lib/my-leagues/loaders";
import { MY_LEAGUES_BASE } from "@/lib/my-leagues/sections";
import { sectionHref } from "@/lib/my-teams/sections";
import { teamSlug } from "@/lib/my-teams/slug";
import { SeasonStats } from "@/components/my-teams/season-stats";
import { Standings } from "@/components/my-teams/standings";
import { TeamStatus } from "@/components/my-teams/team-info";
import { ThisWeekCard } from "@/components/my-teams/this-week-card";
import { isPointsLeague } from "@/lib/yahoo/team";

export const metadata: Metadata = { title: "Overview" };

// See the My Teams Overview page for how loading works.
export default function ProfileOverviewPage({ params }: PageProps<"/my-leagues/[league]/teams/[team]">) {
  return (
    <Suspense fallback={<TabSkeleton variant="overview" />}>
      <div className="motion-safe:animate-fade-in">
        <Overview params={params} />
      </div>
    </Suspense>
  );
}

async function Overview({ params }: { params: ProfileParams }) {
  const { leagueKey, teamKey } = await profileFromParams(params);
  const result = await loadProfileOverview(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this team" />;
  // Your own team opens in My Teams.
  if (!result.data) redirect(sectionHref(teamSlug(teamKey), "overview"));
  const { league, details, season, thisWeek, myTeamKeys } = result.data;

  return (
    <>
      <div className="space-y-6">
        {thisWeek && (
          <ThisWeekCard
            week={thisWeek}
            opponent={league.standings.find((r) => r.teamKey === thisWeek.opponent.teamKey)}
            sport={league.sport}
          />
        )}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <Standings league={league} teamKey={teamKey} myTeamKeys={myTeamKeys} />
          </div>
          {/* lg: as tall as Standings and no taller; Season stats scrolls if it doesn't fit. */}
          <div className="flex flex-col gap-6 lg:[contain:size]">
            <div className="shrink-0">
              <TeamStatus details={details} league={league} />
            </div>
            {season && <SeasonStats stats={season} points={isPointsLeague(league)} />}
          </div>
        </div>
      </div>
      <DataAge slug={teamSlug(teamKey)} fetchedAt={result.fetchedAt} />
    </>
  );
}
