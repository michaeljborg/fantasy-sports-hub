/**
 * Reads for a team and its league, used by My Teams and My Leagues. Read-only.
 *
 * Yahoo's docs only show 2019 XML samples, so every field is optional and
 * parsed defensively. Use /api/yahoo/raw in dev to check real responses.
 * Each function is wrapped in React `cache()`, so a layout and page rendering
 * in the same request share one Yahoo call.
 */
import { cache } from "react";
import type { SportId } from "@/lib/fantasy/types";
import {
  buildPowerRankings,
  hasWeekStats,
  POWER_RANKINGS_VERSION,
  type PowerRankings,
  type WeekScores,
} from "@/lib/my-leagues/power-rankings";
import { hasStats } from "@/lib/my-leagues/sections";
import { fallbackTo } from "@/lib/next-errors";
import { fetchWeekGames } from "@/lib/schedule";
import { assertInLeague, assertMyTeam, SPORT_BY_GAME_CODE } from "./api";
import { NoAccessError, YahooApiError, yahooGet } from "./client";
import { child, fields, flag, list, num, str } from "./parse";
import { cached, type Options } from "./snapshots";

type Obj = Record<string, unknown>;
export type Record3 = { w: number; l: number; t: number };

// ---------------------------------------------------------------------------
// League: settings, scoring categories and standings
// ---------------------------------------------------------------------------

export type StatCategory = {
  id: string;
  /** Short label, e.g. "FG%" */
  label: string;
  name: string;
  higherIsBetter: boolean;
  /** "P" (players / skaters), "G" (goalies), "O"/"K"/"DT" (football), … */
  positionTypes: string[];
};

export type StandingRow = {
  teamKey: string;
  name: string;
  logoUrl?: string;
  manager?: string;
  rank?: number;
  playoffSeed?: number;
  record?: Record3;
  winPct?: number;
  /** e.g. "W3" */
  streak?: string;
  pointsFor?: number;
  pointsAgainst?: number;
  clinchedPlayoffs: boolean;
};

export type LeagueInfo = {
  leagueKey: string;
  name: string;
  url?: string;
  logoUrl?: string;
  sport?: SportId;
  season?: string;
  numTeams?: number;
  currentWeek?: number;
  startWeek?: number;
  endWeek?: number;
  /** "head" (H2H categories), "headpoint" (H2H points), "point", "roto" */
  scoringType?: string;
  draftStatus?: string;
  isFinished: boolean;
  settings: {
    draftType?: string;
    isAuction: boolean;
    usesPlayoff: boolean;
    playoffStartWeek?: number;
    numPlayoffTeams?: number;
    waiverType?: string;
    usesFaab: boolean;
    tradeEndDate?: string;
    tradeRatifyType?: string;
  };
  /** Scoring categories only (display-only stats like FGM/A are left out) */
  categories: StatCategory[];
  /** Every roster slot, one entry each, e.g. ["PG", "Util", "Util", "BN", "IL"] */
  rosterSlots: string[];
  standings: StandingRow[];
};

export const isPointsLeague = (league: LeagueInfo) =>
  league.scoringType === "point" || league.scoringType === "headpoint";
export const isHeadToHead = (league: LeagueInfo) =>
  league.scoringType === "head" || league.scoringType === "headpoint";

/** The current week when there's a head-to-head opponent to show (in season, after the draft). */
export const currentWeekOf = (league: LeagueInfo) =>
  isHeadToHead(league) && league.draftStatus === "postdraft" && !league.isFinished
    ? league.currentWeek
    : undefined;

function logoOf(team: Obj) {
  return str(fields(list(team.team_logos, "team_logo")[0]).url);
}

function managerOf(team: Obj) {
  return str(fields(list(team.managers, "manager")[0]).nickname);
}

function parseCategories(settings: Obj): StatCategory[] {
  return list(fields(settings.stat_categories).stats, "stat")
    .map(fields)
    .filter((s) => !flag(s.is_only_display_stat) && str(s.enabled) !== "0")
    .map((s) => {
      const types = list(s.stat_position_types, "stat_position_type")
        .map((t) => str(fields(t).position_type))
        .filter((t): t is string => !!t);
      const own = str(s.position_type);
      return {
        id: str(s.stat_id) ?? "",
        label: str(s.display_name) ?? str(s.name) ?? "",
        name: str(s.name) ?? str(s.display_name) ?? "",
        higherIsBetter: str(s.sort_order) !== "0",
        positionTypes: types.length ? types : own ? [own] : [],
      };
    })
    .filter((c) => c.id);
}

