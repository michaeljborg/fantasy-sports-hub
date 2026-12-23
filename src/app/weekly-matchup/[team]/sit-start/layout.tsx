import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { BenchedPanel, BenchedSkeleton, hasSchedule, SitStartFrame } from "@/components/weekly-matchup/sit-start";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadBenched, loadSitStart } from "@/lib/weekly-matchup/loaders";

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
        <SitStartFrame
          data={result.data}
          slug={slug}
          benched={
            // On its own, so the other days' lineups it loads don't hold up the rest.
            <Suspense fallback={<BenchedSkeleton />}>
              <Benched teamKey={teamKey} leagueKey={leagueKey} />
            </Suspense>
          }
        >
          {children}
        </SitStartFrame>
      ) : (
        children
      )}
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}

async function Benched({ teamKey, leagueKey }: { teamKey: string; leagueKey: string }) {
  const result = await loadBenched(teamKey, leagueKey);
  if (result.status === "error") return <LoadError problem={result.problem} what="your benched players" />;
  if (result.status !== "ok" || !result.data) return null;
  return <BenchedPanel days={result.data} />;
}
