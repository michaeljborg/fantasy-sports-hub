"use client";

import { useState } from "react";
import { FIRST_CELL, LAST_CELL, Panel } from "@/components/dashboard/panel";
import { Segmented } from "@/components/draft/controls";
import { cn } from "@/lib/navigation";

export type StatsColumn = { id: string; label: string; title: string };
/** `value` is what the column sorts by; without one, the team goes last. */
export type StatsCell = { text: string; value?: number };

export type StatsTeam = { key: string; name: string; yours: boolean; cell: React.ReactNode };

export type StatsView = {
  id: string;
  label: string;
  /** Closing column, e.g. the total */
  last?: StatsColumn;
  /** By team key, then column ID */
  cells: Record<string, Record<string, StatsCell>>;
  /** Column IDs where a lower value is better, e.g. turnovers */
  lowerIsBetter: string[];
  note?: string;
  /** Shown instead of the table when there's nothing to show yet */
  message?: string;
};

const TEAM = "team";
/** No sort: the teams stay in the order given (the standings). */
type Sort = { id: string; reversed: boolean } | null;

/** Best first, then worst first, then back to the standings. */
const nextSort = (sort: Sort, id: string): Sort =>
  sort?.id !== id ? { id, reversed: false } : sort.reversed ? null : { id, reversed: true };

/** True when the column's values run from low to high (A to Z for team names). */
const isAscending = (sort: NonNullable<Sort>, view: StatsView) =>
  (sort.id === TEAM || view.lowerIsBetter.includes(sort.id)) !== sort.reversed;

function sortTeams(teams: StatsTeam[], view: StatsView, sort: Sort) {
  if (!sort) return teams;
  const sign = isAscending(sort, view) ? 1 : -1;
  // Array sorting is stable, so equal teams keep their standings order.
  return [...teams].sort((a, b) => {
    if (sort.id === TEAM) return sign * a.name.localeCompare(b.name);
    const x = view.cells[a.key]?.[sort.id]?.value;
    const y = view.cells[b.key]?.[sort.id]?.value;
    if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined);
    return sign * (x - y);
  });
}

/**
 * The Stats panel: one row per team and one column per category, with a line
 * between column groups. Every heading sorts by its
 * column. The sorted column carries over between views.
 */
export function StatsTables({
  teams,
  groups,
  views,
}: {
  teams: StatsTeam[];
  groups: StatsColumn[][];
  views: StatsView[];
}) {
  const [viewId, setViewId] = useState(views[0].id);
  const [sort, setSort] = useState<Sort>(null);
  const view = views.find((v) => v.id === viewId) ?? views[0];

  return (
    <Panel
      title="Stats"
      flush
      controls={
        views.length > 1 && (
          <Segmented label="Stats view" options={views} value={view.id} onChange={setViewId} square />
        )
      }
    >
      {view.message ? (
        <p className="px-5 py-6 text-sm text-fg-muted sm:px-6">{view.message}</p>
      ) : (
        <StatsTable
          teams={sortTeams(teams, view, sort)}
          groups={groups}
          view={view}
          sort={sort}
          onSort={(id) => setSort(nextSort(sort, id))}
        />
      )}
      {view.note && <p className="border-t border-border-strong px-5 py-3 text-xs text-fg-subtle sm:px-6">{view.note}</p>}
    </Panel>
  );
}

function StatsTable({
  teams,
  groups,
  view,
  sort,
  onSort,
}: {
  teams: StatsTeam[];
  groups: StatsColumn[][];
  view: StatsView;
  sort: Sort;
  onSort: (id: string) => void;
}) {
  const { last } = view;
  // Hockey can have 15 or more categories: tighter cells let them fit on a desktop screen.
  const dense = groups.flat().length > 12;
  const pad = dense ? "px-1.5 py-2" : "px-2 py-2";
  // Stays put while the categories scroll sideways. The row sets the background it inherits.
  const sticky = "sticky left-0 z-10 bg-inherit";
  const line = "border-l border-border-strong";
  const columns = [
    ...groups.flatMap((g, gi) => g.map((c, i) => ({ ...c, className: gi > 0 && i === 0 ? line : "" }))),
    ...(last ? [{ ...last, className: cn(line, "font-semibold") }] : []),
  ];

  const heading = (column: StatsColumn, className: string, { team = false, last = false } = {}) => {
    const active = sort?.id === column.id;
    const ascending = active && isAscending(sort, view);
    return (
      <th
        key={column.id}
        scope="col"
        title={column.title}
        aria-sort={active ? (ascending ? "ascending" : "descending") : undefined}
        className={cn("p-0 font-medium whitespace-nowrap", className)}
      >
        <button
          type="button"
          onClick={() => onSort(column.id)}
          className={cn(
            "w-full cursor-pointer transition-colors duration-150 hover:text-fg",
            team ? cn(FIRST_CELL, "px-2 py-2 text-left") : cn(pad, "text-right", last && LAST_CELL),
            active && "text-fg",
          )}
        >
          <span className="relative">
            {column.label}
            {active && (
              // Outside the text flow, so sorting never changes a column's width.
              <span
                aria-hidden="true"
                className={cn("absolute top-1/2 -translate-y-1/2 text-[8px]", team ? "left-full pl-1" : "right-full pr-0.5")}
              >
                {ascending ? "▲" : "▼"}
              </span>
            )}
          </span>
        </button>
      </th>
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max text-sm">
        <thead className="text-xs text-fg-subtle">
          <tr className="bg-surface">
            {heading({ id: TEAM, label: "Team", title: "Team name" }, sticky, { team: true })}
            {columns.map((c, i) => heading(c, c.className, { last: i === columns.length - 1 }))}
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <tr
              key={team.key}
              className={cn("border-t border-border-strong", team.yours ? "bg-surface-muted font-semibold" : "bg-surface")}
            >
              <td className={cn(sticky, FIRST_CELL, "px-2 py-2")}>
                <div className={cn("w-36", !dense && "sm:w-48")}>{team.cell}</div>
              </td>
              {columns.map((c) => (
                <td
                  key={c.id}
                  className={cn(
                    pad,
                    "last:pr-5 sm:last:pr-6",
                    "text-right whitespace-nowrap tabular-nums",
                    dense && "text-xs",
                    c.className,
                    sort?.id === c.id && "bg-surface-muted",
                  )}
                >
                  {view.cells[team.key]?.[c.id]?.text ?? "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