function parseStanding(team: Obj): StandingRow {
  const s = fields(team.team_standings);
  const totals = fields(s.outcome_totals);
  const streak = fields(s.streak);
  const w = num(totals.wins);
  const streakType = str(streak.type);
  const streakValue = num(streak.value);
  return {
    teamKey: str(team.team_key) ?? "",
    name: str(team.name) ?? "",
    logoUrl: logoOf(team),
    manager: managerOf(team),
    rank: num(s.rank),
    playoffSeed: num(s.playoff_seed),
    record: w === undefined ? undefined : { w, l: num(totals.losses) ?? 0, t: num(totals.ties) ?? 0 },
    winPct: num(totals.percentage),
    streak:
      streakType && streakValue
        ? `${streakType === "win" ? "W" : streakType === "loss" ? "L" : "T"}${streakValue}`
        : undefined,
    pointsFor: num(s.points_for),
    pointsAgainst: num(s.points_against),
    clinchedPlayoffs: flag(team.clinched_playoffs),
  };
}

async function fetchLeague(leagueKey: string): Promise<LeagueInfo> {
  const content = await yahooGet(`/league/${leagueKey};out=settings,standings`);
  const league = fields(content.league);
  const settings = fields(league.settings);
  const standings = list(fields(league.standings).teams, "team").map(fields).map(parseStanding);
  standings.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));

  return {
    leagueKey,
    name: str(league.name) ?? leagueKey,
    url: str(league.url),
    logoUrl: str(league.logo_url) || undefined,
    sport: SPORT_BY_GAME_CODE[str(league.game_code) ?? ""],
    season: str(league.season),
    numTeams: num(league.num_teams),
    currentWeek: num(league.current_week),
    startWeek: num(league.start_week),
    endWeek: num(league.end_week),
    scoringType: str(league.scoring_type) ?? str(settings.scoring_type),
    draftStatus: str(league.draft_status),
    isFinished: flag(league.is_finished),
    settings: {
      draftType: str(settings.draft_type),
      isAuction: flag(settings.is_auction_draft),
      usesPlayoff: flag(settings.uses_playoff),
      playoffStartWeek: num(settings.playoff_start_week),
      numPlayoffTeams: num(settings.num_playoff_teams),
      waiverType: str(settings.waiver_type),
      usesFaab: flag(settings.uses_faab),
      tradeEndDate: str(settings.trade_end_date),
      tradeRatifyType: str(settings.trade_ratify_type),
    },
    categories: parseCategories(settings),
    rosterSlots: list(settings.roster_positions, "roster_position")
      .map(fields)
      .flatMap((p) => new Array<string>(num(p.count) ?? 0).fill(str(p.position) ?? "")),
    standings,
  };
}

// ---------------------------------------------------------------------------
// Season stats: every team's totals, ranked per category
// ---------------------------------------------------------------------------

export type CategoryStat = {
  category: StatCategory;
  /** Yahoo's display value, e.g. ".475" or "312" */
  value: string;
  rank?: number;
  of: number;
  /** League average, written like `value` */
  average?: string;
};

export type SeasonStats = { categories: CategoryStat[]; points?: number; pointsRank?: number; of: number };

export type TeamTotals = { stats: Record<string, string>; points?: number };

const statsOf = (node: unknown) =>
  Object.fromEntries(
    list(fields(node).stats, "stat")
      .map(fields)
      .map((s) => [str(s.stat_id) ?? "", str(s.value) ?? ""] as const)
      .filter(([id]) => id),
  );

/** Every team's totals, by team key. */
async function fetchLeagueTotals(leagueKey: string): Promise<Record<string, TeamTotals>> {
  const content = await yahooGet(`/league/${leagueKey}/teams/stats`);
  const totals: Record<string, TeamTotals> = {};
  for (const team of list(fields(content.league).teams, "team").map(fields)) {
    const key = str(team.team_key);
    if (key) totals[key] = { stats: statsOf(team.team_stats), points: num(fields(team.team_points).total) };
  }
  return totals;
}

/** Standard competition ranking (1, 2, 2, 4) among the values that parse as numbers. */
function rankOf(mine: number | undefined, all: number[], higherIsBetter: boolean) {
  if (mine === undefined) return undefined;
  return 1 + all.filter((v) => (higherIsBetter ? v > mine : v < mine)).length;
}

/** The average of Yahoo's display values, with the same decimals and leading zero as they have. */
function averageText(values: string[]) {
  const shown = values.filter((v) => num(v) !== undefined);
  if (!shown.length) return undefined;
  const decimals = Math.max(...shown.map((v) => v.split(".")[1]?.length ?? 0));
  const text = (shown.reduce((sum, v) => sum + Number(v), 0) / shown.length).toFixed(decimals);
  return shown.some((v) => v.startsWith(".")) ? text.replace(/^0\./, ".") : text;
}

