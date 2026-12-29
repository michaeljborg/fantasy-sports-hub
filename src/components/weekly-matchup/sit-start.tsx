import Link from "next/link";
import { Panel, PanelGroup } from "@/components/dashboard/panel";
import { GROUPS, PlayerStatus } from "@/components/my-teams/roster-list";
import { Empty } from "@/components/my-teams/states";
import { sectionHref } from "@/lib/fantasy/sections";
import { dayText, weekdayText } from "@/lib/my-teams/format";
import { groupOf, shortName } from "@/lib/my-teams/roster";
import { cn } from "@/lib/navigation";
import { gamesOf, type Game, type WeekGames } from "@/lib/schedule";
import { canStart, isOnBye, lineupDays, startingSlots, type LineupDay } from "@/lib/weekly-matchup/lineup";
import type { BenchedDay, OtherDayData, SitStartData } from "@/lib/weekly-matchup/loaders";
import type { RosterPlayer } from "@/lib/yahoo/team";
import { DayLink } from "./day-link";
import { PlayerCell } from "./roster";

type ScheduleData = SitStartData & { games: WeekGames };

/** False when there's only a message to show. */
export const hasSchedule = (data: SitStartData): data is ScheduleData =>
  !!data.games && data.players.length > 0 && (data.league.sport === "football" || data.league.rosterSlots.length > 0);

/**
 * The Schedule tab around the game grid (`children`). Basketball and hockey set
 * a lineup a day, so they get the week's days and who's `benched` on each.
 * Every sport gets who's hurt; football, with one lineup a week, also gets byes.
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
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">{children}</div>
        <PanelGroup>
          {!football && benched}
          <Injuries {...data} />
        </PanelGroup>
      </div>
    </div>
  );
}

/** Where a day opens. Today is the tab itself. */
function dayHref(slug: string, day: string, today: string) {
  const week = sectionHref(slug, "sit-start");
  return day === today ? week : `${week}/${day}`;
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
  if (data.league.sport === "football") return <Injuries {...data} />;
  if (data.games === null) {
    return <Empty title="No matchup this week">Lineup decisions show up here in weeks you play.</Empty>;
  }
  return <Empty title="Couldn't load the game schedule">Try again in a few minutes.</Empty>;
}

/** The schedule with your lineup on another day: the one you had, or the one set so far. */
export function OtherDaySchedule({
  data: { players, games, day, today },
  slug,
}: {
  data: OtherDayData;
  slug: string;
}) {
  if (!players.length) return <Empty title="No players that day">There&apos;s nobody on your roster on {dayText(day)}.</Empty>;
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
    <span className="shrink-0 bg-warning/18 px-1 py-px text-[10px] leading-none font-bold text-warning">
      {children}
    </span>
  );
}

// Basketball and hockey ------------------------------------------------------

