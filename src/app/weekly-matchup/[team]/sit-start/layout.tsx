import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { hasSchedule, SitStartFrame } from "@/components/weekly-matchup/sit-start";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadSitStart } from "@/lib/weekly-matchup/loaders";

/** Everything around the schedule, so only the schedule changes when you pick a day. */
export default function SitStartLayout({ children, params }: LayoutProps<"/weekly-matchup/[team]/sit-start">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Frame params={params}>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ params, children }: { params: TeamParams; children: React.ReactNode }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadSitStart(teamKey, leagueKey);
  // The page shows errors, and redirects if you're signed out.
  if (result.status !== "ok") return children;
  return (
    <>
      {hasSchedule(result.data) ? (
        <SitStartFrame data={result.data} slug={slug}>
          {children}
        </SitStartFrame>
      ) : (
        children
      )}
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
