import { FIRST_CELL, Panel, PanelGroup } from "@/components/dashboard/panel";
import { TeamLogo } from "@/components/yahoo-ui";
import { pointsText } from "@/lib/my-teams/format";
import { groupOf, isOut } from "@/lib/my-teams/roster";
import { cn } from "@/lib/navigation";
import { isPointsLeague, type LeagueInfo, type RosterPlayer, type StatCategory } from "@/lib/yahoo/team";
import { Empty } from "./states";

/** Yahoo's injury code as a badge: red for out, amber for questionable. */
export function PlayerStatus({ player }: { player: RosterPlayer }) {
  if (!player.status) return null;
  return (
    <span
      title={player.statusFull ?? player.status}
      className={cn(
        "px-1 py-px text-[10px] leading-none font-bold",
        isOut(player.status) ? "bg-danger/15 text-danger" : "bg-warning/18 text-warning",
      )}
    >
      {player.status}
    </span>
  );
}

export const GROUPS = [
  { id: "starters", title: "Starters" },
  { id: "bench", title: "Bench" },
  { id: "injured", title: "Injured list" },
] as const;

export const POSITION_TYPE_LABEL: Record<string, string> = { P: "Skaters", G: "Goalies" };

/** The Roster tab: the list, or a note before the draft. */
export function RosterTab({ league, players }: { league: LeagueInfo; players: RosterPlayer[] }) {
  if (!players.length) return <Empty title="No players yet">The roster fills in after the draft.</Empty>;
  return (
    <RosterList
      players={players}
      categories={league.categories}
      points={isPointsLeague(league)}
      sport={league.sport}
    />
  );
}

/** The roster grouped by slot, each with season stats for the league's scoring categories. */
function RosterList({
  players,
  categories,
  points,
  sport,
}: {
  players: RosterPlayer[];
  categories: StatCategory[];
  points: boolean;
  sport?: string;
}) {
  return (
    <div className="space-y-6">
      <PanelGroup>
        {GROUPS.map((group) => {
          const inGroup = players.filter((p) => groupOf(p.slot) === group.id);
          if (!inGroup.length) return null;

          // Hockey splits skaters and goalies, which score different categories.
          const types = sport === "hockey" ? [...new Set(inGroup.map((p) => p.positionType ?? ""))] : [""];
          return (
            <Panel key={group.id} title={group.title} description={`${inGroup.length} player${inGroup.length === 1 ? "" : "s"}`} flush>
              <div className="divide-y divide-border-strong">
                {types.map((type) => {
                  const rows = type ? inGroup.filter((p) => (p.positionType ?? "") === type) : inGroup;
                  const cols = points
                    ? []
                    : categories.filter((c) => !type || !c.positionTypes.length || c.positionTypes.includes(type));
                  return (
                    <div key={type || "all"}>
                      {types.length > 1 && (
                        <h3 className="px-5 pt-4 pb-2 text-sm font-semibold text-fg-muted sm:px-6">
                          {POSITION_TYPE_LABEL[type] ?? type}
                        </h3>
                      )}
                      {cols.length > 0 && (
                        <PhoneRoster
                          players={rows}
                          columns={cols}
                          everyone={type ? players.filter((p) => (p.positionType ?? "") === type) : players}
                        />
                      )}
                      <RosterTable
                        players={rows}
                        columns={cols}
                        points={points}
                        className={cols.length > 0 ? "max-sm:hidden" : undefined}
                      />
                    </div>
                  );
                })}
              </div>
            </Panel>
          );
        })}
      </PanelGroup>
      <p className="text-xs text-fg-subtle">Season stats. Slots are for today&apos;s lineup.</p>
    </div>
  );
}

/** The most categories that fit in one line next to the photo on a phone. */
const ONE_LINE = 10;

/** Column widths by the longest text in each, so narrow stats leave room for wide ones. */
function statColumns(columns: StatCategory[], players: RosterPlayer[]) {
  return columns
    .map((c) => Math.max(c.label.length, ...players.map((p) => p.stats[c.id]?.length ?? 0)))
    .map((width) => `minmax(0, ${width}fr)`)
    .join(" ");
}

/**
 * The table on phones: the photo on the left, with the name and a line of stats
 * beside it, so no stat is off screen. With more categories than fit one line,
 * stats wrap and carry their own labels, and other positions' categories are left out.
 */
