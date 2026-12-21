import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { Empty, LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { MatchupView } from "@/components/weekly-matchup/matchup-view";
import { WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadMatchup } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "Live Matchup" };

// See the My Teams Overview page for how loading works.
export default function MatchupPage({ params }: PageProps<"/weekly-matchup/[team]/matchup">) {
  return (
    <Suspense fallback={<TabSkeleton variant="overview" />}>
      <div className="motion-safe:animate-fade-in">
        <Matchup params={params} />
      </div>
    </Suspense>
  );
}

async function Matchup({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadMatchup(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this matchup" />;

  return (
    <>
      {result.data ? (
        <MatchupView data={result.data} />
      ) : (
        <Empty title="No matchup this week">Your score shows up here in weeks you have an opponent.</Empty>
      )}
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
