import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { Empty, LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { MatchupPreview } from "@/components/weekly-matchup/matchup-preview";
import { WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadMatchupPreview } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "Matchup Preview" };

// See the My Teams Overview page for how loading works.
export default function MatchupPreviewPage({ params }: PageProps<"/weekly-matchup/[team]/matchup-preview">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <div className="motion-safe:animate-fade-in">
        <Preview params={params} />
      </div>
    </Suspense>
  );
}

async function Preview({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadMatchupPreview(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this matchup" />;

  return (
    <>
      {result.data ? (
        <MatchupPreview data={result.data} teamKey={teamKey} />
      ) : (
        <Empty title="No matchup this week">The preview shows up here in weeks you have an opponent.</Empty>
      )}
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
