import { PanelGroup } from "@/components/dashboard/panel";
import { SummaryTile } from "@/components/dashboard/summary-tile";
import { PlayerStatus } from "@/components/my-teams/roster-list";
import { ordinal } from "@/lib/fantasy/format";
import { sectionHref as matchupHref } from "@/lib/fantasy/sections";
import { leagueHref } from "@/lib/my-leagues/sections";
import { dayText, pointsText, weekdayText } from "@/lib/my-teams/format";
import { sectionHref } from "@/lib/my-teams/sections";
import { cn } from "@/lib/navigation";
import type { MyTeamData } from "@/lib/weekly-matchup/loaders";
import { decisionDays, startersToCheck } from "@/lib/weekly-matchup/lineup";
import { categoryOutcomes, type Matchup, type Outcome } from "@/lib/weekly-matchup/matchup";
import {
  isHeadToHead,
  scoresPoints,
  type LeagueInfo,
  type StatCategory,
  type TeamDetails,
} from "@/lib/yahoo/team";
import { compareSeasons } from "./matchup-preview";
import { WarningTag } from "./sit-start";

/** How many days or players the Schedule tile lists. */
const MAX_ROWS = 3;

const OUTCOMES: Record<Outcome, { label: string; fill: string }> = {
  winning: { label: "Winning", fill: "bg-success" },
  tied: { label: "Tied", fill: "bg-warning" },
  losing: { label: "Losing", fill: "bg-danger" },
};

function Big({ children }: { children: React.ReactNode }) {
  return <p className="font-display text-5xl leading-none font-extrabold tabular-nums">{children}</p>;
}

