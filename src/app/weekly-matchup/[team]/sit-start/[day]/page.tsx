import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { PastSchedule } from "@/components/weekly-matchup/sit-start";
import { sectionHref, WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams } from "@/lib/my-teams/load";
import { loadPastLineup } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "Sit / Start" };

type Props = Pick<PageProps<"/weekly-matchup/[team]/sit-start/[day]">, "params">;

// The schedule with the lineup you had on a past day.
// See the My Teams Overview page for how loading works.
export default function PastDayPage({ params }: Props) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <PastDay params={params} />
    </Suspense>
  );
}

async function PastDay({ params }: Props) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const { day } = await params;
  const result = await loadPastLineup(teamKey, leagueKey, day);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="that day's lineup" />;
  // Not a past day of this week, e.g. an old link, or a switch to a football team.
  if (!result.data) redirect(sectionHref(slug, "sit-start"));
  return <PastSchedule data={result.data} slug={slug} />;
}
