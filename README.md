# Fantasy Sports Hub

Fantasy sports tools for your Yahoo leagues. Sign in with Yahoo to see your basketball, football and hockey teams and leagues.

The site is invite-only: every page needs a personal invite code. See [INVITES.md](docs/INVITES.md) for how to enter a code, and how to add or remove people.

Built with Next.js 16, React 19 and Tailwind CSS 4. Design decisions and known trade-offs are in [REVIEW.md](docs/REVIEW.md).

## Apps

| App | Status |
|---|---|
| My Teams | Built, real Yahoo data |
| My Leagues | Built, real Yahoo data |
| Weekly Matchup | Built, real Yahoo data |
| Draft Prep | Built, mock data |
| Hall of Fame | Placeholder |

**My Teams** (`/my-teams/<team>`) switches between your Yahoo teams. **View league** opens the team's league in My Leagues. It has four tabs:
- **Overview:** this week's opponent (links to Weekly Matchup), standings (each team links to its profile), team status and season stats
- **Roster:** players by slot, with injury status and season stats
- **Draft:** your picks, and whether each player is still on your roster
- **Activity:** pending claims and offers, plus your adds, drops and trades

**My Leagues** (`/my-leagues/<league>`) has three tabs (two in football):
- **Overview:** the league's standings and settings
- **Power Rankings:** an alternate standings, seeded by each team's all-play record: every week, each team is compared with every other team, as if it had played the whole league. Points leagues compare weekly points; category leagues count each category against each opponent as its own result. Regular-season weeks only. ▲/▼ shows how far a team is seeded above or below its real standing, and the dashed line marks the playoff cutoff. The info button next to the title explains the math and each column.
- **Stats:** every team's numbers per scoring category, like Yahoo's league stats page. **Win-Loss** is each team's record per category in its real matchups (head-to-head leagues, final regular-season weeks); **Totals** is season totals. Hockey shows skater and goalie categories side by side in one table. Click a column heading to sort by it: best first, then worst first, then back to standings order. Yahoo has no such page for football, so football leagues have no Stats tab.

Each team opens a profile (`/my-leagues/<league>/teams/<number>`) with the same four tabs as My Teams, with public information only: pending claims and trade offers are never requested for other teams. Your own team opens in My Teams. You can switch between your leagues, and between teams while on a profile.

**Weekly Matchup** (`/weekly-matchup/<team>`) switches between your own teams in all three sports. It has five tabs (four in points leagues and football).

My Team:
- **Tiles:** this week's score, Schedule, waivers, and your weakest categories (football: your rank in points scored). Each opens the page with the details.
- **Roster:** players by slot. Category leagues switch between this week's and season totals; points leagues show both side by side.
- **Season profile:** your league rank and the league average per category, plus points for and against in points leagues. Yahoo has no team category totals for football, so it only shows points.

Matchup Preview:
- **This week's opponent**, with their record.
- **Season profiles:** both teams' league ranks per category on one chart and in one table; points leagues compare points for and against. Switch between season totals and averages per week (from the second week on). These are season totals, so they describe the season so far and don't predict the week.

Matchup Analysis (category leagues only, after the first full week):
- **Basic prediction:** the score if each category goes to the team with the better weekly average this season.
- **Worst and best case:** the score if you lose, or win, every toss-up. A toss-up is a category where the averages are "close", by the same rule as the Live Matchup tab. The rules are in [MATCHUP-RULES.md](docs/MATCHUP-RULES.md).
- **Advanced prediction** (basketball): each player's per-game averages × the games they start this week, added up for both teams, with every player's totals. It uses the lineup set for each day, so games on the bench don't count. It covers the full week and ignores actual results. How it works: [ADVANCED-PREDICTION.md](docs/ADVANCED-PREDICTION.md).
- **Recommendations** (basketball): benched players to start from today on, who to sit for them, and what each swap does to your projected week. How it decides: [RECOMMENDATIONS.md](docs/RECOMMENDATIONS.md).

Live Matchup:
- **Score:** categories won, lost and tied so far this week, or points in points leagues, with each team's record.
- **Categories** (category leagues): grouped into Winning, Close and Losing, with both teams' numbers. "Close" is a rule of thumb based on the size of the gap, not a projection. **Flip watch** lists what it takes to swing the close ones.
- **Games left:** games each lineup can still use this week, today's included. It counts only players who fit in the starting slots and aren't ruled out; football counts current starters.

