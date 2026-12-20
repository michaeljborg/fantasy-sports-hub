/**
 * Which pro teams play on which day. Yahoo's API has no schedule, so this comes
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

/** Yahoo's team codes that ESPN writes differently, in upper case. */
const ESPN_CODE: Record<SportId, Record<string, string>> = {
  basketball: { GSW: "GS", NOP: "NO", NYK: "NY", SAS: "SA", UTA: "UTAH", WAS: "WSH" },
  hockey: { UTA: "UTAH" },
  football: { WAS: "WSH" },
};

/** Games that won't be played on the day they're listed. */
const OFF = new Set(["STATUS_POSTPONED", "STATUS_CANCELED"]);

export type WeekGames = {
  sport: SportId;
  /** "YYYY-MM-DD", first to last day of the fantasy week. Usually 7, but some weeks run longer. */
  days: string[];
  /** ESPN team code -> indexes into `days` */
  games: Record<string, number[]>;
};

/** Days (as indexes) the player's team plays. `proTeam` is Yahoo's code. */
export function gameDays({ sport, games }: WeekGames, proTeam?: string): number[] {
  const code = proTeam?.toUpperCase() ?? "";
  return games[ESPN_CODE[sport][code] ?? code] ?? [];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(start: string, end: string) {
  const days: string[] = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += DAY_MS) days.push(new Date(t).toISOString().slice(0, 10));
  return days;
}

type Scoreboard = {
  events?: {
    status?: { type?: { name?: string } };
    competitions?: { competitors?: { team?: { abbreviation?: string } }[] }[];
  }[];
};

/** Team codes playing on one day. ESPN takes one day per request, in US Eastern time. */
async function fetchDay(sport: SportId, day: string): Promise<string[]> {
  const res = await fetch(`${BASE_URL}/${LEAGUE_PATH[sport]}/scoreboard?dates=${day.replaceAll("-", "")}`);
  if (!res.ok) throw new Error(`ESPN schedule ${res.status} for ${sport} on ${day}`);
  const { events } = (await res.json()) as Scoreboard;
  if (!events) throw new Error(`Unexpected ESPN schedule for ${sport} on ${day}`);
  return events
    .filter((e) => !OFF.has(e.status?.type?.name ?? ""))
    .flatMap((e) => e.competitions?.[0]?.competitors ?? [])
    .flatMap((c) => c.team?.abbreviation ?? []);
}

/** Fails if any day does: a missing day would look like a day without games. */
export async function fetchWeekGames(sport: SportId, start: string, end: string): Promise<WeekGames> {
  const days = daysBetween(start, end);
  const games: WeekGames["games"] = {};
  const teamsByDay = await Promise.all(days.map((day) => fetchDay(sport, day)));
  teamsByDay.forEach((teams, i) => new Set(teams).forEach((team) => (games[team] ??= []).push(i)));
  return { sport, days, games };
}