function Detail({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 text-sm text-fg-muted">{children}</p>;
}

/** The week at a glance. Each tile opens the page with the details. */
export function SummaryTiles({ data, teamKey, slug }: { data: MyTeamData; teamKey: string; slug: string }) {
  const { league, matchup, details } = data;
  return (
    <PanelGroup className="sm:grid-cols-2 lg:grid-cols-4">
      <MatchupTile league={league} matchup={matchup} href={matchupHref(slug, "matchup")} />
      <SitStartTile data={data} href={matchupHref(slug, "sit-start")} />
      <WaiversTile league={league} details={details} href={sectionHref(slug, "activity")} />
      <PreviewTile data={data} teamKey={teamKey} href={matchupHref(slug, "matchup-preview")} />
    </PanelGroup>
  );
}

const opponentName = (league: LeagueInfo, teamKey: string) =>
  league.standings.find((r) => r.teamKey === teamKey)?.name ?? "your opponent";

function MatchupTile({
  league,
  matchup,
  href,
}: {
  league: LeagueInfo;
  matchup: MyTeamData["matchup"];
  href: string;
}) {
  if (!matchup) {
    return (
      <SummaryTile title="Live Matchup" href={leagueHref(league.leagueKey)}>
        <Big>–</Big>
        <Detail>
          {matchup === undefined
            ? "Couldn't load this week's score from Yahoo."
            : isHeadToHead(league)
              ? "No opponent this week."
              : "This league has no weekly matchups."}
        </Detail>
      </SummaryTile>
    );
  }

  const { mine, theirs } = matchup;
  const opponent = opponentName(league, theirs.teamKey);
  return (
    <SummaryTile title="Live Matchup" href={href}>
      {scoresPoints(league) ? (
        <PointsScore mine={mine.points ?? 0} theirs={theirs.points ?? 0} opponent={opponent} />
      ) : (
        <CategoryScore categories={league.categories} matchup={matchup} opponent={opponent} />
      )}
    </SummaryTile>
  );
}

function PointsScore({ mine, theirs, opponent }: { mine: number; theirs: number; opponent: string }) {
  const lead = Math.round((mine - theirs) * 100) / 100;
  const tone = lead > 0 ? "text-success" : lead < 0 ? "text-danger" : "text-fg-muted";
  return (
    <>
      <p className="font-display text-4xl leading-none font-extrabold whitespace-nowrap tabular-nums">
        {pointsText(mine)}
        <span className="text-fg-subtle"> – </span>
        {pointsText(theirs)}
      </p>
      <p className="mt-1 truncate text-sm text-fg-muted">vs {opponent}</p>
      <p className={cn("mt-auto pt-4 text-sm font-medium", tone)}>
        {lead === 0 ? "Tied" : `${lead > 0 ? "Up" : "Down"} ${pointsText(Math.abs(lead))}`}
      </p>
    </>
  );
}

function CategoryScore({
  categories,
  matchup,
  opponent,
}: {
  categories: StatCategory[];
  matchup: Matchup;
  opponent: string;
}) {
  const results = categoryOutcomes(categories, matchup);
  const count = (outcome: Outcome) => results.filter((r) => r.outcome === outcome).length;
  return (
    <>
      <Big>
        {count("winning")}-{count("losing")}-{count("tied")}
      </Big>
      <p className="mt-1 truncate text-sm text-fg-muted">vs {opponent}</p>
      <CategoryBars
        bars={results.map(({ category, outcome }) => ({
          id: category.id,
          label: category.label,
          title: `${category.name}: ${outcome ? OUTCOMES[outcome].label : "No stats yet"}`,
          outcome,
        }))}
      />
    </>
  );
}

/** A colored bar per category: who's ahead in it. */
function CategoryBars({ bars }: { bars: { id: string; label: string; title: string; outcome?: Outcome }[] }) {
  return (
    <ul className="mt-auto flex gap-1 pt-4">
      {bars.map(({ id, label, title, outcome }) => (
        <li key={id} title={title} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span className={cn("h-1.5 w-full", outcome ? OUTCOMES[outcome].fill : "bg-surface-muted")} />
          <span className="text-[9px] font-medium text-fg-subtle">{label}</span>
        </li>
      ))}
    </ul>
  );
}

/** How many lineup decisions are left this week. */
function SitStartTile({ data, href }: { data: MyTeamData; href: string }) {
  return (
    <SummaryTile title="Schedule" href={href}>
      {data.league.sport === "football" ? <StartersToCheck data={data} /> : <DecisionDays data={data} />}
    </SummaryTile>
  );
}

/** Basketball and hockey: the days when someone with a game has to sit. */
function DecisionDays({ data: { league, players, games, today } }: { data: MyTeamData }) {
  if (!games || !league.rosterSlots.length) {
    return (
      <>
        <Big>–</Big>
        <Detail>{games === null ? "No matchup this week." : "Couldn't load the game schedule."}</Detail>
      </>
    );
  }
  const days = decisionDays(players, league.rosterSlots, games, today);
  return (
    <>
      <Big>{days.length}</Big>
      <Detail>
        {days.length
          ? `${days.length === 1 ? "day" : "days"} with more players than slots`
          : "Everyone with a game fits in your lineup for the rest of the week."}
      </Detail>
      <TileRows
        rows={days.map(({ day, sit }) => ({
          key: day,
          content: (
            <>
              <span>
                {weekdayText(day)}, {dayText(day)}
              </span>
              <WarningTag>Sit {sit}</WarningTag>
            </>
          ),
        }))}
      />
    </>
  );
}

/** Football: starters who are hurt or have no game. */
function StartersToCheck({ data: { players, games, today } }: { data: MyTeamData }) {
  const starters = startersToCheck(players, games ?? null, today);
  return (
    <>
      <Big>{starters.length}</Big>
      <Detail>
        {starters.length
          ? `${starters.length === 1 ? "starter" : "starters"} hurt or on bye`
          : "No starters are hurt or on bye."}
      </Detail>
      <TileRows
        rows={starters.map(({ player, bye }) => ({
          key: player.playerKey,
          content: (
            <>
              <span className="truncate">{player.name}</span>
              {bye ? <WarningTag>Bye</WarningTag> : <PlayerStatus player={player} />}
            </>
          ),
        }))}
      />
    </>
  );
}

function TileRows({ rows }: { rows: { key: string; content: React.ReactNode }[] }) {
  if (!rows.length) return null;
  const more = rows.length - MAX_ROWS;
  return (
    <ul className="mt-auto space-y-1 pt-3 text-sm">
      {rows.slice(0, MAX_ROWS).map((r) => (
        <li key={r.key} className="flex items-center gap-1.5">
          {r.content}
        </li>
      ))}
      {more > 0 && <li className="text-fg-muted">and {more} more</li>}
    </ul>
  );
}

function WaiversTile({ league, details, href }: { league: LeagueInfo; details: TeamDetails | null; href: string }) {
  const faab = league.settings.usesFaab ? details?.faabBalance : undefined;
  const priority = details?.waiverPriority;
  const adds = details?.rosterAdds;
  return (
    <SummaryTile title="Waivers" href={href}>
      <Big>{faab !== undefined ? `$${faab}` : priority ? ordinal(priority) : "–"}</Big>
      <Detail>{faab !== undefined ? "FAAB left" : priority ? "Waiver priority" : "No waiver details from Yahoo."}</Detail>
      {adds && (
        <p className="mt-auto pt-4 text-sm">
          {adds.value} {adds.value === 1 ? "add" : "adds"} {adds.coverage === "week" ? "this week" : "this period"}
        </p>
      )}
    </SummaryTile>
  );
}

/** Both teams' season ranks: who's better in each category, or in points scored in points leagues. */
function PreviewTile({ data, teamKey, href }: { data: MyTeamData; teamKey: string; href: string }) {
  const { league, matchup, season, theirSeason } = data;
  if (!matchup) {
    return (
      <SummaryTile title="Matchup Preview" href={href}>
        <Big>–</Big>
        <Detail>{matchup === undefined ? "Couldn't load this week's opponent from Yahoo." : "No opponent this week."}</Detail>
      </SummaryTile>
    );
  }

  const opponentKey = matchup.theirs.teamKey;
  const { points, categories } = compareSeasons(league, { mine: season, theirs: theirSeason }, teamKey, opponentKey);
  const scored = points.find((r) => r.id === "pf");
  const perGame = points.find((r) => r.id === "pf-avg");
  const opponent = opponentName(league, opponentKey);

  if (scored) {
    return (
      <SummaryTile title="Matchup Preview" href={href}>
        <p className="font-display text-4xl leading-none font-extrabold whitespace-nowrap tabular-nums">
          {ordinal(scored.mine.rank)}
          <span className="text-fg-subtle"> – </span>
          {ordinal(scored.theirs.rank)}
        </p>
        <Detail>in season points, vs {opponent}</Detail>
        {perGame && (
          <p className="mt-auto pt-4 text-sm tabular-nums">
            <span className="font-medium">
              {perGame.mine.value} – {perGame.theirs.value}
            </span>{" "}
            per game
          </p>
        )}
      </SummaryTile>
    );
  }

  if (!categories.length) {
    return (
      <SummaryTile title="Matchup Preview" href={href}>
        <Big>–</Big>
        <Detail>vs {opponent}. No season stats to compare yet.</Detail>
      </SummaryTile>
    );
  }

  const better = categories.filter((r) => r.mine.rank < r.theirs.rank).length;
  const worse = categories.filter((r) => r.mine.rank > r.theirs.rank).length;
  return (
    <SummaryTile title="Matchup Preview" href={href}>
      <Big>
        {better}-{worse}-{categories.length - better - worse}
      </Big>
      <Detail>by season category rank, vs {opponent}</Detail>
      <CategoryBars
        bars={categories.map(({ id, label, name, mine, theirs }) => ({
          id,
          label,
          title: `${name}: you ${ordinal(mine.rank)}, ${opponent} ${ordinal(theirs.rank)}`,
          outcome: mine.rank < theirs.rank ? "winning" : mine.rank > theirs.rank ? "losing" : "tied",
        }))}
      />
    </SummaryTile>
  );
}
