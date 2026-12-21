import { outcomeStyles } from "@/components/dashboard/outcome";
import { Panel } from "@/components/dashboard/panel";
import { Empty } from "@/components/my-teams/states";
import { ThisWeekCard } from "@/components/my-teams/this-week-card";
import { recordText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import type { MatchupPreviewData } from "@/lib/weekly-matchup/loaders";
import type { Closeness } from "@/lib/weekly-matchup/matchup";
import { callCategories, predict, type CategoryCall } from "@/lib/weekly-matchup/prediction";
import { isCategoryLeague, type Record3 } from "@/lib/yahoo/team";

const groups: { outcome: Closeness; title: string }[] = [
  { outcome: "winning", title: "Likely wins" },
  { outcome: "close", title: "Toss-ups" },
  { outcome: "losing", title: "Likely losses" },
];

const outcomeOf = ({ lead, tossUp }: CategoryCall): Closeness => (tossUp ? "close" : lead > 0 ? "winning" : "losing");

/** The Matchup Analysis tab: how the week should go, from both teams' weekly averages. */
export function MatchupAnalysis({ data: { league, thisWeek, season, weeks } }: { data: MatchupPreviewData }) {
  // The tab is hidden in these leagues, but the team switcher and old links can still open it.
  if (!isCategoryLeague(league)) {
    return <Empty title="Category leagues only">This league is scored by points, so there are no categories to predict.</Empty>;
  }
  if (!weeks) return <Empty title="Too early to predict">Predictions start after the first full week.</Empty>;
  const calls = season.mine && season.theirs ? callCategories(season.mine, season.theirs, weeks) : [];
  if (!calls.length) return <Empty title="No season stats">Yahoo has no season stats to compare yet.</Empty>;

  const { predicted, worst, best } = predict(calls);
  return (
    <div className="space-y-6">
      <ThisWeekCard
        week={thisWeek}
        opponent={league.standings.find((r) => r.teamKey === thisWeek.opponent.teamKey)}
      />
      <Panel title="Basic prediction">
        <dl className="grid grid-cols-3 gap-2 text-center sm:gap-4">
          <Score label="Worst case" record={worst} />
          <Score label="Predicted" record={predicted} main />
          <Score label="Best case" record={best} />
        </dl>
      </Panel>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {groups.map((g) => (
          <CallsPanel key={g.outcome} title={g.title} calls={calls.filter((c) => outcomeOf(c) === g.outcome)} />
        ))}
      </div>
      <Empty title="Advanced prediction">Coming later.</Empty>
    </div>
  );
}

function Score({ label, record, main }: { label: string; record: Record3; main?: boolean }) {
  const outcome = record.w > record.l ? "winning" : record.w < record.l ? "losing" : "close";
  return (
    <div className={cn("flex flex-col justify-center rounded-xl px-2 py-4", main && "bg-surface-muted")}>
      <dt className="text-xs text-fg-muted sm:text-sm">{label}</dt>
      <dd>
        <span
          className={cn(
            "mt-1 block font-display leading-none font-extrabold whitespace-nowrap tabular-nums",
            main ? "text-4xl sm:text-6xl" : "text-3xl sm:text-5xl",
          )}
        >
          {recordText(record)}
        </span>
        <span className={cn("mt-2 block text-sm font-semibold", outcomeStyles[outcome].text)}>
          {{ winning: "Win", losing: "Loss", close: "Tie" }[outcome]}
        </span>
      </dd>
    </div>
  );
}

/** Both teams' weekly averages, with the better one in bold. */
function CallsPanel({ title, calls }: { title: string; calls: CategoryCall[] }) {
  return (
    <Panel title={`${title} (${calls.length})`}>
      {calls.length ? (
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border text-xs text-fg-subtle">
              <th scope="col" className="pb-2 text-left font-medium">Per week</th>
              <th scope="col" className="pb-2 text-right font-medium">You</th>
              <th scope="col" className="pb-2 text-right font-medium">Opponent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {calls.map((c) => (
              <tr key={c.category.id}>
                <th scope="row" title={c.category.name} className="py-2 text-left font-display text-lg leading-none font-bold">
                  {c.category.label}
                </th>
                <Average value={c.mine} better={c.lead > 0} />
                <Average value={c.theirs} better={c.lead < 0} />
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-fg-muted">None</p>
      )}
    </Panel>
  );
}

function Average({ value, better }: { value: string; better: boolean }) {
  return (
    <td className={cn("py-2 text-right", better ? "font-semibold" : "text-fg-muted")}>
      {value}
      {better && <span className="sr-only"> (better)</span>}
    </td>
  );
}