function computeSeasonStats(
  league: LeagueInfo,
  totals: Record<string, TeamTotals>,
  teamKey: string,
): SeasonStats {
  const mine: TeamTotals | undefined = totals[teamKey];
  const others = Object.values(totals);
  const of = others.length;

  const categories = league.categories
    .filter((c) => mine?.stats[c.id] !== undefined)
    .map((category) => {
      const all = others.map((t) => num(t.stats[category.id])).filter((v): v is number => v !== undefined);
      return {
        category,
        value: mine!.stats[category.id],
        rank: rankOf(num(mine!.stats[category.id]), all, category.higherIsBetter),
        of,
        average: averageText(others.map((t) => t.stats[category.id] ?? "")),
      };
    });

  const allPoints = others.map((t) => t.points).filter((v): v is number => v !== undefined);
  return {
    categories,
    points: mine?.points,
    pointsRank: rankOf(mine?.points, allPoints, true),
    of,
  };
}

// ---------------------------------------------------------------------------
// Team details (waivers, moves, draft grade)
// ---------------------------------------------------------------------------

export type TeamDetails = {
  url?: string;
  waiverPriority?: number;
  faabBalance?: number;
  moves?: number;
  trades?: number;
  rosterAdds?: { value: number; coverage?: string; period?: string };
  clinchedPlayoffs: boolean;
  draftPosition?: number;
  draftGrade?: string;
  draftRecapUrl?: string;
  managers: { name: string; isCommissioner: boolean }[];
};

async function fetchTeamDetails(teamKey: string): Promise<TeamDetails> {
  const team = fields((await yahooGet(`/team/${teamKey}`)).team);
  const adds = fields(team.roster_adds);
  const addsValue = num(adds.value);
  return {
    url: str(team.url),
    waiverPriority: num(team.waiver_priority),
    faabBalance: num(team.faab_balance),
    moves: num(team.number_of_moves),
    trades: num(team.number_of_trades),
    rosterAdds:
      addsValue === undefined
        ? undefined
        : { value: addsValue, coverage: str(adds.coverage_type), period: str(adds.coverage_value) },
    clinchedPlayoffs: flag(team.clinched_playoffs),
    draftPosition: num(team.draft_position),
    draftGrade: flag(team.has_draft_grade) ? str(team.draft_grade) : undefined,
    draftRecapUrl: str(team.draft_recap_url),
    managers: list(team.managers, "manager")
      .map(fields)
      .map((m) => ({
        name: str(m.nickname) ?? "",
        isCommissioner: flag(m.is_commissioner),
      }))
      .filter((m) => m.name),
  };
}

// ---------------------------------------------------------------------------
// This week's opponent (no scores: those belong to Weekly Matchup)
// ---------------------------------------------------------------------------

export type ThisWeek = {
  week: number;
  weekStart?: string;
  weekEnd?: string;
  isPlayoffs: boolean;
  opponent: { teamKey: string; name: string; logoUrl?: string; manager?: string };
};

async function fetchThisWeek(teamKey: string, week: number): Promise<ThisWeek | null> {
  const team = fields((await yahooGet(`/team/${teamKey}/matchups;weeks=${week}`)).team);
  const matchup = fields(list(team.matchups, "matchup")[0]);
  const opponent = list(child(matchup, "teams"), "team")
    .map(fields)
    .find((t) => str(t.team_key) && str(t.team_key) !== teamKey);
  if (!opponent) return null;
  return {
    week: num(matchup.week) ?? week,
    weekStart: str(matchup.week_start),
    weekEnd: str(matchup.week_end),
    isPlayoffs: flag(matchup.is_playoffs),
    opponent: {
      teamKey: str(opponent.team_key)!,
      name: str(opponent.name) ?? "",
      logoUrl: logoOf(opponent),
      manager: managerOf(opponent),
    },
  };
}

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------

export type RosterPlayer = {
  playerKey: string;
  name: string;
  /** NBA/NFL/NHL team abbreviation */
  proTeam?: string;
  positions?: string;
  eligible: string[];
  /** Roster slot, e.g. "PG", "BN", "IL" */
  slot?: string;
  /** Yahoo injury code, e.g. "O", "GTD", "INJ", "IL" */
  status?: string;
  statusFull?: string;
  injuryNote?: string;
  headshotUrl?: string;
  /** "P", "G", "O", "K", "DT", … matches StatCategory.positionTypes */
  positionType?: string;
  stats: Record<string, string>;
  points?: number;
};

