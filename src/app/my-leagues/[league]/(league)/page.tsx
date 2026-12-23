import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { Standings } from "@/components/my-teams/standings";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { LeagueFacts } from "@/components/my-teams/team-info";
import { leagueFromParams, type LeagueParams } from "@/lib/my-leagues/load";
import { loadLeague } from "@/lib/my-leagues/loaders";
import { MY_LEAGUES_BASE } from "@/lib/my-leagues/sections";

export const metadata: Metadata = { title: "Overview" };

// See the My Teams Overview page for how loading works.
export default function LeaguePage({ params }: PageProps<"/my-leagues/[league]">) {
  return (
    <Suspense fallback={<TabSkeleton variant="overview" />}>
      <div className="motion-safe:animate-fade-in">
        <LeagueOverview params={params} />
      </div>
    </Suspense>
  );
}

async function LeagueOverview({ params }: { params: LeagueParams }) {
  const { slug, leagueKey } = await leagueFromParams(params);
  const result = await loadLeague(leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this league" />;
  const { league, myTeamKeys } = result.data;

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <Standings league={league} myTeamKeys={myTeamKeys} />
        </div>
        <LeagueFacts league={league} />
      </div>
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
