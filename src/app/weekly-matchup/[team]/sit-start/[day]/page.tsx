import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { OtherDaySchedule } from "@/components/weekly-matchup/sit-start";
import { sectionHref, WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams } from "@/lib/my-teams/load";
import { loadOtherDay } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "Schedule" };

type Props = Pick<PageProps<"/weekly-matchup/[team]/sit-start/[day]">, "params">;

// The schedule with your lineup on another day of the week.
// See the My Teams Overview page for how loading works.
export default function DayPage({ params }: Props) {
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Day params={params} />
    </Suspense>
  );
}

async function Day({ params }: Props) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const { day } = await params;
  const result = await loadOtherDay(teamKey, leagueKey, day);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="that day's lineup" />;
  // Today, or not a day of this week, e.g. an old link, or a switch to a football team.
  if (!result.data) redirect(sectionHref(slug, "sit-start"));
  return <OtherDaySchedule data={result.data} slug={slug} />;
}