function parsePlayer(p: Obj): RosterPlayer {
  return {
    playerKey: str(p.player_key) ?? "",
    name: str(fields(p.name).full) ?? "",
    proTeam: str(p.editorial_team_abbr),
    positions: str(p.display_position),
    eligible: list(p.eligible_positions, "position").map(str).filter((s): s is string => !!s),
    slot: str(fields(p.selected_position).position),
    status: str(p.status) || undefined,
    statusFull: str(p.status_full),
    injuryNote: str(p.injury_note),
    headshotUrl: str(fields(p.headshot).url) ?? str(p.image_url),
    positionType: str(p.position_type),
    stats: statsOf(p.player_stats),
    points: num(fields(p.player_points).total),
  };
}

const playersOf = (collection: unknown) =>
  list(collection, "player").map(fields).map(parsePlayer).filter((p) => p.playerKey);

/** The player's stats are for another period than the one asked for, so they'd be mislabeled. */
function isOtherPeriod(player: Obj, period: "season" | "week" | "average_season") {
  const coverage = str(child(player.player_stats, "coverage_type"));
  return coverage !== undefined && coverage !== period;
}

/**
 * The current roster with season stats. Falls back to the plain roster if Yahoo
 * rejects the stats chain. Without `type=season`, Yahoo sends today's stats
 * (basketball, hockey) or this week's (football).
 */
async function fetchRoster(teamKey: string): Promise<RosterPlayer[]> {
  let content;
  try {
    content = await yahooGet(`/team/${teamKey}/roster/players/stats;type=season`);
  } catch (error) {
    if (!(error instanceof YahooApiError)) throw error;
    content = await yahooGet(`/team/${teamKey}/roster`);
  }
  return list(child(fields(content.team).roster, "players"), "player")
    .map(fields)
    .map((p) => (isOtherPeriod(p, "season") ? { ...parsePlayer(p), stats: {}, points: undefined } : parsePlayer(p)))
    .filter((p) => p.playerKey);
}

/** A team's players in their slots on `day`. Fails if Yahoo sent another day's lineup. */
function parseLineup(team: Obj, day: string): RosterPlayer[] {
  const players = list(child(team.roster, "players"), "player").map(fields);
  const isOtherDay = (p: Obj) => (str(child(p.selected_position, "date")) ?? day) !== day;
  if (players.some(isOtherDay)) throw new Error(`Yahoo didn't send the lineup for ${day}`);
  return players.map(parsePlayer).filter((p) => p.playerKey);
}

/** Several teams' lineups on one day, by team key: as played, or as set so far for days to come. */
async function fetchLineups(teamKeys: string[], day: string): Promise<Record<string, RosterPlayer[]>> {
  const content = await yahooGet(`/teams;team_keys=${teamKeys.join(",")}/roster;date=${day}`);
  const teams = list(content.teams, "team").map(fields);
  return Object.fromEntries(
    teamKeys.map((key) => {
      const team = teams.find((t) => str(t.team_key) === key);
      // Without this, a missing team would look like one with an empty roster.
      if (!team) throw new Error(`Yahoo didn't send a lineup for ${day}`);
      const players = parseLineup(team, day);
      // Without a slot, a benched player would count as a starter.
      if (players.some((p) => !p.slot)) throw new Error(`Yahoo didn't send the lineup slots for ${day}`);
      return [key, players];
    }),
  );
}

/**
 * Several teams' stats on one day, by team key: what counted for the matchup.
 * Includes display-only stats: basketball's makes and attempts, e.g. "41/88".
 */
async function fetchDayStats(teamKeys: string[], day: string): Promise<Record<string, Record<string, string>>> {
  const content = await yahooGet(`/teams;team_keys=${teamKeys.join(",")}/stats;type=date;date=${day}`);
  const teams = list(content.teams, "team").map(fields);
  return Object.fromEntries(
    teamKeys.map((key) => {
      const team = teams.find((t) => str(t.team_key) === key);
      const stats = fields(team?.team_stats);
      // Another period's stats would look plausible and be counted once per day.
      if (str(stats.coverage_type) !== "date" || (str(stats.date) ?? day) !== day) {
        throw new Error(`Yahoo didn't send the team stats for ${day}`);
      }
      return [key, statsOf(stats)];
    }),
  );
}

/** The lineup on one day ("YYYY-MM-DD"), without stats. */
async function fetchRosterDay(teamKey: string, day: string): Promise<RosterPlayer[]> {
  const content = await yahooGet(`/team/${teamKey}/roster;date=${day}`);
  return (
    parseLineup(fields(content.team), day)
      // Injuries are as of now, not that day.
      .map((p) => ({ ...p, status: undefined, statusFull: undefined, injuryNote: undefined }))
  );
}

/** One player's stats for a week, as Yahoo displays them. */
export type PlayerWeek = Pick<RosterPlayer, "stats" | "points">;

