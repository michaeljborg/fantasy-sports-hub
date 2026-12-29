import { FIRST_CELL, LAST_CELL, Panel } from "@/components/dashboard/panel";
import { TeamLogo } from "@/components/yahoo-ui";
import { cn } from "@/lib/navigation";
import { ordinal } from "@/lib/fantasy/format";
import type { DraftPick, LeagueInfo, TeamDetails } from "@/lib/yahoo/team";
import { COMPACT_CELL, COMPACT_TEAM_CELL } from "./standings";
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
  // Auctions have no real rounds, so phones drop them to make room for the cost.
  const roundCell = cn(COMPACT_CELL, FIRST_CELL, auction && "max-sm:hidden");
  const pickCell = cn(COMPACT_CELL, auction && "max-sm:pl-5");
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
              <th className={cn(roundCell, "font-medium sm:w-20")}>
                <span className="sm:hidden">Rd</span>
                <span className="max-sm:hidden">Round</span>
              </th>
              <th className={cn(pickCell, "font-medium sm:w-14")}>Pick</th>
              <th className={cn(COMPACT_TEAM_CELL, "font-medium")}>Player</th>
              {auction && <th className={cn(COMPACT_CELL, "text-right font-medium")}>Cost</th>}
              <th className={cn(COMPACT_CELL, LAST_CELL, "text-right font-medium")}>Now</th>
            </tr>
          </thead>
          <tbody>
            {picks.map((pick) => {
              const onRoster = rosterKeys.has(pick.playerKey);
              const name = pick.player?.name ?? pick.playerKey;
              return (
                <tr key={`${pick.pick}-${pick.playerKey}`} className="border-t border-border-strong">
                  <td className={cn(roundCell, "text-fg-muted tabular-nums")}>{pick.round ?? "–"}</td>
                  <td className={cn(pickCell, "text-fg-muted tabular-nums")}>{pick.pick ?? "–"}</td>
                  <td className={COMPACT_TEAM_CELL}>
                    <span className="flex items-center gap-2 sm:min-w-[12rem] sm:gap-2.5">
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
                    <td className={cn(COMPACT_CELL, "text-right tabular-nums")}>{pick.cost !== undefined ? `$${pick.cost}` : "–"}</td>
                  )}
                  <td className={cn(COMPACT_CELL, LAST_CELL, "text-right")}>
                    <span
                      className={cn(
                        "px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap sm:px-2 sm:text-xs",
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
