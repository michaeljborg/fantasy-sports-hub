# Yahoo data

How the app reads, saves and refreshes Yahoo data, and how sign-in works. Why it works this way: [REVIEW](REVIEW.md), sections 1 and 4.

## The rule

**Call Yahoo once per refresh period, save the result, and serve everyone else the saved copy.**

1. Someone opens a page. If the saved copy is still fresh, they get it and Yahoo isn't called.
2. If it's missing or due, that visitor's request fetches it from Yahoo and saves it. There's no scheduled job.
3. Everyone who opens it until the next refresh is due gets the saved copy.

Data the whole league can see is saved once per league, so one member's visit covers all of them. Private data is saved per user.

## Who can see what

Users are never matched to each other. Each person is matched to a league through their own Yahoo team list, and members of the same league read the same saved rows.

1. **Your key.** Sign-in gives your session a private key, `userId`. Yahoo masks real user IDs as `--hidden--`, so it's a random ID (`s:…`) unless Yahoo sends a real one (`g:…`). It only decides whose private rows you read. A fresh sign-in gets a new random key and starts with nothing saved.
2. **Your leagues.** `getMyTeams()` asks Yahoo for your teams, using your own token. A team key contains its league: `466.l.12345.t.3` is team 3 in league `466.l.12345`.
3. **The check.** Yahoo checks permissions only on live calls, not when a saved row is served, so every read checks first:

   | Data | Check | Saved under |
   |---|---|---|
   | Shared league data | `sharedRead`: one of your teams is in the league, which is taken from the data's own key | `shared` |
   | League data saved per user | `leagueRead`: the same check | Your key |
   | Pending claims and offers | `assertMyTeam`: it's your own team | Your key |

   Anyone else gets the not-found page. My Teams and Weekly Matchup also check that the team in the URL is yours.

**Example:** Alice opens league `466.l.12345`, which fetches and saves it. Bob opens it later. His own team list has a team in that league, so he gets the row Alice's visit saved.

**When membership changes:** the team list refreshes weekly. Until then, someone who left a league can still see its shared data, and someone who just joined one can't open it. Pressing Refresh on any of their teams, or signing in again, updates the list.

The invite code is separate: it lets a browser into the site and isn't linked to a Yahoo account.

## Adding a new read