/** This week's stats for everyone on the roster, by player key. Null if Yahoo has no weekly stats for them. */
async function fetchRosterWeek(teamKey: string, week: number): Promise<Record<string, PlayerWeek> | null> {
  let content;
  try {
    content = await yahooGet(`/team/${teamKey}/roster/players/stats;type=week;week=${week}`);
  } catch (error) {
    // Yahoo doesn't support the request: save that, instead of asking again on every visit.
    if (error instanceof YahooApiError && error.status === 400) return null;
    throw error;
  }
  const players = list(child(fields(content.team).roster, "players"), "player").map(fields);
  if (!players.length || players.some((p) => isOtherPeriod(p, "week"))) return null;
  return Object.fromEntries(
    players.map(parsePlayer).map(({ playerKey, stats, points }) => [playerKey, { stats, points }]),
  );
}

/**
 * Per-game averages this season for everyone on the roster, by player key and
 * stat ID. Includes display-only stats: basketball's makes and attempts, e.g.
 * "4.1/10.0".
 */
async function fetchRosterAverages(teamKey: string): Promise<Record<string, Record<string, string>>> {
  const content = await yahooGet(`/team/${teamKey}/roster/players/stats;type=average_season`);
  const players = list(child(fields(content.team).roster, "players"), "player").map(fields);
  // Season totals here would look plausible and give absurd predictions.
  if (players.some((p) => isOtherPeriod(p, "average_season"))) throw new Error("Yahoo didn't send per-game averages");
  return Object.fromEntries(players.map(parsePlayer).map(({ playerKey, stats }) => [playerKey, stats]));
}

// ---------------------------------------------------------------------------
// Draft
// ---------------------------------------------------------------------------

export type DraftPick = {
  pick?: number;
  round?: number;
  /** Auction price */
  cost?: number;
  playerKey: string;
  player?: Pick<RosterPlayer, "name" | "proTeam" | "positions" | "headshotUrl">;
};

/** Players by key, fetched 25 at a time (Yahoo's page size). */
async function getPlayers(leagueKey: string, keys: string[]) {
  const chunks: string[][] = [];
  for (let i = 0; i < keys.length; i += 25) chunks.push(keys.slice(i, i + 25));
  const results = await Promise.all(
    chunks.map((chunk) => yahooGet(`/league/${leagueKey}/players;player_keys=${chunk.join(",")}`)),
  );
  return new Map(
    results.flatMap((content) => playersOf(fields(content.league).players)).map((p) => [p.playerKey, p]),
  );
}

