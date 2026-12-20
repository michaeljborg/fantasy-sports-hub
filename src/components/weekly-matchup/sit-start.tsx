import Link from "next/link";
import { Panel } from "@/components/dashboard/panel";
import { GROUPS, PlayerStatus } from "@/components/my-teams/roster-list";
import { Empty } from "@/components/my-teams/states";
import { sectionHref } from "@/lib/fantasy/sections";
import { dayText, pointsText, weekdayText } from "@/lib/my-teams/format";
import { groupOf } from "@/lib/my-teams/roster";
import { cn } from "@/lib/navigation";
import { gamesOf, type Game, type WeekGames } from "@/lib/schedule";
import { canStart, lineupDays, startersToCheck, startingSlots, type LineupDay } from "@/lib/weekly-matchup/lineup";
import type { BenchedDay, PastLineupData, SitStartData } from "@/lib/weekly-matchup/loaders";
import type { RosterPlayer } from "@/lib/yahoo/team";
import { DayLink } from "./day-link";
import { PlayerCell } from "./roster";

type ScheduleData = SitStartData & { games: WeekGames };

/** False when there's only a message to show. */
export const hasSchedule = (data: SitStartData): data is ScheduleData =>
  !!data.games && data.players.length > 0 && (data.league.sport === "football" || data.league.rosterSlots.length > 0);

/**
 * The Sit / Start tab around the schedule (`children`). Basketball and hockey set
 * a lineup a day, so they get the week's days and who's `benched` on each;
 * football sets one a week, so it gets the starters to replace.
 */
export function SitStartFrame({
  data,
  slug,
  benched,
  children,
}: {
  data: ScheduleData;
  slug: string;
  benched: React.ReactNode;
  children: React.ReactNode;
}) {
  const football = data.league.sport === "football";
  return (
    <div className="space-y-6">
      {!football && <WeekStrip {...data} slug={slug} />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">{children}</div>
        <div>{football ? <StartersToCheck {...data} /> : benched}</div>
      </div>
    </div>
  );
}

/**
 * Where a day opens: past days the lineup you had, today the current one. Days to
 * come have nothing to look back at yet.
 */
function dayHref(slug: string, day: string, today: string) {
  const week = sectionHref(slug, "sit-start");
  return day < today ? `${week}/${day}` : day === today ? week : undefined;
}

/** The schedule with your current lineup, or why there isn't one. */
export function CurrentSchedule({ data, slug }: { data: SitStartData; slug: string }) {
  if (hasSchedule(data)) {
    return (
      <GameGrid
        players={data.players}
        games={data.games}
        day={data.today}
        today={data.today}
        slug={slug}
      />
    );
  }
  if (!data.players.length) return <Empty title="No players yet">Lineup decisions show up here after the draft.</Empty>;
  // Injuries don't need the schedule.
  if (data.league.sport === "football") return <StartersToCheck {...data} />;
  if (data.games === null) {
    return <Empty title="No matchup this week">Lineup decisions show up here in weeks you play.</Empty>;
  }
  return <Empty title="Couldn't load the game schedule">Try again in a few minutes.</Empty>;
}

/** The schedule with the lineup you had on a past day. */
export function PastSchedule({
  data: { players, games, day, today },
  slug,
}: {
  data: PastLineupData;
  slug: string;
}) {
  if (!players.length) return <Empty title="No players that day">Your roster was empty on {dayText(day)}.</Empty>;
  return (
    <GameGrid
      players={players}
      games={games}
      day={day}
      today={today}
      slug={slug}
    />
  );
}

export function WarningTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="shrink-0 rounded bg-warning/18 px-1 py-px text-[10px] leading-none font-bold text-warning">
      {children}
    </span>
  );
}

// Basketball and hockey ------------------------------------------------------

