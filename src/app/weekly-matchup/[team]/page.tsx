import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DataAge } from "@/components/my-teams/data-age";
import { Empty, LoadError } from "@/components/my-teams/states";
import { TabSkeleton } from "@/components/my-teams/tab-skeleton";
import { Roster } from "@/components/weekly-matchup/roster";
import { SeasonProfile } from "@/components/weekly-matchup/season-profile";
import { SummaryTiles } from "@/components/weekly-matchup/summary-tiles";
import { WEEKLY_MATCHUP_BASE } from "@/lib/fantasy/sections";
import { keysFromParams, type TeamParams } from "@/lib/my-teams/load";
import { loadMyTeam } from "@/lib/weekly-matchup/loaders";

export const metadata: Metadata = { title: "My Team" };

// See the My Teams Overview page for how loading works.
export default function MyTeamPage({ params }: PageProps<"/weekly-matchup/[team]">) {
  return (
    <Suspense fallback={<TabSkeleton variant="matchup" />}>
      <div className="motion-safe:animate-fade-in">
        <MyTeam params={params} />
      </div>
    </Suspense>
  );
}

async function MyTeam({ params }: { params: TeamParams }) {
  const { slug, teamKey, leagueKey } = await keysFromParams(params);
  const result = await loadMyTeam(teamKey, leagueKey);
  if (result.status === "signed-out") redirect(WEEKLY_MATCHUP_BASE);
  if (result.status === "not-found") notFound();
  if (result.status === "error") return <LoadError problem={result.problem} what="this team" />;
  const { league, players, weekStats, games, today, season } = result.data;

  return (
    <>
      {players.length ? (
        <div className="space-y-6">
          <SummaryTiles data={result.data} teamKey={teamKey} slug={slug} />
          <Roster league={league} players={players} weekStats={weekStats} games={games} today={today} />
          <SeasonProfile league={league} season={season} teamKey={teamKey} />
        </div>
      ) : (
        <Empty title="No players yet">Your week shows up here after the draft.</Empty>
      )}
      <DataAge slug={slug} fetchedAt={result.fetchedAt} />
    </>
  );
}
