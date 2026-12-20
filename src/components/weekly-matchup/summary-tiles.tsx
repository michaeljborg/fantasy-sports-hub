import { SummaryTile } from "@/components/dashboard/summary-tile";
import { PlayerStatus } from "@/components/my-teams/roster-list";
import { pointsLines } from "@/components/my-teams/season-stats";
import { ordinal } from "@/lib/fantasy/format";
import { leagueHref, profileHref } from "@/lib/my-leagues/sections";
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

/** How many days or players the Sit / Start tile lists. */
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
  const { league, matchup, details, season } = data;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MatchupTile league={league} matchup={matchup} />
      <SitStartTile data={data} href={sectionHref(slug, "roster")} />
      <WaiversTile league={league} details={details} href={sectionHref(slug, "activity")} />
      <SeasonTile league={league} season={season} teamKey={teamKey} />
    </div>
  );
}

function MatchupTile({ league, matchup }: { league: LeagueInfo; matchup: MyTeamData["matchup"] }) {
  if (!matchup) {
    return (
      <SummaryTile title="Matchup" href={leagueHref(league.leagueKey)}>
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
  const opponent = league.standings.find((r) => r.teamKey === theirs.teamKey)?.name ?? "your opponent";
  return (
    <SummaryTile title="Matchup" href={profileHref(theirs.teamKey)}>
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
      <ul className="mt-auto flex gap-1 pt-4">
        {results.map(({ category, outcome }) => (
          <li
            key={category.id}
            title={`${category.name}: ${outcome ? OUTCOMES[outcome].label : "No stats yet"}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <span className={cn("h-1.5 w-full rounded-full", outcome ? OUTCOMES[outcome].fill : "bg-surface-muted")} />
            <span className="text-[9px] font-medium text-fg-subtle">{category.label}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** How many lineup decisions are left this week. */
function SitStartTile({ data, href }: { data: MyTeamData; href: string }) {
  return (
    <SummaryTile title="Sit / Start" href={href}>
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
              <Tag>Sit {sit}</Tag>
            </>
          ),
        }))}
      />
    </>
  );
}

/** Football: starters who are hurt or have no game. */
function StartersToCheck({ data: { players, games } }: { data: MyTeamData }) {
  const starters = startersToCheck(players, games ?? null);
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
              {bye ? <Tag>Bye</Tag> : <PlayerStatus player={player} />}
            </>
          ),
        }))}
      />
    </>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="shrink-0 rounded bg-warning/18 px-1 py-px text-[10px] leading-none font-bold text-warning">
      {children}
    </span>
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

/** The team's weakest categories, or its scoring rank where Yahoo has no category totals (football). */
function SeasonTile({
  league,
  season,
  teamKey,
}: {
  league: LeagueInfo;
  season: MyTeamData["season"];
  teamKey: string;
}) {
  const ranked = (season?.categories ?? [])
    .flatMap((c) => (c.rank === undefined ? [] : [{ ...c, rank: c.rank }]))
    .sort((a, b) => b.rank - a.rank);
  const [weakest, ...rest] = ranked;
  if (weakest) {
    const next = rest.slice(0, 2).map((c) => `${c.category.label} (${ordinal(c.rank)})`);
    return (
      <SummaryTile title="Weakest category" href={leagueHref(league.leagueKey, "stats")}>
        <Big>{weakest.category.label}</Big>
        <Detail>
          {ordinal(weakest.rank)} of {weakest.of} in the league
        </Detail>
        {next.length > 0 && (
          <p className="mt-auto pt-4 text-sm">
            Then <span className="font-medium">{next.join(", ")}</span>
          </p>
        )}
      </SummaryTile>
    );
  }

  const lines = pointsLines(league, teamKey);
  const total = lines.find((l) => l.id === "pf");
  const perGame = lines.find((l) => l.id === "pf-avg");
  return (
    <SummaryTile title="Season scoring" href={leagueHref(league.leagueKey, "power-rankings")}>
      <Big>{total?.rank ? ordinal(total.rank) : "–"}</Big>
      <Detail>{total ? `of ${total.of} in points scored` : "No season stats from Yahoo yet."}</Detail>
      {perGame && (
        <p className="mt-auto pt-4 text-sm">
          <span className="font-medium tabular-nums">{perGame.value}</span> per game
        </p>
      )}
    </SummaryTile>
  );
}