/** The days someone with a game is on your bench, and who. */
export function BenchedPanel({ days }: { days: BenchedDay[] }) {
  const shown = days.filter((d) => !d.players || d.players.length);
  return (
    <Panel title="Benched">
      {shown.length ? (
        <ul className="-mx-5 overflow-hidden border-y border-border-strong text-sm sm:mx-0 sm:rounded-xl sm:border-x">
          {shown.map(({ day, players }) => (
            <li key={day} className="border-t border-border-strong first:border-t-0">
              <h3 className="bg-fg/10 px-5 py-1.5 text-xs font-semibold sm:px-3">
                {weekdayText(day)} {Number(day.slice(8))}
              </h3>
              {players ? (
                <ul>
                  {players.map(({ player, game }) => (
                    <li
                      key={player.playerKey}
                      className="flex items-center gap-3 border-t border-border-strong px-5 py-1.5 sm:px-3"
                    >
                      <PlayerCell player={player} width="min-w-0 flex-1" />
                      {game && <span className="font-display text-base font-semibold">{gameText(game)}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="border-t border-border-strong px-5 py-2.5 text-fg-muted sm:px-3">
                  Couldn&apos;t load this day&apos;s lineup.
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">Nobody on your bench has a game this week.</p>
      )}
    </Panel>
  );
}

/**
 * The week at a glance: players with a game vs. starting slots, per day. Past
 * days are counted with today's roster, and link to the lineup you had.
 */
function WeekStrip({ league, players, games, today, slug }: ScheduleData & { slug: string }) {
  const slots = startingSlots(league.rosterSlots).length;
  return (
    <Panel title={`Week ${league.currentWeek}`}>
      <ol className="-mx-5 grid grid-cols-7 overflow-hidden border-y border-fg/35 text-center sm:mx-0 sm:rounded-xl sm:border-x">
        {lineupDays(players, league.rosterSlots, games).map((d) => {
          const href = dayHref(slug, d.day, today);
          return (
            <li key={d.day} className="relative border-r border-fg/35 last:border-r-0">
              {d.sit > 0 && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1 left-1 size-1 rounded-full bg-danger sm:top-2 sm:left-2 sm:size-1.5"
                />
              )}
              <DayLink day={d.day} isToday={d.day === today} href={href}>
                <div
                  className={cn(
                    "space-y-1 py-2 transition-colors group-data-open:bg-fg/10",
                    href && "group-hover:not-group-data-open:bg-surface-muted",
                  )}
                >
                  <p className={cn("text-xs", d.day === today ? "font-semibold" : "font-medium text-fg-muted")}>
                    {d.day === today ? (
                      <>
                        <span className="max-sm:hidden">Today</span>
                        <span className="sm:hidden">{weekdayText(d.day)}</span>
                      </>
                    ) : (
                      weekdayText(d.day)
                    )}{" "}
                    {Number(d.day.slice(8))}
                  </p>
                  {/* Phones are too narrow for both on one line. */}
                  <div className="flex flex-col items-center justify-center gap-1 text-xs tabular-nums md:flex-row md:gap-1.5">
                    <span className="text-fg-muted">
                      {d.playing}/{slots}
                    </span>
                    <DayCall day={d} />
                  </div>
                </div>
              </DayLink>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function DayCall({ day: { sit, open } }: { day: LineupDay }) {
  if (sit) return <span className="whitespace-nowrap">Sit {sit}</span>;
  if (open) return <span className="whitespace-nowrap text-fg-muted">{open} open</span>;
  return <span className="text-success">Full</span>;
}

// Football -------------------------------------------------------------------

function StartersToCheck({ players, games, today }: SitStartData) {
  const starters = startersToCheck(players, games ?? null, today);
  return (
    <Panel
      title="Starters to check"
      description={
        games
          ? "Starters who are hurt or on bye and haven't played yet, and who could fill in."
          : "Starters who are hurt, and who could fill in. The game schedule couldn't be loaded, so byes aren't checked."
      }
    >
      {starters.length ? (
        <ul className="grid grid-cols-1 gap-3 text-sm">
          {starters.map(({ player, bye, options }) => (
            <li key={player.playerKey} className="rounded-xl p-4 ring-1 ring-border ring-inset">
              <p className="flex items-center gap-2">
                <span className="text-xs font-semibold text-fg-muted">{player.slot}</span>
                <span className="truncate font-medium">{player.name}</span>
                {bye && <WarningTag>Bye</WarningTag>}
                <PlayerStatus player={player} />
              </p>
              {options.length ? (
                <>
                  <p className="mt-3 text-xs text-fg-subtle">On your bench, by season points</p>
                  <ul className="mt-1 space-y-1">
                    {options.map((p) => (
                      <li key={p.playerKey} className="flex items-center gap-2">
                        <span className="truncate">{p.name}</span>
                        <PlayerStatus player={p} />
                        <span className="ml-auto text-fg-muted tabular-nums">
                          {p.points === undefined ? "–" : pointsText(p.points)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-3 text-fg-muted">Nobody on your bench can fill this slot.</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">
          {games ? "Nothing to change. No remaining starter is hurt or on bye." : "No starters are hurt."}
        </p>
      )}
    </Panel>
  );
}

// Both -----------------------------------------------------------------------

/**
 * Who plays whom, when: a ruled grid with striped rows. The player column stays
 * put while the days scroll sideways.
 */
function GameGrid({
  players,
  games,
  day: shownDay,
  today,
  slug,
}: {
  players: RosterPlayer[];
  games: WeekGames;
  /** The day the lineup is from, highlighted */
  day: string;
  today: string;
  slug: string;
}) {
  const football = games.sport === "football";
  const gamesByPlayer = new Map(players.map((p) => [p.playerKey, gamesOf(games, p.proTeam)]));
  // Football plays on a few days a week, so leave out the empty ones.
  const played = new Set([...gamesByPlayer.values()].flat().map((g) => g.day));
  const days = games.days.map((day, i) => ({ day, i })).filter(({ i }) => !football || played.has(i));
  const columns = days.length + (football ? 0 : 1);

  return (
    <Panel title="Schedule">
      <div className="-mx-5 overflow-x-auto border-y border-border-strong sm:mx-0 sm:rounded-xl sm:border-x">
        {/* Separate borders, because collapsed ones don't move with the sticky column. */}
        <table
          className="w-full table-fixed border-separate border-spacing-0 text-sm"
          style={{ minWidth: 192 + columns * 48 }}
        >
          <thead>
            <tr className="bg-surface text-xs text-fg-muted">
              <th scope="col" className={cn(playerCell, "text-left font-medium")}>
                Player
              </th>
              {days.map(({ day }) => {
                const shown = day === shownDay;
                // Football has one lineup a week, so its days don't open.
                const href = football ? undefined : dayHref(slug, day, today);
                const label = (
                  <>
                    {weekdayText(day)}
                    <span className="block font-display text-lg leading-none font-bold">{Number(day.slice(8))}</span>
                  </>
                );
                return (
                  <th
                    key={day}
                    scope="col"
                    aria-current={shown ? "date" : undefined}
                    className={cn(
                      "border-r border-border-strong p-0 font-medium last:border-r-0",
                      shown && "bg-brand text-brand-fg",
                    )}
                  >
                    {href && !shown ? (
                      <Link
                        href={href}
                        scroll={false}
                        title={day === today ? "Your current lineup" : `Your lineup on ${dayText(day)}`}
                        className="block py-2 -outline-offset-2 transition-colors hover:bg-surface-muted hover:text-fg"
                      >
                        {label}
                      </Link>
                    ) : (
                      <span className="block py-2">{label}</span>
                    )}
                  </th>
                );
              })}
              {!football && (
                <th scope="col" className="font-medium">
                  Games
                </th>
              )}
            </tr>
          </thead>
          {GROUPS.map((group) => {
            const rows = players.filter((p) => groupOf(p.slot) === group.id);
            if (!rows.length) return null;
            return (
              <tbody key={group.id}>
                <tr>
                  <th
                    colSpan={columns + 1}
                    scope="colgroup"
                    className="border-t border-border-strong bg-fg/10 px-5 py-1.5 text-left text-xs font-semibold sm:px-3"
                  >
                    {group.title}
                  </th>
                </tr>
                {rows.map((p) => {
                  const list = gamesByPlayer.get(p.playerKey) ?? [];
                  return (
                    <tr key={p.playerKey} className="bg-surface odd:bg-surface-muted">
                      <th scope="row" className={cn(playerCell, "border-t py-1.5 text-left font-normal")}>
                        <PlayerCell player={p} />
                      </th>
                      {football && !list.length ? (
                        <td colSpan={days.length} className="border-t border-border-strong text-center text-fg-muted">
                          Bye
                        </td>
                      ) : (
                        days.map(({ day, i }) => (
                          <GameCell key={day} game={list.find((g) => g.day === i)} out={!canStart(p)} />
                        ))
                      )}
                      {!football && (
                        <td className="border-t border-border-strong text-center font-medium tabular-nums">{list.length}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            );
          })}
        </table>
      </div>
    </Panel>
  );
}

/** The sticky first column. It takes the row's background, so the days slide under it. */
const playerCell = "sticky left-0 z-10 w-48 border-r border-border-strong bg-inherit pr-2 pl-5 sm:w-64 sm:pl-3";

const gameText = (game: Game) => `${game.home ? "" : "@"}${game.opponent}`;

function GameCell({ game, out }: { game?: Game; out: boolean }) {
  return (
    <td
      className={cn(
        "border-t border-r border-border-strong text-center font-display text-base font-semibold last:border-r-0",
        out && "text-fg-subtle line-through",
      )}
    >
      {game && gameText(game)}
    </td>
  );
}
