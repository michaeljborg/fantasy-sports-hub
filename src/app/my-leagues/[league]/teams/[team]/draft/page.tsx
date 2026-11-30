import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DraftTab } from "@/components/my-teams/draft-list";
import { DataAge } from "@/components/my-teams/data-age";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { profileFromParams, type ProfileParams } from "@/lib/my-leagues/load";
import { loadProfileDraft } from "@/lib/my-leagues/loaders";
import { MY_LEAGUES_BASE } from "@/lib/my-leagues/sections";
import { sectionHref } from "@/lib/my-teams/sections";
import { teamSlug } from "@/lib/my-teams/slug";

export const metadata: Metadata = { title: "Draft" };

// See the My Teams Overview page for how loading works.
export default function ProfileDraftPage({ params }: PageProps<"/my-leagues/[league]/teams/[team]/draft">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <div className="motion-safe:animate-fade-in">
        <Draft params={params} />
      </div>
    </Suspense>
  );
}

async function Draft({ params }: { params: ProfileParams }) {
  const { leagueKey, teamKey } = await profileFromParams(params);
  const result = await loadProfileDraft(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(MY_LEAGUES_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this team's draft" />;
  // Your own team opens in My Teams.
  if (!result.data) redirect(sectionHref(teamSlug(teamKey), "draft"));

  return (
    <>
      <DraftTab {...result.data} />
      <DataAge slug={teamSlug(teamKey)} fetchedAt={result.fetchedAt} />
    </>
  );
}
