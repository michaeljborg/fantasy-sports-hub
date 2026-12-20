/**
 * Who each pro team plays on which day. Yahoo's API has no schedule, so this comes
 * from ESPN's public scoreboard: no key, and nothing about the visitor is sent.
 * It's undocumented, so treat it as optional. Read it through `getWeekGames`
 * in @/lib/yahoo/team, which saves it.
 */
import type { SportId } from "@/lib/fantasy/types";

const BASE_URL = "https://site.api.espn.com/apis/site/v2/sports";

const LEAGUE_PATH: Record<SportId, string> = {
  basketball: "basketball/nba",
  hockey: "hockey/nhl",
  football: "football/nfl",
};

/**
 * Yahoo's team codes that ESPN writes differently, in upper case. Check them
 * against the scoreboard: ESPN's team list uses other codes for some teams.
 */
const ESPN_CODE: Record<SportId, Record<string, string>> = {
  basketball: { GSW: "GS", NOP: "NO", NYK: "NY", SAS: "SA", UTA: "UTAH", WAS: "WSH" },
  hockey: {},
  football: { WAS: "WSH" },
};

const yahooCode = (sport: SportId, code: string) =>
  Object.entries(ESPN_CODE[sport]).find(([, espn]) => espn === code)?.[0] ?? code;

/** Games that won't be played on the day they're listed. */
const OFF = new Set(["STATUS_POSTPONED", "STATUS_CANCELED"]);

export type Game = {
  /** Index into `days` */
  day: number;
  /** Yahoo's team code, in upper case */
  opponent: string;
  home: boolean;
};

export type WeekGames = {
  sport: SportId;
  /** "YYYY-MM-DD", first to last day of the fantasy week. Usually 7, but some weeks run longer. */
  days: string[];
  /** ESPN team code -> its games, in order */
  games: Record<string, Game[]>;
};

/** The games of a player's team. `proTeam` is Yahoo's code. */
export function gamesOf({ sport, games }: WeekGames, proTeam?: string): Game[] {
  const code = proTeam?.toUpperCase() ?? "";
  return games[ESPN_CODE[sport][code] ?? code] ?? [];
}

/** Days (as indexes) the player's team plays. */
export const gameDays = (week: WeekGames, proTeam?: string) => gamesOf(week, proTeam).map((g) => g.day);

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(start: string, end: string) {
  const days: string[] = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += DAY_MS) days.push(new Date(t).toISOString().slice(0, 10));
  return days;
}

type Scoreboard = {
  events?: {
    status?: { type?: { name?: string } };
    competitions?: { competitors?: { homeAway?: string; team?: { abbreviation?: string } }[] }[];
  }[];
};

/** One day's games, as ESPN team codes. ESPN takes one day per request, in US Eastern time. */
async function fetchDay(sport: SportId, day: string): Promise<{ home: string; away: string }[]> {
  const res = await fetch(`${BASE_URL}/${LEAGUE_PATH[sport]}/scoreboard?dates=${day.replaceAll("-", "")}`);
  if (!res.ok) throw new Error(`ESPN schedule ${res.status} for ${sport} on ${day}`);
  const { events } = (await res.json()) as Scoreboard;
  if (!events) throw new Error(`Unexpected ESPN schedule for ${sport} on ${day}`);
  return events
    .filter((e) => !OFF.has(e.status?.type?.name ?? ""))
    .flatMap((e) => {
      const competitors = e.competitions?.[0]?.competitors ?? [];
      const code = (side: string) => competitors.find((c) => c.homeAway === side)?.team?.abbreviation;
      const [home, away] = [code("home"), code("away")];
      return home && away ? [{ home, away }] : [];
    });
}

/** Fails if any day does: a missing day would look like a day without games. */
export async function fetchWeekGames(sport: SportId, start: string, end: string): Promise<WeekGames> {
  const days = daysBetween(start, end);
  const games: WeekGames["games"] = {};
  const gamesByDay = await Promise.all(days.map((day) => fetchDay(sport, day)));
  gamesByDay.forEach((list, day) =>
    list.forEach(({ home, away }) => {
      (games[home] ??= []).push({ day, opponent: yahooCode(sport, away), home: true });
      (games[away] ??= []).push({ day, opponent: yahooCode(sport, home), home: false });
    }),
  );
  return { sport, days, games };
}
