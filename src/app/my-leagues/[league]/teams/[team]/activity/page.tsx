import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ActivityList } from "@/components/my-teams/activity-list";
import { DataAge } from "@/components/my-teams/data-age";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { profileFromParams, type ProfileParams } from "@/lib/my-leagues/load";
import { loadProfileActivity } from "@/lib/my-leagues/loaders";
import { MY_LEAGUES_BASE } from "@/lib/my-leagues/sections";
import { sectionHref } from "@/lib/my-teams/sections";
import { teamSlug } from "@/lib/my-teams/slug";

export const metadata: Metadata = { title: "Activity" };

// See the My Teams Overview page for how loading works.
export default function ProfileActivityPage({ params }: PageProps<"/my-leagues/[league]/teams/[team]/activity">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <div className="motion-safe:animate-fade-in">
        <Activity params={params} />
      </div>
    </Suspense>
  );
}

async function Activity({ params }: { params: ProfileParams }) {
  const { leagueKey, teamKey } = await profileFromParams(params);
  const result = await loadProfileActivity(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this team's moves" />;
  // Your own team opens in My Teams.
  if (!result.data) redirect(sectionHref(teamSlug(teamKey), "activity"));

  return (
    <>
      <ActivityList history={result.data.history} teamKey={teamKey} />
      <DataAge slug={teamSlug(teamKey)} fetchedAt={result.fetchedAt} />
    </>
  );
}
