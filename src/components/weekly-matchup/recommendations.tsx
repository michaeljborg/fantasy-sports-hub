import { Panel } from "@/components/dashboard/panel";
import { pctText, recordText, weekdayText } from "@/lib/my-teams/format";
import { cn } from "@/lib/navigation";
import type { ProjectedCategory } from "@/lib/weekly-matchup/advanced-prediction";
import { predict } from "@/lib/weekly-matchup/prediction";
import type { Effect, Recommendation, Recommendations } from "@/lib/weekly-matchup/recommendations";
import { PlayerCell } from "./roster";

/** Benched players to start this week, and who to sit for them (docs/RECOMMENDATIONS.md). */
export function RecommendationsPanel({
  now,
  recommendations: { swaps, after },
}: {
  /** The matchup with your lineups as they are */
  now: ProjectedCategory[];
  recommendations: Recommendations;
}) {
  const days = [...new Set(swaps.map((s) => s.day))];
  return (
    <Panel title="Recommendations">
      {swaps.length ? (
        <>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <Score label="Predicted now" calls={now} />
            <Score label="With these changes" calls={after} />
          </dl>
          <ul className="-mx-5 mt-4 overflow-hidden border-y border-border-strong text-sm sm:mx-0 sm:rounded-xl sm:border-x">
            {days.map((day) => (
              <li key={day} className="border-t border-border-strong first:border-t-0">
                <h3 className="bg-fg/10 px-5 py-1.5 text-xs font-semibold sm:px-3">
                  {weekdayText(day)} {Number(day.slice(8))}
                </h3>
                <ul>
                  {swaps
                    .filter((s) => s.day === day)
                    .map((swap) => (
                      <Swap key={swap.start.playerKey} swap={swap} />
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-sm text-fg-muted">No changes. Nobody on your bench would help more than your starters.</p>
      )}
    </Panel>
  );
}

function Score({ label, calls }: { label: string; calls: ProjectedCategory[] }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="font-display text-xl font-bold tabular-nums">{recordText(predict(calls).predicted)}</dd>
    </div>
  );
}

function Swap({ swap: { start, sit, idle, shuffle, effects } }: { swap: Recommendation }) {
  return (
    <li className="grid grid-cols-1 gap-x-4 gap-y-2 border-t border-border-strong px-5 py-3 sm:px-3 md:grid-cols-[1fr_1fr_1.3fr] md:items-center">
      <Side label="Start" tone="text-success">
        <PlayerCell player={start} width="min-w-0 flex-1" />
      </Side>
      <Side label="Sit" tone="text-danger">
        {sit ? <PlayerCell player={sit} width="min-w-0 flex-1" /> : <span className="text-fg-muted">Nobody, a slot is open</span>}
      </Side>
      <div className="space-y-1">
        <Effects effects={effects} />
        {idle && <p className="text-xs text-fg-muted">{sit?.name} isn&apos;t playing that day.</p>}
        {shuffle && <p className="text-xs text-fg-muted">Needs another starter to change slots.</p>}
      </div>
    </li>
  );
}

function Side({ label, tone, children }: { label: string; tone: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className={cn("w-9 shrink-0 text-xs font-semibold", tone)}>{label}</span>
      {children}
    </div>
  );
}

function changeText({ change, isPercentage }: Effect) {
  const size = isPercentage ? pctText(Math.abs(change)) : Math.abs(change).toFixed(1);
  // Too small to show
  if (Number(size) === 0) return undefined;
  return `${change > 0 ? "+" : "−"}${size}`;
}

/** What the swap adds to and takes from your projected week, helpful changes first. */
function Effects({ effects }: { effects: Effect[] }) {
  const shown = effects
    .map((e) => ({ ...e, text: changeText(e) }))
    .filter((e) => e.text)
    .sort((a, b) => Number(b.helps) - Number(a.helps));
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums">
      {shown.map(({ category, text, helps }) => (
        <li key={category.id} title={category.name} className="whitespace-nowrap">
          <span className="text-fg-muted">{category.label}</span>{" "}
          <span className={cn("font-semibold", helps ? "text-success" : "text-danger")}>{text}</span>
        </li>
      ))}
    </ul>
  );
}
