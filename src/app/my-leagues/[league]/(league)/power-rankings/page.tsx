import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PowerRankingsTable } from "@/components/my-leagues/power-rankings";
import { DataAge } from "@/components/my-teams/data-age";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { leagueFromParams, type LeagueParams } from "@/lib/my-leagues/load";
import { loadPowerRankings } from "@/lib/my-leagues/loaders";
import { MY_LEAGUES_BASE } from "@/lib/my-leagues/sections";

export const metadata: Metadata = { title: "Power Rankings" };

// See the My Teams Overview page for how loading works.
export default function PowerRankingsPage({ params }: PageProps<"/my-leagues/[league]/power-rankings">) {
  return (
    <Suspense fallback={<TabSkeleton variant="list" />}>
      <div className="motion-safe:animate-fade-in">
        <PowerRankings params={params} />
      </div>
    </Suspense>
  );
}

async function PowerRankings({ params }: { params: LeagueParams }) {
  const { slug, leagueKey } = await leagueFromParams(params);
  const result = await loadPowerRankings(leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="the power rankings" />;
  const { league, rankings, myTeamKeys } = result.data;

  return (
    <>
      <PowerRankingsTable league={league} rankings={rankings} myTeamKeys={myTeamKeys} />
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
