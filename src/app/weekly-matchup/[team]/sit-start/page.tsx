import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { CurrentSchedule } from "@/components/weekly-matchup/sit-start";
import { WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadSitStart } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "Sit / Start" };

// The schedule with your current lineup; the rest of the tab is in the layout.
// See the My Teams Overview page for how loading works.
export default function SitStartPage({ params }: PageProps<"/weekly-matchup/[team]/sit-start">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Current params={params} />
    </Suspense>
  );
}

async function Current({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadSitStart(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this team" />;
  return <CurrentSchedule data={result.data} slug={slug} />;
}
