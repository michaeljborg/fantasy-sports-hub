import { outcomeStyles } from "@/components/dashboard/outcome";
import { FIRST_CELL, LAST_CELL, Panel, PanelGroup } from "@/components/dashboard/panel";
import { recordText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import type { Closeness } from "@/lib/weekly-matchup/matchup";
import { predict, type CategoryCall } from "@/lib/weekly-matchup/prediction";
import type { Record3 } from "@/lib/yahoo/team";

const groups: { outcome: Closeness; title: string }[] = [
  { outcome: "winning", title: "Likely wins" },
  { outcome: "close", title: "Toss-ups" },
  { outcome: "losing", title: "Likely losses" },
];

const outcomeOf = ({ lead, tossUp }: CategoryCall): Closeness => (tossUp ? "close" : lead > 0 ? "winning" : "losing");

/** A prediction: the worst, predicted and best score, then every category. Used by the basic, advanced and live ones. */
export function Prediction({
  title,
  description,
  unit,
  calls,
}: {
  title: string;
  description?: string;
  /** What the numbers cover, e.g. "Per week" */
  unit: string;
  calls: CategoryCall[];
}) {
  const { predicted, worst, best } = predict(calls);
  return (
    <>
      <Panel title={title} description={description}>
        <dl className="grid grid-cols-3 gap-2 text-center sm:gap-4">
          <Score label="Worst case" record={worst} />
          <Score label="Predicted" record={predicted} main />
          <Score label="Best case" record={best} />
        </dl>
      </Panel>
      <PanelGroup className="lg:grid-cols-3">
        {groups.map((g) => (
          <CallsPanel
            key={g.outcome}
            title={g.title}
            unit={unit}
            calls={calls.filter((c) => outcomeOf(c) === g.outcome)}
          />
        ))}
      </PanelGroup>
    </>
  );
}

function Score({ label, record, main }: { label: string; record: Record3; main?: boolean }) {
  const outcome = record.w > record.l ? "winning" : record.w < record.l ? "losing" : "close";
  return (
    <div className={cn("flex flex-col justify-center px-2 py-4", main && "bg-surface-muted")}>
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

/** Both teams' numbers, with the better one in bold. */
function CallsPanel({ title, unit, calls }: { title: string; unit: string; calls: CategoryCall[] }) {
  return (
    <Panel title={`${title} (${calls.length})`} flush>
      {calls.length ? (
        <table className="w-full table-fixed text-sm tabular-nums">
          <thead>
            <tr className="border-b border-border-strong text-xs text-fg-subtle">
              <th scope="col" className={cn("py-2 text-left font-medium", FIRST_CELL)}>{unit}</th>
              <th scope="col" className="py-2 text-right font-medium">You</th>
              <th scope="col" className={cn("py-2 text-right font-medium", LAST_CELL)}>Opponent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-strong">
            {calls.map((c) => (
              <tr key={c.category.id}>
                <th
                  scope="row"
                  title={c.category.name}
                  className={cn("py-2 text-left font-display text-lg leading-none font-bold", FIRST_CELL)}
                >
                  {c.category.label}
                </th>
                <Average value={c.mine} better={c.lead > 0} />
                <Average value={c.theirs} better={c.lead < 0} last />
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="px-5 py-4 text-sm text-fg-muted sm:px-6">None</p>
      )}
    </Panel>
  );
}

function Average({ value, better, last }: { value: string; better: boolean; last?: boolean }) {
  return (
    <td className={cn("py-2 text-right", better ? "font-semibold" : "text-fg-muted", last && LAST_CELL)}>
      {value}
      {better && <span className="sr-only"> (better)</span>}
    </td>
  );
}