function PhoneRoster({
  players,
  columns,
  everyone,
}: {
  players: RosterPlayer[];
  columns: StatCategory[];
  /** Players of every group with these columns, so the columns line up from group to group */
  everyone: RosterPlayer[];
}) {
  const wrap = columns.length > ONE_LINE;
  const grid = { gridTemplateColumns: wrap ? "repeat(5, minmax(0, 1fr))" : statColumns(columns, everyone) };
  const statsOf = (p: RosterPlayer) =>
    wrap
      ? columns.filter((c) => !p.positionType || !c.positionTypes.length || c.positionTypes.includes(p.positionType))
      : columns;

  return (
    <div className="sm:hidden">
      {!wrap && (
        // Starts where the stats do: after the photo and its gap.
        <div aria-hidden className="grid gap-x-1 py-2 pr-3 pl-15 text-right text-[11px] font-medium text-fg-subtle" style={grid}>
          {columns.map((c) => (
            <span key={c.id}>{c.label}</span>
          ))}
        </div>
      )}
      <ul>
        {players.map((p) => (
          <li
            key={p.playerKey}
            className={cn("flex gap-2 border-t border-border-strong px-3 py-2.5", wrap && "first:border-t-0")}
          >
            <TeamLogo name={p.name} url={p.headshotUrl} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 pl-1">
                <span className="min-w-6 shrink-0 text-xs font-semibold text-fg-muted">{p.slot ?? "–"}</span>
                <span className="truncate text-sm font-medium">{p.name}</span>
                <PlayerStatus player={p} />
                {/* Gives way before the name does. */}
                <span className="ml-auto min-w-7 shrink-[99999] truncate text-xs text-fg-subtle">
                  {[p.proTeam, p.positions?.replaceAll(",", ", "), p.injuryNote].filter(Boolean).join(" · ")}
                </span>
              </div>
              {/* Slightly smaller on narrow phones, where late-season totals would run together. */}
              <dl
                className={cn(
                  "mt-1 grid gap-x-1 text-right text-[11px] leading-4 text-fg-muted tabular-nums min-[375px]:text-xs",
                  wrap && "gap-y-1.5",
                )}
                style={grid}
              >
                {statsOf(p).map((c) => (
                  <div key={c.id} className="min-w-0">
                    <dt className={wrap ? "truncate text-[11px] text-fg-subtle" : "sr-only"}>{c.label}</dt>
                    <dd>{p.stats[c.id] || "–"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RosterTable({
  players,
  columns,
  points,
  className,
}: {
  players: RosterPlayer[];
  columns: StatCategory[];
  points: boolean;
  className?: string;
}) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-fg-subtle">
            <th className={cn(FIRST_CELL, "w-16 px-2 py-2 font-medium sm:w-20")}>Slot</th>
            <th className="px-2 py-2 font-medium">Player</th>
            {columns.map((c) => (
              <th key={c.id} title={c.name} className="px-2 py-2 text-right font-medium whitespace-nowrap last:pr-5 sm:last:pr-6">
                {c.label}
              </th>
            ))}
            {points && <th className="px-2 py-2 text-right font-medium last:pr-5 sm:last:pr-6">Pts</th>}
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.playerKey} className="border-t border-border-strong">
              <td className={cn(FIRST_CELL, "px-2 py-2 text-xs font-semibold text-fg-muted")}>{p.slot ?? "–"}</td>
              <td className="px-2 py-2 max-sm:w-full max-sm:max-w-0">
                <span className="flex items-center gap-2.5 sm:min-w-[12rem]">
                  <TeamLogo name={p.name} url={p.headshotUrl} size="sm" />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-medium">{p.name}</span>
                      <PlayerStatus player={p} />
                    </span>
                    <span className="block truncate text-xs text-fg-subtle">
                      {[p.proTeam, p.positions?.replaceAll(",", ", ")].filter(Boolean).join(" · ")}
                    </span>
                    {p.injuryNote && <span className="block truncate text-xs text-fg-muted">{p.injuryNote}</span>}
                  </span>
                </span>
              </td>
              {columns.map((c) => (
                <td key={c.id} className="px-2 py-2 text-right text-fg-muted tabular-nums last:pr-5 sm:last:pr-6">
                  {p.stats[c.id] || "–"}
                </td>
              ))}
              {points && (
                <td className="px-2 py-2 text-right font-medium tabular-nums last:pr-5 sm:last:pr-6">
                  {p.points !== undefined ? pointsText(p.points) : "–"}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