Schedule:
- **Basketball and hockey:** each day of the week, with how many players have a game, how many won't fit in your lineup (marked with a red dot) and how many slots stay open. It uses your league's lineup slots and each player's eligible positions; players who are ruled out or in an injured slot don't count. Below it, a schedule of who each player faces, and the players benched each day who had a game (from the lineup set for that day). Pick any day, in the week strip or the schedule's heading, to see the schedule with that day's lineup (`/sit-start/<date>`): the one you had on past days, the one set in Yahoo so far for days to come.
- **Football** sets one lineup a week, so it lists starters who are hurt or on bye and haven't played yet, with the bench players who can fill each slot.

## Setup

1. **Create a Yahoo app** at https://developer.yahoo.com/apps/create/:
   - API permissions: **Fantasy Sports → Read**
   - Redirect URI: `https://localhost:3000/api/auth/yahoo/callback`
2. **Create `.env.local`** (gitignored; restart the dev server after changing it):

   | Variable | Value |
   |---|---|
   | `YAHOO_CLIENT_ID`, `YAHOO_CLIENT_SECRET` | From your Yahoo app |
   | `YAHOO_REDIRECT_URI` | Exactly the redirect URI above |
   | `SESSION_SECRET` | 32+ random characters: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
   | `DATABASE_URL` | Optional. Neon Postgres connection string. Without it, Yahoo is called live on every visit. |
   | `ACCESS_CODES` | Optional locally. Invite codes, one per person: `name:code,name:code`, each code 16+ characters. Empty in `pnpm dev` turns the gate off; empty anywhere else locks everyone out. See [INVITES.md](docs/INVITES.md). |

3. **Database (optional):** create a free Postgres database at https://neon.com (US East region), put its `postgresql://…` string in `DATABASE_URL`, then run `pnpm db:setup`. Keep the string private; it contains the password.
4. **Run:** `pnpm install`, then `pnpm dev:https`, and open https://localhost:3000. Accept the self-signed certificate warning once. Yahoo only redirects to HTTPS, so sign-in needs `dev:https`.

