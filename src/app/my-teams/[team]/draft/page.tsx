import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { DraftTab } from "@/components/my-teams/draft-list";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadDraft } from "@/lib/my-teams/loaders";

export const metadata: Metadata = { title: "Draft" };

// See the Overview page for how loading and prefetching work.
export default function DraftPage({ params }: PageProps<"/my-teams/[team]/draft">) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <div className="motion-safe:animate-fade-in">
        <Draft params={params} />
      </div>
    </Suspense>
  );
}

async function Draft({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadDraft(teamKey, leagueKey);
  if (result.status === "signed-out") redirect("/my-teams");
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="your draft" />;

  return (
    <>
      <DraftTab {...result.data} own />
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
