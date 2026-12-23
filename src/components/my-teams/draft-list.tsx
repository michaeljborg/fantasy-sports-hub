import { FIRST_CELL, LAST_CELL, Panel } from "@/components/dashboard/panel";
import { TeamLogo } from "@/components/yahoo-ui";
import { cn } from "@/lib/navigation";
import { ordinal } from "@/lib/fantasy/format";
import type { DraftPick, LeagueInfo, TeamDetails } from "@/lib/yahoo/team";
import { Empty } from "./states";

/** The Draft tab: the picks, or a note when there are none. */
export function DraftTab({
  league,
  details,
  picks,
  rosterKeys,
  own = false,
}: {
  league: LeagueInfo;
  details: TeamDetails;
  picks: DraftPick[];
  rosterKeys: string[];
  /** The signed-in user's own team */
  own?: boolean;
}) {
  if (!picks.length) {
    return league.draftStatus === "postdraft" ? (
      <Empty title="No draft picks">Yahoo has no draft picks for this team.</Empty>
    ) : (
      <Empty title="Draft hasn't happened yet">
        {own ? "Your picks" : "This team's picks"} will show up here after {own ? "your" : "the"} league drafts.
      </Empty>
    );
  }

  const summary = [
    details.draftPosition && `Drafted ${ordinal(details.draftPosition)}`,
    details.draftGrade && `grade ${details.draftGrade}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <DraftList
      picks={picks}
      rosterKeys={new Set(rosterKeys)}
      auction={league.settings.isAuction}
      summary={summary || undefined}
      own={own}
    />
  );
}

/** The team's draft picks, marked by whether each player is still on the roster. */
function DraftList({
  picks,
  rosterKeys,
  auction,
  summary,
  own,
}: {
  picks: DraftPick[];
  rosterKeys: Set<string>;
  auction: boolean;
  summary?: string;
  own: boolean;
}) {
  const kept = picks.filter((p) => rosterKeys.has(p.playerKey)).length;
  return (
    <Panel
      title="Draft picks"
      flush
      description={[summary, `${kept} of ${picks.length} still on ${own ? "your" : "the"} roster`].filter(Boolean).join(". ") + "."}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-fg-subtle">
              <th className={cn(FIRST_CELL, "w-20 px-2 py-2 font-medium")}>Round</th>
              <th className="w-14 px-2 py-2 font-medium">Pick</th>
              <th className="px-2 py-2 font-medium">Player</th>
              {auction && <th className="px-2 py-2 text-right font-medium">Cost</th>}
              <th className={cn(LAST_CELL, "px-2 py-2 text-right font-medium")}>Now</th>
            </tr>
          </thead>
          <tbody>
            {picks.map((pick) => {
              const onRoster = rosterKeys.has(pick.playerKey);
              const name = pick.player?.name ?? pick.playerKey;
              return (
                <tr key={`${pick.pick}-${pick.playerKey}`} className="border-t border-border-strong">
                  <td className={cn(FIRST_CELL, "px-2 py-2 text-fg-muted tabular-nums")}>{pick.round ?? "–"}</td>
                  <td className="px-2 py-2 text-fg-muted tabular-nums">{pick.pick ?? "–"}</td>
                  <td className="px-2 py-2">
                    <span className="flex min-w-[12rem] items-center gap-2.5">
                      <TeamLogo name={name} url={pick.player?.headshotUrl} size="sm" />
                      <span className="min-w-0">
                        <span className={cn("block truncate font-medium", !onRoster && "text-fg-muted")}>{name}</span>
                        <span className="block truncate text-xs text-fg-subtle">
                          {[pick.player?.proTeam, pick.player?.positions?.replaceAll(",", ", ")]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </span>
                  </td>
                  {auction && (
                    <td className="px-2 py-2 text-right tabular-nums">{pick.cost !== undefined ? `$${pick.cost}` : "–"}</td>
                  )}
                  <td className={cn(LAST_CELL, "px-2 py-2 text-right")}>
                    <span
                      className={cn(
                        "px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                        onRoster ? "bg-success/15 text-success" : "bg-surface-muted text-fg-subtle",
                      )}
                    >
                      {onRoster ? "On roster" : "Gone"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
