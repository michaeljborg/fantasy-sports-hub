import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LeagueStats } from "@/components/my-leagues/league-stats";
import { DataAge } from "@/components/my-teams/data-age";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { leagueFromParams, type LeagueParams } from "@/lib/my-leagues/load";
import { loadLeagueStats } from "@/lib/my-leagues/loaders";
import { leagueHref, MY_LEAGUES_BASE } from "@/lib/my-leagues/sections";

export const metadata: Metadata = { title: "Stats" };

// See the My Teams Overview page for how loading works.
export default function LeagueStatsPage({ params }: PageProps<"/my-leagues/[league]/stats">) {
  return (
    <Suspense fallback={<TabSkeleton variant="list" />}>
      <div className="motion-safe:animate-fade-in">
        <Stats params={params} />
      </div>
    </Suspense>
  );
}

async function Stats({ params }: { params: LeagueParams }) {
  const { slug, leagueKey } = await leagueFromParams(params);
  const result = await loadLeagueStats(leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="the league stats" />;
  // No Stats tab in football; the league switcher can still land here.
  if (!result.data) redirect(leagueHref(leagueKey));

  return (
    <>
      <LeagueStats {...result.data} />
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