async function fetchDraft(teamKey: string, leagueKey: string): Promise<DraftPick[]> {
  const team = fields((await yahooGet(`/team/${teamKey}/draftresults`)).team);
  const picks = list(child(team, "draft_results") ?? child(team, "draftresults"), "draft_result")
    .map(fields)
    .map((d) => ({
      pick: num(d.pick),
      round: num(d.round),
      cost: num(d.cost),
      playerKey: str(d.player_key) ?? "",
    }))
    .filter((d) => d.playerKey);

  const players = picks.length ? await getPlayers(leagueKey, picks.map((d) => d.playerKey)) : new Map();
  return picks
    .map((d) => ({ ...d, player: players.get(d.playerKey) }))
    .sort((a, b) => (a.pick ?? 0) - (b.pick ?? 0));
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export type TransactionPlayer = {
  playerKey: string;
  name: string;
  proTeam?: string;
  positions?: string;
  /** "add", "drop" or "trade" */
  action?: string;
  sourceType?: string;
  sourceTeamKey?: string;
  sourceTeamName?: string;
  destinationType?: string;
  destinationTeamKey?: string;
  destinationTeamName?: string;
};

export type Transaction = {
  key: string;
  /** "add", "drop", "add/drop", "trade", "waiver", "pending_trade" */
  type: string;
  status?: string;
  /** Epoch ms */
  time?: number;
  faabBid?: number;
  traderTeamKey?: string;
  tradeeTeamKey?: string;
  players: TransactionPlayer[];
};

function parseTransaction(node: unknown): Transaction {
  const t = fields(node);
  const seconds = num(t.timestamp);
  return {
    key: str(t.transaction_key) ?? "",
    type: str(t.type) ?? "",
    status: str(t.status),
    time: seconds === undefined ? undefined : seconds * 1000,
    faabBid: num(t.faab_bid),
    traderTeamKey: str(t.trader_team_key),
    tradeeTeamKey: str(t.tradee_team_key),
    players: list(t.players, "player")
      .map(fields)
      .map((p) => {
        const d = fields(p.transaction_data);
        return {
          playerKey: str(p.player_key) ?? "",
          name: str(fields(p.name).full) ?? "",
          proTeam: str(p.editorial_team_abbr),
          positions: str(p.display_position),
          action: str(d.type),
          sourceType: str(d.source_type),
          sourceTeamKey: str(d.source_team_key),
          sourceTeamName: str(d.source_team_name),
          destinationType: str(d.destination_type),
          destinationTeamKey: str(d.destination_team_key),
          destinationTeamName: str(d.destination_team_name),
        };
      }),
  };
}

const involves = (t: Transaction, teamKey: string) =>
  t.traderTeamKey === teamKey ||
  t.tradeeTeamKey === teamKey ||
  t.players.some((p) => p.sourceTeamKey === teamKey || p.destinationTeamKey === teamKey);

async function transactions(path: string) {
  const content = await yahooGet(path);
  return list(fields(content.league).transactions, "transaction").map(parseTransaction);
}

/**
 * Completed adds, drops and trades; everyone in the league can see these. Only
 * transactions Yahoo marks "successful" are kept, so nothing still pending can
 * show up on another team's page.
 */
async function fetchMoves(teamKey: string, leagueKey: string): Promise<Transaction[]> {
  const path = `/league/${leagueKey}/transactions;types=add,drop,trade`;
  const history = await transactions(`${path};team_key=${teamKey}`).catch((error) => {
    // If Yahoo rejects the team filter, read the league feed and filter here.
    if (error instanceof YahooApiError) return transactions(path);
    throw error;
  });
  return history
    .filter((t) => t.status === "successful" && involves(t, teamKey))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
    .slice(0, 50);
}

/** Waiver claims and trade offers that haven't gone through: private to the team. */
async function fetchPending(teamKey: string, leagueKey: string): Promise<Transaction[]> {
  return transactions(`/league/${leagueKey}/transactions;types=waiver,pending_trade;team_key=${teamKey}`).catch(
    (error) => {
      // Optional: the moves still show if Yahoo rejects this.
      if (error instanceof YahooApiError) return [];
      throw error;
    },
  );
}

// ---------------------------------------------------------------------------
// Power rankings: every team's weekly score from the league scoreboard
// ---------------------------------------------------------------------------

/** Points leagues have points for in the standings; category leagues never do. */
export const scoresPoints = (league: LeagueInfo) => league.standings.some((r) => r.pointsFor !== undefined);

/** Head-to-head categories, in a sport where Yahoo has season totals for them. */
export const isCategoryLeague = (league: LeagueInfo) =>
  isHeadToHead(league) && !isPointsLeague(league) && !scoresPoints(league) && hasStats(league.sport);

/** `final`: Yahoo has the week's results as final. */
export type Scoreboard = WeekScores & { final: boolean };

/** Every team's score in one week. */
async function fetchWeekScores(leagueKey: string, week: number): Promise<Scoreboard> {
  const content = await yahooGet(`/league/${leagueKey}/scoreboard;week=${week}`);
  const scoreboard = fields(content.league).scoreboard;
  const matchups = list(child(scoreboard, "matchups"), "matchup").map(fields);
  const played = matchups.map((m) =>
    list(child(m, "teams"), "team")
      .map(fields)
      .map((t) => ({
        teamKey: str(t.team_key) ?? "",
        points: num(fields(t.team_points).total),
        stats: statsOf(t.team_stats),
      }))
      .filter((t) => t.teamKey),
  );
  const final = matchups.length > 0 && matchups.every((m) => str(m.status) === "postevent");
  return { week, teams: played.flat(), matchups: played.map((m) => m.map((t) => t.teamKey)), final };
}

/** Every team's stats for one week, by team key. Empty if Yahoo answers with anything but that week's stats. */
async function fetchWeekStats(leagueKey: string, week: number): Promise<Record<string, Record<string, string>>> {
  const content = await yahooGet(`/league/${leagueKey}/teams/stats;type=week;week=${week}`);
  return Object.fromEntries(
    list(fields(content.league).teams, "team")
      .map(fields)
      // Season totals here would look plausible and give wrong records.
      .filter((t) => str(fields(t.team_stats).coverage_type) === "week")
      .map((t) => [str(t.team_key) ?? "", statsOf(t.team_stats)]),
  );
}

/** Runs `fn` over `items`, at most `limit` at a time, keeping their order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * Regular-season weeks up to and including the current one. The current week
 * counts only once Yahoo has it final (e.g. football on Tuesday, after Monday
 * Night Football); every earlier week is expected to be final.
 */
function candidateWeeks(league: LeagueInfo) {
  if (league.draftStatus !== "postdraft") return [];
  const start = league.startWeek ?? 1;
  let last = league.isFinished ? (league.endWeek ?? 0) : (league.currentWeek ?? 0);
  const { usesPlayoff, playoffStartWeek } = league.settings;
  if (usesPlayoff && playoffStartWeek) last = Math.min(last, playoffStartWeek - 1);
  return Array.from({ length: Math.max(0, last - start + 1) }, (_, i) => start + i);
}

async function fetchPowerRankings(league: LeagueInfo): Promise<PowerRankings> {
  const candidates = candidateWeeks(league);
  // A few at a time: a full season is ~20 calls, made once a week per league.
  // Points leagues' scoreboards may leave out the stats, which takes a second call per week.
  const withRecords = isHeadToHead(league) && hasStats(league.sport);
  let statsFailed = false;
  const results = await mapLimit(candidates, 4, async (week) => {
    const scores = await fetchWeekScores(league.leagueKey, week);
    if (!withRecords || !scores.final || hasWeekStats(scores)) return scores;
    // Optional: the rankings still work without it.
    const stats = await fetchWeekStats(league.leagueKey, week).catch(fallbackTo(null));
    if (!stats) statsFailed = true;
    return { ...scores, teams: scores.teams.map((t) => ({ ...t, stats: stats?.[t.teamKey] ?? t.stats })) };
  });
  const final = results.filter((r) => r.final);
  const current = league.isFinished ? undefined : league.currentWeek;
  return buildPowerRankings(
    final,
    league.categories,
    league.standings.map((r) => r.teamKey),
    {
      sport: league.sport,
      complete: !statsFailed && results.every((r) => r.final || r.week === current),
      points: scoresPoints(league),
      withRecords,
    },
  );
}

// ---------------------------------------------------------------------------
// Public reads: saved in the database and refreshed weekly, daily or hourly
// (see ./snapshots). React cache() dedupes repeat calls within one render.
// ---------------------------------------------------------------------------

/**
 * A read only league members may see. The league comes from the key itself, so
 * the check can't be made against a different league than the data's.
 */
async function leagueRead<T>(opts: Options<T>, fetcher: () => Promise<T>): Promise<T> {
  const leagueKey = /^\d+\.l\.\d+(?=$|[.:])/.exec(opts.key)?.[0];
  if (!leagueKey) throw new NoAccessError();
  await assertInLeague(leagueKey);
  return cached(opts, fetcher);
}

/**
 * A leagueRead saved once for the whole league. The only place that may set
 * `shared`. The data must look the same to every member: nothing private, and
 * no fields about whoever fetched it (e.g. `is_current_login`).
 */
const sharedRead = <T>(opts: Omit<Options<T>, "shared">, fetcher: () => Promise<T>) =>
  leagueRead({ ...opts, shared: true }, fetcher);

/** Settings and standings. Weekly, or daily when standings move daily (points and roto leagues). */
export const getLeague = cache((leagueKey: string) =>
  sharedRead(
    {
      // v2: adds rosterSlots.
      kind: "league-v2",
      key: leagueKey,
      tier: (l: LeagueInfo) => (isHeadToHead(l) ? "weekly" : "daily"),
      sportOf: (l: LeagueInfo) => l.sport,
    },
    () => fetchLeague(leagueKey),
  ),
);

/** Every team's season totals, saved once per league. Daily. */
export const getLeagueTotals = cache((leagueKey: string) =>
  sharedRead({ kind: "league-totals", key: leagueKey, tier: "daily" }, () => fetchLeagueTotals(leagueKey)),
);

/** One team's season totals and league rank per category. */
export async function getSeasonStats(league: LeagueInfo, teamKey: string): Promise<SeasonStats> {
  return computeSeasonStats(league, await getLeagueTotals(league.leagueKey), teamKey);
}

/**
 * Waivers, moves, draft grade, managers. Daily. Saved per user, not shared: it's
 * not confirmed that Yahoo returns the same fields (draft grade, recap link) to
 * the owner and to league mates.
 */
export const getTeamDetails = cache((teamKey: string) =>
  leagueRead({ kind: "team-details", key: teamKey, tier: "daily" }, () => fetchTeamDetails(teamKey)),
);

/** This week's opponent. Weekly, keyed by week. */
export const getThisWeek = cache((teamKey: string, week: number, sport?: SportId) =>
  sharedRead({ kind: "this-week", key: `${teamKey}:w${week}`, tier: "weekly", sport }, () =>
    fetchThisWeek(teamKey, week),
  ),
);

/**
 * Who each pro team plays on each day of a fantasy week (from ESPN, see
 * @/lib/schedule). Daily, so postponed games are picked up. Saved per league
 * like the Yahoo reads, because leagues can set their weeks differently.
 */
export const getWeekGames = cache((leagueKey: string, week: number, sport: SportId, start: string, end: string) =>
  // v2: adds opponents.
  sharedRead({ kind: "week-games-v2", key: `${leagueKey}:w${week}`, tier: "daily", trackAge: false }, () =>
    fetchWeekGames(sport, start, end),
  ),
);

/** Draft picks with player names. Weekly (they never change after the draft). */
export const getDraft = cache((teamKey: string, leagueKey: string, sport?: SportId) =>
  sharedRead({ kind: "draft", key: teamKey, tier: "weekly", sport }, () => fetchDraft(teamKey, leagueKey)),
);

/** Roster, injuries and season stats. Hourly: injuries and lineups change daily. */
export const getRoster = cache((teamKey: string) =>
  // v2: v1 rows hold one day's or one week's stats instead of the season's.
  sharedRead({ kind: "roster-v2", key: teamKey, tier: "hourly" }, () => fetchRoster(teamKey)),
);

/**
 * The lineup on a past day. It can't change any more, so this uses the slowest
 * tier. Saved per user: only your own teams show it.
 */
export const getRosterDay = cache((teamKey: string, day: string, sport?: SportId) =>
  // v2: v1 rows have another shape, with stats.
  leagueRead({ kind: "roster-day-v2", key: `${teamKey}:d${day}`, tier: "weekly", sport }, () =>
    fetchRosterDay(teamKey, day),
  ),
);

/**
 * Your lineup and your opponent's on one day of this week, in one call. Hourly
 * until the day is over, then weekly. Saved per user: it's not confirmed that
 * Yahoo shows every league member the same lineups for days to come.
 */
export const getMatchupLineups = cache((teamKey: string, opponentKey: string, day: string, past: boolean) =>
  leagueRead(
    {
      // Separate kinds, so a lineup saved before the day was over isn't kept as the final one.
      kind: past ? "matchup-lineups-past" : "matchup-lineups",
      key: `${teamKey}:d${day}`,
      tier: past ? "weekly" : "hourly",
      sport: "basketball",
    },
    () => fetchLineups([teamKey, opponentKey], day),
  ),
);

/**
 * Your team's stats and your opponent's on one finished day, in one call.
 * Weekly: only ask for days before `openDay`, or a half-played day is kept.
 */
export const getMatchupDayStats = cache((teamKey: string, opponentKey: string, day: string) =>
  leagueRead({ kind: "matchup-day-stats", key: `${teamKey}:d${day}`, tier: "weekly", sport: "basketball" }, () =>
    fetchDayStats([teamKey, opponentKey], day),
  ),
);

/** The roster's stats so far this week. Hourly, keyed by week. */
export const getRosterWeek = cache((teamKey: string, week: number) =>
  sharedRead({ kind: "roster-week", key: `${teamKey}:w${week}`, tier: "hourly" }, () =>
    fetchRosterWeek(teamKey, week),
  ),
);

/** Everyone's per-game averages. Hourly, like the roster, so players just added have theirs. */
export const getRosterAverages = cache((teamKey: string) =>
  sharedRead({ kind: "roster-averages", key: teamKey, tier: "hourly" }, () => fetchRosterAverages(teamKey)),
);

/**
 * Every matchup's score so far this week, saved once for the whole league.
 * Hourly, keyed by week; weekly once it's final. Power rankings only save
 * finished weeks, so they can't provide this.
 */
export const getScoreboard = cache((leagueKey: string, week: number, sport?: SportId) =>
  sharedRead(
    {
      kind: "scoreboard",
      key: `${leagueKey}:w${week}`,
      tier: (s: Scoreboard) => (s.final ? "weekly" : "hourly"),
      sport,
    },
    () => fetchWeekScores(leagueKey, week),
  ),
);

/** Completed adds, drops and trades. Hourly. */
export const getMoves = cache((teamKey: string, leagueKey: string) =>
  sharedRead({ kind: "moves", key: teamKey, tier: "hourly" }, () => fetchMoves(teamKey, leagueKey)),
);

/**
 * The league's power rankings and win-loss per category, computed once and
 * saved for every member.
 * Weekly: refreshed after the week cutoff (Monday 06:00 ET; Tuesday for
 * football, after Monday Night Football). Hourly while a finished week isn't
 * final at Yahoo yet, so a late stat update doesn't hold it back a whole week.
 */
export const getPowerRankings = cache((league: LeagueInfo) =>
  sharedRead(
    {
      // Versioned, so rankings saved by an older algorithm are never read.
      kind: `power-rankings-v${POWER_RANKINGS_VERSION}`,
      key: league.leagueKey,
      tier: (p: PowerRankings) => (p.complete ? "weekly" : "hourly"),
      sportOf: (p: PowerRankings) => p.sport,
    },
    () => fetchPowerRankings(league),
  ),
);

/** PRIVATE: your own team's pending claims and offers. Hourly, saved per user, refused for any other team. */
export const getPending = cache(async (teamKey: string, leagueKey: string) => {
  await assertMyTeam(teamKey);
  return cached({ kind: "pending", key: teamKey, tier: "hourly" }, () => fetchPending(teamKey, leagueKey));
});
