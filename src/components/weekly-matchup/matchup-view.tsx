import Link from "next/link";
import { Suspense } from "react";
import { CategoryBar } from "@/components/dashboard/category-bar";
import { OutcomeBadge, outcomeStyles } from "@/components/dashboard/outcome";
import { Panel, PanelGroup } from "@/components/dashboard/panel";
import { profileHref } from "@/lib/my-leagues/sections";
import { pointsText, recordText } from "@/lib/my-teams/format";
import { cn, NAV_FORWARD } from "@/lib/navigation";
import { canProject, type MatchupData } from "@/lib/weekly-matchup/loaders";
import { compareCategories, type CategoryResult, type Closeness } from "@/lib/weekly-matchup/matchup";
import { scoresPoints, type StandingRow } from "@/lib/yahoo/team";
import { PredictionSkeleton } from "./advanced-prediction";
import { LivePrediction, LiveTotals } from "./live-prediction";

const groups: { outcome: Closeness; title: string }[] = [
  { outcome: "winning", title: "Winning" },
  { outcome: "close", title: "Close" },
  { outcome: "losing", title: "Losing" },
];

/**
 * The Live Matchup tab: the score, where it's heading (basketball), each category
 * (category leagues), and the games left.
 */
export function MatchupView({ data }: { data: MatchupData }) {
  const { league, matchup, final, gamesLeft } = data;
  const points = scoresPoints(league);
  const results = points ? [] : compareCategories(league.categories, matchup);
  const close = results.filter((r) => r.outcome === "close" && r.counted);

  const gamesPanel = !final && (
    <Panel title="Games left">
      {gamesLeft ? (
        <GamesLeft {...gamesLeft} />
      ) : (
        <p className="text-sm text-fg-muted">Couldn&apos;t load the rosters or the game schedule.</p>
      )}
    </Panel>
  );
  const scoreboard = points ? (
    gamesPanel
  ) : (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
      <PanelGroup className="lg:col-span-2">
        <Categories results={results} />
      </PanelGroup>
      <PanelGroup>
        {!final && close.length > 0 && <FlipWatch close={close} />}
        {gamesPanel}
      </PanelGroup>
    </div>
  );

  // A final score has nothing left to predict. These load on their own, so they don't hold up the score.
  const live = !final && canProject(league) && { teamKey: matchup.mine.teamKey, leagueKey: league.leagueKey };

  return (
    <div className="space-y-6">
      <ScoreHeader data={data} results={results} points={points} />
      {live && (
        <Suspense fallback={<PredictionSkeleton title="Live prediction" />}>
          <LivePrediction {...live} />
        </Suspense>
      )}
      {scoreboard}
      {live && (
        <Suspense>
          <LiveTotals {...live} />
        </Suspense>
      )}
    </div>
  );
}

function ScoreHeader({
  data: { league, matchup, final, day, gamesLeft },
  results,
  points,
}: {
  data: MatchupData;
  results: CategoryResult[];
  points: boolean;
}) {
  const { mine, theirs } = matchup;
  const count = (lead: number) => results.filter((r) => r.counted && r.lead === lead).length;
  const score = points ? [mine.points ?? 0, theirs.points ?? 0].map(pointsText) : [count(1), count(-1), count(0)];
  const teamOf = (teamKey: string) => league.standings.find((r) => r.teamKey === teamKey);
  const [me, opponent] = [teamOf(mine.teamKey), teamOf(theirs.teamKey)];
  const names = [me?.name ?? "Your team", opponent?.name ?? "Your opponent"];
  // Both names get the size that fits the longest word of either.
  const longestWord = Math.max(1, ...names.flatMap((name) => name.split(/\s+/)).map(wordWidth));
  // Points with decimals leave phones little room for the names.
  const longScore = score.join("").length > 10;
  return (
    <section
      style={{ "--longest-word": longestWord } as React.CSSProperties}
      className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-card border border-border bg-surface p-4 text-center shadow-card sm:grid-cols-[1fr_auto_1fr] sm:gap-6 sm:p-8"
    >
      <TeamSide name={names[0]} team={me} gamesLeft={final ? undefined : gamesLeft?.mine} />
      <div>
        <p
          className={cn(
            "font-display leading-none font-extrabold whitespace-nowrap tabular-nums",
            points ? cn(longScore ? "text-xl" : "text-2xl", "sm:text-6xl") : "text-[2.5rem] sm:text-8xl",
          )}
        >
          {score.map((n, i) => (
            <span key={i}>
              {i > 0 && <span className="text-fg-subtle">{points ? " – " : "-"}</span>}
              {n}
            </span>
          ))}
        </p>
        <p className="mt-1 text-xs text-fg-muted sm:mt-2 sm:text-sm">
          {final ? "Final" : day ? `Day ${day.number} of ${day.of}` : `Week ${league.currentWeek}`}
        </p>
      </div>
      <TeamSide
        name={names[1]}
        team={opponent}
        gamesLeft={final ? undefined : gamesLeft?.theirs}
        opponentKey={theirs.teamKey}
      />
    </section>
  );
}