/** The days someone with a game is on your bench, and who. */
export function BenchedPanel({ days }: { days: BenchedDay[] }) {
  const shown = days.filter((d) => !d.players || d.players.length);
  return (
    <Panel title="Benched" flush>
      {shown.length ? (
        <ul className="text-sm">
          {shown.map(({ day, players }) => (
            <li key={day} className="border-t border-border-strong first:border-t-0">
              <h3 className="bg-fg/10 px-5 py-1.5 text-xs font-semibold sm:px-6">
                {weekdayText(day)} {Number(day.slice(8))}
              </h3>
              {players ? (
                <ul>
                  {players.map(({ player, game }) => (
                    <li
                      key={player.playerKey}
                      className="flex items-center gap-3 border-t border-border-strong px-5 py-1.5 sm:px-6"
                    >
                      <PlayerCell player={player} width="min-w-0 flex-1" />
                      {game && <span className="font-display text-base font-semibold">{gameText(game)}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="border-t border-border-strong px-5 py-2.5 text-fg-muted sm:px-6">
                  Couldn&apos;t load this day&apos;s lineup.
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-5 text-sm text-fg-muted sm:px-6">Nobody on your bench has a game this week.</p>
      )}
    </Panel>
  );
}

export function BenchedSkeleton() {
  return (
    <Panel title="Benched">
      <div aria-busy="true" aria-label="Loading" className="h-40 bg-surface-muted motion-safe:animate-pulse" />
    </Panel>
  );
}

/**
 * The week at a glance: players with a game vs. starting slots, per day. Past
 * days are counted with today's roster. Each day links to its own lineup.
 */
function WeekStrip({ league, players, games, today, slug }: ScheduleData & { slug: string }) {
  const slots = startingSlots(league.rosterSlots).length;
  return (
    <Panel title={`Week ${league.currentWeek}`} flush>
      <ol className="grid grid-cols-7 text-center">
        {lineupDays(players, league.rosterSlots, games).map((d) => {
          const href = dayHref(slug, d.day, today);
          return (
            <li key={d.day} className="relative border-r border-border-strong last:border-r-0">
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
                    "group-hover:not-group-data-open:bg-surface-muted",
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

// Every sport ----------------------------------------------------------------

/** Everyone with an injury flag, and in football on bye. Without the schedule, byes aren't known. */
function Injuries({ league, players, games }: SitStartData) {
  const byes = league.sport === "football" && !!games;
  const onBye = (p: RosterPlayer) => byes && isOnBye(p, games);
  const listed = players.filter((p) => p.status || onBye(p));
  return (
    <Panel title="Injuries" flush>
      {listed.length ? (
        <div className="text-sm">
          {GROUPS.map((group) => {
            const rows = listed.filter((p) => groupOf(p.slot) === group.id);
            if (!rows.length) return null;
            return (
              <section key={group.id} className="border-t border-border-strong first:border-t-0">
                <h3 className="bg-fg/10 px-5 py-1.5 text-xs font-semibold sm:px-6">{group.title}</h3>
                <ul>
                  {rows.map((p) => (
                    <li key={p.playerKey} className="border-t border-border-strong px-5 py-1.5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <PlayerCell player={p} width="min-w-0 flex-1" />
                        {onBye(p) && <WarningTag>Bye</WarningTag>}
                      </div>
                      <InjuryDetail player={p} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="p-5 text-sm text-fg-muted sm:px-6">{byes ? "Nobody on your roster is hurt or on bye." : "Nobody on your roster is hurt."}</p>
      )}
    </Panel>
  );
}

/** What the flag means and the injury, e.g. "Questionable · Ankle". */
function InjuryDetail({ player: { statusFull, injuryNote } }: { player: RosterPlayer }) {
  const text = [statusFull, injuryNote].filter(Boolean).join(" · ");
  return text && <p className="mt-1 text-xs text-fg-muted">{text}</p>;
}

/**
 * Who plays whom, when: a ruled grid with striped rows. Phones get short names,
 * no photos and no total, so a seven-day week fits. Longer weeks scroll sideways
 * while the player column stays put.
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
  // Football's few days leave phones room for longer names.
  const phonePlayerWidth = football ? 160 : 108;

  return (
    <Panel title="Schedule" flush>
      <div className="overflow-x-auto">
        {/* Separate borders, because collapsed ones don't move with the sticky column. */}
        <table
          className="w-full min-w-(--phone-width) table-fixed border-separate border-spacing-0 text-sm sm:min-w-(--width)"
          style={
            {
              "--phone-width": `${phonePlayerWidth + days.length * 31}px`,
              "--phone-player-width": `${phonePlayerWidth}px`,
              "--width": `${192 + columns * 48}px`,
            } as React.CSSProperties
          }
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
                    <span aria-hidden className="sm:hidden">
                      {weekdayText(day)[0]}
                    </span>
                    <span className="max-sm:sr-only">{weekdayText(day)}</span>
                    <span className="block font-display text-base leading-none font-bold sm:text-lg">{Number(day.slice(8))}</span>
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
                <th scope="col" className="font-medium max-sm:hidden">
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
                    colSpan={days.length + 1}
                    scope="colgroup"
                    className="border-t border-border-strong bg-fg/10 px-5 py-1.5 text-left text-xs font-semibold sm:px-6"
                  >
                    {group.title}
                  </th>
                  {/* Under Games, which phones leave out. */}
                  {!football && <td className="border-t border-border-strong bg-fg/10 max-sm:hidden" />}
                </tr>
                {rows.map((p) => {
                  const list = gamesByPlayer.get(p.playerKey) ?? [];
                  return (
                    <tr key={p.playerKey} className="bg-surface odd:bg-surface-muted">
                      <th scope="row" className={cn(playerCell, "border-t py-1.5 text-left font-normal")}>
                        <PhonePlayer player={p} />
                        <span className="max-sm:hidden">
                          <PlayerCell player={p} />
                        </span>
                      </th>
                      {football && !list.length ? (
                        <td colSpan={days.length} className="border-t border-border-strong text-center text-fg-muted">
                          Bye
                        </td>
                      ) : (
                        days.map(({ day, i }) => (
                          <GameCell
                            key={day}
                            game={list.find((g) => g.day === i)}
                            out={!canStart(p)}
                            shown={day === shownDay}
                          />
                        ))
                      )}
                      {!football && (
                        <td className="border-t border-border-strong text-center font-medium tabular-nums max-sm:hidden">
                          {list.length}
                        </td>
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
const playerCell = "sticky left-0 z-10 w-(--phone-player-width) border-r border-border-strong bg-inherit pr-1 pl-5 sm:w-64 sm:pr-2 sm:pl-6";

const gameText = (game: Game) => `${game.home ? "" : "@"}${game.opponent}`;

function PhonePlayer({ player }: { player: RosterPlayer }) {
  return (
    <span className="block sm:hidden">
      <span className="block truncate text-[13px] leading-4.5 font-medium">{shortName(player)}</span>
      <span className="flex items-center gap-1 text-[11px] leading-4 text-fg-subtle">
        <span className="truncate">
          {[player.proTeam, player.positions?.replaceAll(",", ", ")].filter(Boolean).join(" · ")}
        </span>
        <PlayerStatus player={player} />
      </span>
    </span>
  );
}

/** `shown`: the day the lineup is from, shaded on phones to tell the narrow columns apart. */
function GameCell({ game, out, shown }: { game?: Game; out: boolean; shown: boolean }) {
  return (
    <td
      className={cn(
        "border-t border-r border-border-strong text-center font-display text-sm font-semibold last:border-r-0 sm:text-base",
        shown && "max-sm:bg-fg/6",
        out && "text-fg-subtle line-through",
      )}
    >
      {game && gameText(game)}
    </td>
  );
}