| Script | What it does |
|---|---|
| `pnpm dev` / `pnpm dev:https` | Dev server over HTTP / HTTPS |
| `pnpm build` / `pnpm start` | Production build / run it (http://localhost:3000; an existing sign-in still works) |
| `pnpm lint` | ESLint |
| `pnpm db:setup` | Create the database table (safe to re-run) |

## Deploying to Vercel

Pushing to `main` deploys to production. Set these in **Project → Settings → Environment Variables** for Production and Preview:
- `YAHOO_CLIENT_ID`, `YAHOO_CLIENT_SECRET`, `SESSION_SECRET`, `DATABASE_URL`: same meaning as in `.env.local`.
- `YAHOO_REDIRECT_URI`: that deployment's `/api/auth/yahoo/callback` URL. Add the same URI to the Yahoo app.
- `ACCESS_CODES`: required. Without it, nobody can get in.

Environment variable changes only apply to new deployments, so redeploy after changing one.

Vercel's own protection (Hobby plan) only covers preview URLs, so the production URL is protected by the invite gate below. Previews need both your Vercel login and an invite code.

## Invite-only access

1. `src/proxy.ts` checks every request except build assets. Without a valid code, pages redirect to `/access` and API routes return 401.
2. The `/access` form posts to `/api/access`. A valid code sets an encrypted, httpOnly cookie (`fsh_access`) for a year and returns you to the page you asked for.
3. The cookie's code is checked against `ACCESS_CODES` on every request, so removing a code locks that person out at the next page load.
4. The logic is in `src/lib/access.ts`. Managing codes is in [INVITES.md](docs/INVITES.md).

## Yahoo sign-in

1. `/api/auth/yahoo/login` sends you to Yahoo's consent page.
2. Yahoo returns you to `/api/auth/yahoo/callback`. The server exchanges the code for tokens and gives the session a private saved-data key (`userId`). Yahoo masks real user IDs as `--hidden--`, so this is a random ID unless Yahoo sends a real one. It's never shared between people.
3. Tokens and the key live in an encrypted, httpOnly cookie (`fsh_yahoo`). No tokens are stored in the database.
4. `src/proxy.ts` refreshes the 1-hour access token before each page renders, and gives older sessions a key if they lack one.
5. **Sign out** posts to `/api/auth/yahoo/logout`, which clears the cookie.

## Yahoo APIs used

Read-only. The code is in `src/lib/yahoo/`.
- **Auth docs:** https://developer.yahoo.com/oauth2/guide/flows_authcode/
- **Fantasy docs:** https://sports.yahoo.com/developer/docs/
- **Fantasy base URL:** `https://fantasysports.yahooapis.com/fantasy/v2`

| Endpoint | Returns | Called from |
|---|---|---|
| `GET api.login.yahoo.com/oauth2/request_auth` | Login and consent page | `oauth.ts` → `authorizeUrl()` |
| `POST api.login.yahoo.com/oauth2/get_token` | Tokens from the sign-in code, and hourly refreshes | `oauth.ts` → `exchangeCode()`, `refreshTokens()` |
| `/users;use_login=1` | Your Yahoo user ID | `identity.ts` → `fetchYahooGuid()` |
| `/users;use_login=1/games;game_keys=nba,nfl,nhl/teams` and `/leagues` | Your current-season teams, league names and sizes | `api.ts` → `getMyTeams()` |
| `/teams;team_keys=…/standings` | Rank and W-L-T per team (optional) | `api.ts` → `getStandings()` |
| `/league/{league_key};out=settings,standings` | League settings, scoring categories, standings | `team.ts` → `getLeague()` |
| `/league/{league_key}/scoreboard;week={week}` | Every team's score and opponent that week, for power rankings and win-loss per category (one call per week, four at a time), and the current week's score in Weekly Matchup | `team.ts` → `fetchWeekScores()` |
| `/league/{league_key}/teams/stats;type=week;week={week}` | Every team's stats that week, for win-loss per category. Only when the scoreboard leaves them out (one more call per week) | `team.ts` → `fetchWeekStats()` |
| `/league/{league_key}/teams/stats` | All teams' season totals, for the league Stats tab and each team's rank per category | `team.ts` → `getLeagueTotals()` |
| `/team/{team_key}` | Waivers, FAAB, moves, trades, draft grade, managers | `team.ts` → `getTeamDetails()` |
| `/team/{team_key}/matchups;weeks={week}` | This week's opponent (no scores) | `team.ts` → `getThisWeek()` |
| `/team/{team_key}/roster/players/stats;type=season` | Roster with injuries and season stats (falls back to `/roster`). Without `type`, Yahoo sends today's stats (basketball, hockey) or this week's (football) | `team.ts` → `getRoster()` |
| `/team/{team_key}/roster;date={day}` | The lineup on a past day. Basketball and hockey only | `team.ts` → `getRosterDay()` |
| `/team/{team_key}/roster/players/stats;type=week;week={week}` | Each rostered player's stats this week | `team.ts` → `getRosterWeek()` |
| `/teams;team_keys={yours},{opponent}/roster;date={day}` | Both lineups on one day of the week, past or to come, for the advanced prediction and the days to come on the Schedule tab | `team.ts` → `getMatchupLineups()` |
| `/team/{team_key}/roster/players/stats;type=average_season` | Each rostered player's per-game averages, with makes and attempts (`4.1/10.0`). For the advanced prediction, basketball only | `team.ts` → `getRosterAverages()` |
| `/team/{team_key}/draftresults` and `/league/{league_key}/players;player_keys=…` | Draft picks and player names (25 per request) | `team.ts` → `getDraft()` |
| `/league/{league_key}/transactions;types=add,drop,trade;team_key=…` | Completed adds, drops and trades | `team.ts` → `getMoves()` |
| `/league/{league_key}/transactions;types=waiver,pending_trade;team_key=…` | Pending claims and trade offers (your own team only) | `team.ts` → `getPending()` |

**Game schedule:** Yahoo's API has none, so `src/lib/schedule.ts` reads who each pro team plays each day from ESPN's public scoreboard (`site.api.espn.com`, one request per day of the week, no key). It's undocumented: if it fails, the Schedule tab leaves the games out. Read it through `getWeekGames()` in `team.ts`.

Requests go through `yahooGet()` (`client.ts`), and `parse.ts` flattens Yahoo's nested JSON. Show "Fantasy data provided by Yahoo Fantasy" wherever Yahoo data appears.

**Debugging (dev only):**
- Each real Yahoo call is logged as `Yahoo GET <path>`.
- `/api/yahoo/raw?path=…` shows the raw JSON for any path, using your session. Yahoo's docs are incomplete, so this is how to check field names.

## How Yahoo data is saved and loaded

With `DATABASE_URL` set, each Yahoo read is saved in `yahoo_snapshots` (`src/lib/yahoo/snapshots.ts`). Pages use the saved copy until it's due. The next visit by anyone who can see it then fetches it fresh with that visitor's token; there's no scheduled job. Rules for adding a new read: [YAHOO-DATA.md](docs/YAHOO-DATA.md).

| Data | Refreshes |
|---|---|
| Team list, this week's opponent, draft, power rankings and win-loss per category; standings and settings in head-to-head leagues | Weekly, after Monday 6:00 AM US Eastern (Tuesday for football). Power rankings re-check hourly while a finished week isn't final at Yahoo |
| Season stats, team details, the game schedule; standings and settings in points and rotisserie leagues | Daily, after 6:00 AM US Eastern |
| Roster, players' averages, players' stats this week, this week's scores, moves, pending claims and offers | At most hourly |
| Lineups for today and the days to come (advanced prediction, the Schedule tab) | At most hourly |
| Lineups on past days | When the Schedule tab is first opened: one call per past day of the week, up to 6. They don't change, so they use the weekly refresh |

- **Shared:** data the whole league can see is saved once (`user_guid = 'shared'`), so league mates reuse it. Every shared read first checks that you have a team in that league.
- **Private:** your team list, daily lineups, and pending claims and offers are saved under your own key. Team details are too, until it's confirmed that Yahoo sends owners and league mates the same fields.

- **One query per page:** each team or league page reads everything it needs in a single database query.
- **Refresh button:** each tab and league page shows when its data was fetched, plus **Refresh** to fetch it again now. Refreshing shared data updates it for the whole league; shared copies under 5 minutes old are kept.
- **Fallback:** if Yahoo fails, the last saved copy is shown instead of an error.
- **Loaded ahead:**
  - The home page's team list and each My Teams page use `'use cache: private'` loaders (`yahoo-account.tsx`, `src/lib/my-teams/loaders.ts`). Your browser keeps the result for 5 minutes.
  - Team cards, tabs and the team switcher use `<Link prefetch={true}>`.
  - Together, opening a team or switching tabs in My Teams is usually instant.
  - My Leagues loaders are cached the same way, but links to team profiles and their tabs aren't prefetched, to avoid dozens of Yahoo calls.
  - Weekly Matchup works the same way and isn't prefetched either. A team's first My Team visit makes up to 7 Yahoo calls (plus one to ESPN per day of the week), fewer when My Teams or a league mate already loaded some. Live Matchup uses the same reads plus one: the opponent's roster. Matchup Analysis makes one call per day of the week for both teams' lineups, plus 2 for player averages: 9 on a first visit.
- **Cost:** each prefetched link is a background request, normally one database read. On the first home visit after the weekly cutoff, every team's Overview loads from Yahoo (about 4 calls per team).
- **Parser changes:** bump `VERSION` in `snapshots.ts` so old saved copies are ignored.

## Project layout

```
db/schema.sql            Database table (pnpm db:setup)
scripts/db-setup.mjs     Applies db/schema.sql
src/
  app/                   Pages and routes, one folder per app
    access/              Invite code form
    api/access/          Checks invite codes, sets the access cookie
    api/auth/yahoo/      Sign-in, callback, sign-out
    api/yahoo/raw/       Dev-only raw Yahoo JSON viewer
    my-teams/            My Teams pages and the Refresh action
    my-leagues/          League pages and team profiles
    weekly-matchup/      My Team, Matchup Preview, Matchup Analysis, Live Matchup and Schedule tabs
  components/            Shared UI (my-teams/, my-leagues/ and weekly-matchup/ for those apps)
  lib/
    access.ts            Invite codes and the access cookie
    apps.ts              Apps shown on the home page
    my-teams/            My Teams loaders, URLs, tabs, formatting
    my-leagues/          My Leagues loaders, URLs and power rankings
    weekly-matchup/      Weekly Matchup loaders, scoring and lineups
    yahoo/               Yahoo auth, API client, parsing, saved snapshots
    fantasy/             Weekly Matchup tabs and URLs, sport IDs
    draft/               Draft Prep (mock data)
    schedule.ts          Pro game schedule (ESPN)
    db.ts                Neon Postgres client
    next-errors.ts       Rethrows Next's internal errors inside catch blocks
  proxy.ts               Invite gate, token refresh and user-ID backfill
```