/** About how wide a word is in the uppercase display font, in ems. Rounded up a little, so the word always fits. */
const wordWidth = (word: string) =>
  [...word.toUpperCase()].reduce((sum, c) => sum + (/[I1.,'!|-]/.test(c) ? 0.32 : /[MW]/.test(c) ? 0.72 : 0.52), 0);

/** One team. On phones, names shrink so no word breaks (`--longest-word`), down to 11px. */
function TeamSide({
  name,
  team,
  gamesLeft,
  opponentKey,
}: {
  name: string;
  team?: StandingRow;
  gamesLeft?: number;
  /** The opponent's team key, which links to their profile. Leave out for your own team. */
  opponentKey?: string;
}) {
  const you = !opponentKey;
  return (
    <div className={cn("min-w-0 max-sm:@container max-sm:self-start", you ? "text-left" : "text-right")}>
      <p className="text-xs text-fg-muted sm:text-sm">{you ? "You" : "Opponent"}</p>
      <p className="mt-1 font-display text-[length:clamp(0.6875rem,100cqw/var(--longest-word),1rem)] leading-tight font-bold wrap-break-word uppercase sm:text-3xl">
        {you ? (
          name
        ) : (
          <Link href={profileHref(opponentKey)} transitionTypes={NAV_FORWARD} className="hover:underline">
            {name}
          </Link>
        )}
      </p>
      <p
        className={cn(
          "mt-1 flex text-xs text-fg-muted max-sm:flex-col sm:gap-3 sm:text-sm",
          you ? "sm:justify-start" : "sm:justify-end",
        )}
      >
        {team?.record && <span className="font-mono tabular-nums">{recordText(team.record)}</span>}
        {gamesLeft !== undefined && (
          <span>
            {gamesLeft} {gamesLeft === 1 ? "game" : "games"} left
          </span>
        )}
      </p>
    </div>
  );
}

function leadText({ lead, gap, counted }: CategoryResult) {
  if (!counted) return "Pending";
  if (lead === 0) return "Tied";
  return `${lead > 0 ? "Up" : "Down"} ${gap}`;
}

function Categories({ results }: { results: CategoryResult[] }) {
  const shown = groups
    .map((g) => ({ ...g, results: results.filter((r) => r.outcome === g.outcome) }))
    .filter((g) => g.results.length);
  // Stagger the bar fill top to bottom across all groups.
  const order = new Map(shown.flatMap((g) => g.results).map((r, i) => [r.category.id, i]));
  return shown.map((g) => (
    <Panel key={g.outcome} title={`${g.title} (${g.results.length})`}>
      <ul className="divide-y divide-border">
        {g.results.map((r) => (
          <li
            key={r.category.id}
            title={r.category.name}
            className="grid grid-cols-[3.5rem_3.5rem_1fr_3.5rem] items-center gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[4.5rem_4rem_1fr_4rem_5.5rem]"
          >
            <span>
              <span className="block font-display text-xl leading-none font-bold">{r.category.label}</span>
              <span className={cn("text-xs font-medium", outcomeStyles[r.outcome].text)}>{leadText(r)}</span>
            </span>
            <span className="text-right font-mono text-sm font-semibold tabular-nums">{r.mine}</span>
            <CategoryBar outcome={r.outcome} share={r.share} animate delay={order.get(r.category.id)! * 60} />
            <span className="font-mono text-sm text-fg-muted tabular-nums">{r.theirs}</span>
            <OutcomeBadge outcome={r.outcome} className="justify-self-end max-sm:hidden" />
          </li>
        ))}
      </ul>
    </Panel>
  ));
}

function FlipWatch({ close }: { close: CategoryResult[] }) {
  return (
    <Panel title="Flip watch">
      <p className="text-sm text-fg-muted">Close categories and what it takes to swing them.</p>
      <ul className="mt-4 grid gap-3">
        {close.map((r) => (
          <li key={r.category.id} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-display text-lg font-bold">{r.category.label}</span>
            <span className="text-right text-fg-muted">
              {r.lead === 0 ? "Tied" : r.lead > 0 ? `Protect a ${r.gap} lead` : `Need ${r.gap} to tie`}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function GamesLeft({ mine, theirs }: { mine: number; theirs: number }) {
  const max = Math.max(mine, theirs, 1);
  return (
    <div className="grid gap-3">
      {[
        { label: "You", n: mine, tone: "bg-(--accent)" },
        { label: "Opponent", n: theirs, tone: "bg-fg-subtle" },
      ].map((x) => (
        <div key={x.label} className="grid grid-cols-[5rem_1fr_2rem] items-center gap-3 text-sm">
          <span className="text-fg-muted">{x.label}</span>
          <span className="h-2.5 bg-surface-muted">
            <span className={cn("block h-full", x.tone)} style={{ width: `${(x.n / max) * 100}%` }} />
          </span>
          <span className="text-right font-mono tabular-nums">{x.n}</span>
        </div>
      ))}
    </div>
  );
}
