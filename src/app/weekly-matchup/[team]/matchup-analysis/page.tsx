import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { Empty, LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { AdvancedPrediction, PredictionSkeleton } from "@/components/weekly-matchup/advanced-prediction";
import { MatchupAnalysis } from "@/components/weekly-matchup/matchup-analysis";
import { WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadMatchupPreview } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "Matchup Analysis" };

// See the My Teams Overview page for how loading works.
export default function MatchupAnalysisPage({ params }: PageProps<"/weekly-matchup/[team]/matchup-analysis">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <div className="motion-safe:animate-fade-in">
        <Analysis params={params} />
      </div>
    </Suspense>
  );
}

async function Analysis({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadMatchupPreview(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this matchup" />;

  return (
    <>
      {result.data ? (
        <MatchupAnalysis
          data={result.data}
          advanced={
            // On its own, so the rosters it loads don't hold up the basic prediction.
            <Suspense fallback={<PredictionSkeleton title="Advanced prediction" />}>
              <AdvancedPrediction teamKey={teamKey} leagueKey={leagueKey} />
            </Suspense>
          }
        />
      ) : (
        <Empty title="No matchup this week">The analysis shows up here in weeks you have an opponent.</Empty>
      )}
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