1. **Check for an existing read first** ([list](#every-read)). If one already has the data, or makes the same Yahoo calls, build on it. Example: win-loss per category is worked out from the scoreboards Power Rankings loads, and saved with them.
2. **Choose who it's saved for:**

   | Data | Use |
   |---|---|
   | Looks the same to every league member | `sharedRead` in `src/lib/yahoo/team.ts` |
   | League or team data that might differ by viewer, or you're unsure | `leagueRead` (saved per user) |
   | Private to one user, e.g. pending claims | `cached` without `shared`, after `assertMyTeam` |

3. **Choose the slowest refresh that's still useful:**

   | Tier | Due | For |
   |---|---|---|
   | `weekly` | Monday 6:00 AM US Eastern (Tuesday for football) | Anything that only changes when a week ends. The default choice. |
   | `daily` | 6:00 AM US Eastern | Numbers that change during the week |
   | `hourly` | An hour after the last fetch | Rosters, injuries, moves |

   Weekly reads need the league's `sport` (or `sportOf`), so football uses Tuesday.
4. **Wrap it in React `cache()`,** so a layout and page in the same request share one read.
5. **Load it through a `'use cache: private'` loader** built on `load()`. See `src/lib/my-leagues/loaders.ts`.
6. **Count the calls.** Know how many Yahoo calls a first visit makes. If it's one per week or per team, limit how many run at once (`mapLimit`) and don't prefetch links to it.
7. **Add it to the tables below.**

## Never

- Call `yahooGet` from a page, component or loader. It belongs in a fetcher behind one of the reads above. The only exception is the dev-only `/api/yahoo/raw`.
- Set `shared: true` outside `sharedRead`. It checks league membership, which Yahoo can't do when a saved copy is served.
- Save viewer-specific fields (e.g. `is_current_login`) in shared data.
- Change what's saved without making old copies unreadable: bump `VERSION` in `src/lib/yahoo/snapshots.ts`, or the version in that read's own `kind` (e.g. `POWER_RANKINGS_VERSION`).

## Checking it

- Each real call is logged in dev as `Yahoo GET <path>`. Open the page, wait 5 minutes (your browser keeps its own copy that long) or use another browser, and open it again: the second visit should log nothing.
- `/api/yahoo/raw?path=…` (dev only) shows the raw JSON for any path, using your session. Yahoo's docs are incomplete, so this is how to check field names.

## Every read

Read-only, from `https://fantasysports.yahooapis.com/fantasy/v2` ([docs](https://sports.yahoo.com/developer/docs/)). `getMyTeams()` is in `src/lib/yahoo/api.ts`, the rest in `team.ts`. `{league}` and `{team}` are Yahoo keys, such as `466.l.12345` and `466.l.12345.t.3`.

| Read | Endpoint | Returns | Refresh | Saved for |
|---|---|---|---|---|
| `getMyTeams()` | `/users;use_login=1/games;game_keys=nba,nfl,nhl/teams` and `/leagues`, then `/teams;team_keys=…/standings` | Your current-season teams and leagues, with rank and record | Weekly | You |
| `getLeague()` | `/league/{league};out=settings,standings` | Settings, scoring categories, standings | Weekly; daily in points and rotisserie leagues | League |
| `getLeagueTotals()` | `/league/{league}/teams/stats` | Every team's season totals | Daily | League |
| `getPowerRankings()` | `/league/{league}/scoreboard;week={week}` per week, four at a time. If it has no stats, also `/league/{league}/teams/stats;type=week;week={week}` | Power rankings and win-loss per category | Weekly; hourly while a finished week isn't final at Yahoo | League |
| `getScoreboard()` | `/league/{league}/scoreboard;week={week}` | Every matchup's score this week | Hourly; weekly once final | League |
| `getThisWeek()` | `/team/{team}/matchups;weeks={week}` | This week's opponent and dates | Weekly | League |
| `getTeamDetails()` | `/team/{team}` | Waivers, FAAB, moves, trades, draft grade, managers | Daily | You, until it's confirmed that owners and league mates get the same fields |
| `getRoster()` | `/team/{team}/roster/players/stats;type=season`, or `/roster` if Yahoo rejects it | Players, injuries, season stats | Hourly | League |
| `getRosterWeek()` | `/team/{team}/roster/players/stats;type=week;week={week}` | Each player's stats this week | Hourly | League |
| `getRosterAverages()` | `/team/{team}/roster/players/stats;type=average_season` | Per-game averages, with makes and attempts (`4.1/10.0`). Basketball only | Hourly | League |
| `getRosterDay()` | `/team/{team}/roster;date={day}` | The lineup on a past day. Not football | Weekly | You |
| `getMatchupLineups()` | `/teams;team_keys={team},{opponent}/roster;date={day}` | Both lineups on one day | Hourly; weekly once the day is over | You |
| `getMatchupDayStats()` | `/teams;team_keys={team},{opponent}/stats;type=date;date={day}` | Both teams' stats on one finished day, with makes and attempts. Basketball only | Weekly | You |
| `getDraft()` | `/team/{team}/draftresults`, then `/league/{league}/players;player_keys=…` (25 per call) | Draft picks and player names | Weekly | League |
| `getMoves()` | `/league/{league}/transactions;types=add,drop,trade;team_key={team}` | Completed adds, drops and trades | Hourly | League |
| `getPending()` | `/league/{league}/transactions;types=waiver,pending_trade;team_key={team}` | Pending claims and offers, your own team only | Hourly | You |
| `getWeekGames()` | ESPN, see below | Who each pro team plays each day | Daily | League |

- **Always name the stats' `type`.** Without it, Yahoo sends today's stats (basketball, hockey) or this week's (football).
- **ESPN:** Yahoo has no game schedule, so `src/lib/schedule.ts` reads ESPN's public scoreboard (`site.api.espn.com`), one call per day of the week, with no key. It's undocumented: if it fails, pages leave the games out.
- **Attribution:** show "Fantasy data provided by Yahoo Fantasy" wherever Yahoo data appears.

## How saved data is used

Reads are saved in the `yahoo_snapshots` table by `src/lib/yahoo/snapshots.ts`, under your session's private key or `shared`. Each page reads what's saved for its team, its league and your team list in one database query; the opponent's data in Weekly Matchup is looked up separately.

- **Refresh button:** deletes the saved copies for the team, this week's opponent and their league (on a league page, just the league), plus your team list, so the page fetches them again. It updates shared data for the whole league. Shared copies under 5 minutes old are kept.
- **Yahoo fails:** the last saved copy is shown instead of an error.
- **No database:** without `DATABASE_URL`, or while the database can't be reached, every read goes straight to Yahoo.
- **Two people at the same moment:** if both open a page while its data is due, both fetch it. There's no lock; the last one saved wins.

### Browser copy and prefetching

Loaders are `'use cache: private'`: the visitor's browser keeps each result for 5 minutes, and the server never does. Links into My Teams (team cards, tabs, the team switcher) also use `prefetch={true}`, so those pages usually open instantly. Links in My Leagues and Weekly Matchup don't, because of the calls it would make.

| First visit | Yahoo calls |
|---|---|
| Home, after the weekly cutoff | About 4 per team, for each team's prefetched Overview |
| Power Rankings or league Stats | About 20 for a full season, or twice that if scoreboards have no stats |
| Weekly Matchup, My Team | Up to 7, plus one to ESPN per day of the week |
| Live Matchup | The same, plus the opponent's roster. Basketball adds up to 9 for the live prediction: one per day, for both teams' stats or lineups, and 2 for averages |
| Matchup Analysis (basketball) | 9: one per day for both lineups, and 2 for averages |
| Schedule | Up to 6 for other days' lineups |

It's fewer when another page or a league mate already loaded some.

## Sign-in

[Yahoo's OAuth docs](https://developer.yahoo.com/oauth2/guide/flows_authcode/). The code is in `src/lib/yahoo/`: `oauth.ts`, `session.ts` and `identity.ts`.

1. `/api/auth/yahoo/login` sends you to Yahoo's consent page (`api.login.yahoo.com/oauth2/request_auth`).
2. Yahoo returns you to `/api/auth/yahoo/callback`, which exchanges the code for tokens (`/oauth2/get_token`), asks for your user ID (`/users;use_login=1`) and gives the session its private key ([Who can see what](#who-can-see-what)).
3. The tokens and key live in an encrypted, httpOnly cookie (`fsh_yahoo`), never in the database.
4. `src/proxy.ts` refreshes the 1-hour access token before a page renders.
5. **Sign out** posts to `/api/auth/yahoo/logout`, which clears the cookie.
