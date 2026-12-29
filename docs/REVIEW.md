# Decisions

What was decided, why, and what it costs. Known risks and follow-ups are at the end. How things work today is in the other docs ([list](../README.md#docs)); this one explains why.

## 1. Sign-in and access

### 1.1 Session in an encrypted cookie, no auth database
- **Decision:** Yahoo's tokens are stored in one httpOnly cookie (`fsh_yahoo`), encrypted with AES-GCM using `SESSION_SECRET`.
- **Why:** it works the same locally and on Vercel, and sign-in needs no database.
- **Cost:** the server can't act for a user who isn't on the site, which rules out scheduled jobs (4.3). Signing out only affects the current browser.

### 1.2 Token refresh in the proxy
- **Decision:** `src/proxy.ts` refreshes the 1-hour access token before a page renders.
- **Why:** Server Components can read cookies but can't write them. The proxy can set the cookie for both the page and the browser.
- **Cost:** the proxy runs on every request except build assets, including prefetches. The token work is skipped when there's no session or the token is still fresh.

### 1.3 Read-only access
- **Decision:** the Yahoo app is registered as Fantasy Sports **Read**. Lineup changes, adds and trades stay on Yahoo.
- **Cost:** moving any of those into the app means re-registering with Read/Write.

### 1.4 Each sign-in gets its own private saved-data key (incident fix)
- **Incident (2026-11-28):** a second user signed in with their own Yahoo account and saw the owner's teams. Saved data was keyed by Yahoo's user ID (GUID), but Yahoo masks it as `--hidden--` for **every** user, so everyone shared one key. An earlier fix removed `use cache: private`; that wasn't the cause, and it was reverted.
- **Decision:** saved data is keyed only by `userId` in the session cookie, never by what Yahoo sends unchecked ([how it works](YAHOO-DATA.md#who-can-see-what)). `realGuid()` rejects `--hidden--` and anything else that isn't a plain alphanumeric ID. Without a key, nothing is read or saved. All rows saved before the fix were deleted.
- **Cost:** saved data is per sign-in, not per person. A new device or a fresh sign-in starts empty.
- **Files:** `src/lib/yahoo/session.ts`, `src/proxy.ts`

### 1.5 Invite-only site, gated in the proxy
- **Decision:** every page and API route needs a personal invite code. How it works: [INVITES.md](INVITES.md).
- **Why:** on the Hobby plan, Vercel only protects preview URLs, so production was public. Protecting it with Vercel needs Pro and a Vercel account for every visitor. An allowlist of Yahoo accounts isn't possible, because Yahoo masks user IDs (1.4).
- **Details:** with no codes set, the site is closed to everyone (except in `next dev`). Comparisons take constant time, and the return path after a code is limited to this site.
- **Cost:** adding or removing a person means editing an environment variable and redeploying. Codes are shared secrets, so anyone holding one gets in.

## 2. My Teams and My Leagues

### 2.1 Team data, not matchup data
- **Decision:** My Teams' only matchup content is a "This week" card with the opponent and no score, which links to Weekly Matchup. Team cards on the home page open My Teams, not Yahoo.
- **Why:** it keeps the two apps separate instead of duplicating the matchup view.

### 2.2 URL slugs
- **Decision:** Yahoo keys use dashes in URLs: `466.l.12345.t.3` → `466-l-12345-t-3` (`src/lib/my-teams/slug.ts`).
- **Why:** dots in a path segment look like file extensions.

### 2.3 Defensive parsing and a dev-only raw viewer
- **Decision:** every Yahoo field is optional, and missing values are hidden. `/api/yahoo/raw` shows the raw JSON, in dev only.
- **Why:** Yahoo's docs only have 2019 XML samples, and many fields (injury status, FAAB, manager details) aren't documented.
- **Cost:** a wrong or renamed field shows up as missing data, not as an error, so it's easy to miss.

### 2.4 Other teams open in My Leagues, with public data only
- **Decision:** My Teams is private to you; other teams' profiles are in My Leagues. They share components, and `own` switches the wording. Every loader checks access, not only the header.
- **Why:** keeping private reads out of the My Leagues loaders is safer than hiding them in the UI. `getPending` also refuses any team that isn't yours, and only moves Yahoo marks `successful` are shown.
- **Cost:** profile links and tabs aren't prefetched, because a 12-team league would mean dozens of Yahoo calls. A profile's first open shows a skeleton.

### 2.5 Win-loss per category is saved with the power rankings
- **Decision:** the league Stats tab works out each team's record per category from the same weekly scoreboards as the power rankings, and both are saved together.
- **Why:** a separate read would repeat about 20 scoreboard calls per league.
- **Cost:** values are compared as Yahoo displays them, so percentages that tie after rounding count as ties. Only final regular-season weeks count, so it lags during the week. Points leagues can need a second call per week. If any week's stats are missing, win-loss is left out rather than shown incomplete.
- **File:** `src/lib/my-leagues/power-rankings.ts`

### 2.6 One panel style, shared with Weekly Matchup
- **Decision:** My Teams, My Leagues and Weekly Matchup use one `Panel` (`src/components/dashboard/panel.tsx`): rounded outside, square inside, with the title in a gray strip and tables running edge to edge. `PanelGroup` joins related panels into one.
- **Why:** separate rounded cards broke up pages that are mostly tables, and the three apps show the same kinds of data.
- **Cost:** Draft Prep, the home page, menus and dialogs keep their rounded look, so `Segmented` and `TeamLogo` each have a prop for the other style.

### 2.7 On phones, tables fit the screen instead of scrolling sideways
- **Decision:** below 640px, standings and power rankings show one line per team: rank, name, record and win percentage. Draft picks keep every column with tighter spacing, except the round in auctions, where it means little. Rosters put the photo on the left, with the name and a line of stats beside it, and the Weekly Matchup schedule uses short names and one-letter days so a seven-day week fits. Weekly Matchup's tabs have short labels (`shortLabel` in `src/lib/fantasy/sections.ts`).
- **Why:** these tables ran off the right edge with nothing to show it: records were cut in half, rosters showed one stat of nine, and the schedule three days of seven.
- **Cost:** phones leave out managers, the streak, power rankings' real standing (its arrow moves next to the rank) and the schedule's game totals. Long team names are cut off. With more than 10 roster categories, as in football, stats wrap and repeat their labels. Weeks longer than seven days still scroll. Rosters are rendered twice, once per layout. League stats and the Weekly Matchup roster still scroll sideways.

## 3. Weekly Matchup

### 3.1 Totals, not per-game averages
- **Decision:** the roster shows totals for the week and the season, and Matchup Preview compares totals or averages per week.
- **Why:** Yahoo's saved totals have no games played. Per-game averages are a separate read, made only for the predictions (3.8, 3.10).
- **Also:** the original mock-up had Waiver Wire and Trade Targets tabs. They were removed because there was nothing to base suggestions on.

### 3.2 Player stats always name their period (bug fix)
- **Bug:** rosters were read without a stats `type`. Yahoo then sends today's stats for basketball and hockey, and this week's for football, which the app showed as "Season stats".
- **Decision:** always ask for a `type`, and leave stats out if Yahoo says they cover another period.

### 3.3 Game schedule from ESPN
- **Decision:** read who each team plays from ESPN's public scoreboard, and save it like the Yahoo data.
- **Why:** Yahoo's API has no schedule. ESPN covers all three sports in one format, with no key. NBA.com refused the request.
- **Cost:** it's undocumented and can change or stop; pages then leave the schedule out. Some team codes differ from Yahoo's (`ESPN_CODE` in `src/lib/schedule.ts`), and a wrong one shows as a team without games.

### 3.4 Schedule: match players to slots, and use each day's own lineup
- **Decision:** the tab matches players to lineup slots by position, not just by count. Every day except today has its own page (`/sit-start/<date>`) with that day's lineup. Hurt players are listed below the benched ones. Football lists only who is hurt or on bye, since its lineup is weekly.
- **Why:** two centers and one C slot is a decision even with other slots open. Slots change daily, so today's roster would name the wrong players as benched on other days.
- **Cost:** up to 6 extra Yahoo calls on a first visit, 3 at a time in their own `<Suspense>`. Past injuries aren't known, so a benched player who was hurt is listed too. The week strip counts past days with today's roster, so its numbers can differ from the lineup you had.
- **Files:** `src/lib/weekly-matchup/lineup.ts`, `src/app/weekly-matchup/[team]/sit-start/`

### 3.5 Live Matchup: "close" and games left are estimates
- **Decision:** one margin rule decides what's close in any league ([MATCHUP-RULES.md](MATCHUP-RULES.md)). Games left counts the fullest lineup each remaining day, for both teams.
- **Why:** leagues choose their own categories, so a fixed margin per category doesn't work.
- **Cost:** "close" ignores the games left, so gaps early in the week look more settled than they are. Today's games count even after they're played, since the saved schedule has no results.

### 3.6 Matchup Preview is its own tab
- **Decision:** the season comparison is separate from Live Matchup, with both teams on one spider chart. (A donut chart was tried for the season profile and removed.)
- **Why:** the two answer different questions, and strengths are easier to compare on the same axes. It adds no Yahoo call for anyone who has opened My Team.
- **Cost:** season totals include players a team has since dropped, and count players who are hurt now. A week that runs longer than usual still counts as one.

### 3.7 Basic prediction from season averages
- **Decision:** each category goes to the team with the better weekly average. Close ones are toss-ups; losing or winning all of them gives the worst and best case ([MATCHUP-RULES.md](MATCHUP-RULES.md)). The tab is hidden in leagues without categories.
- **Why:** it's easy to explain and adds no Yahoo calls.
- **Cost:** it ignores injuries, roster moves, this week's schedule and the score so far. Hiding the tab needs the league, so the tab bar waits for the same read as the header on a first visit.

### 3.8 Advanced prediction: the algorithm is in its own file
- **Decision:** `advanced-prediction.ts` has no Yahoo or UI code; `player-averages.ts` turns Yahoo's stats into its input. Rules, decisions and limits: [ADVANCED-PREDICTION.md](ADVANCED-PREDICTION.md).
- **Why:** the algorithm will change more than the rest.
- **Cost:** 9 Yahoo calls on a first visit, then hourly for today and the days to come. Lineups are saved per user until it's confirmed that everyone sees the same ones for future days. Basketball only: hockey's goalie averages can't be added up.

### 3.9 Recommendations judge a swap by the matchup
- **Decision:** a benched player is recommended when starting them raises the categories you'd win on average this week, not when their averages are better overall ([RECOMMENDATIONS.md](RECOMMENDATIONS.md)).
- **Why:** in a category league, a player's worth depends on what's close. It reuses the advanced prediction, so the two can't disagree, and adds no Yahoo calls.
- **Cost:** the spread and the smallest gain worth showing are judgment calls, not fitted to past results.

### 3.10 Live prediction: real results a whole day at a time
- **Decision:** Live Matchup adds up both teams' real stats for the days that are over and the advanced prediction for the rest ([ADVANCED-PREDICTION.md](ADVANCED-PREDICTION.md#live-prediction)). Finished days are read per day, not from the week's scoreboard.
- **Why:** the scoreboard includes today's games so far, and projecting today on top of it would count them twice.
- **Cost:** today's results count from the next morning. The tab makes up to 9 more Yahoo calls on a first visit; the lineups and averages are shared with Matchup Analysis.

## 4. Saved Yahoo data

How it works: [YAHOO-DATA.md](YAHOO-DATA.md).

### 4.1 Save every Yahoo read
- **Decision:** each read is saved in one Postgres table, and pages use the saved copy until it's due.
- **Why:** opening My Teams and clicking through the tabs took about 22 Yahoo calls, and revisiting a tab fetched it again.

### 4.2 Three refresh tiers
- **Decision:** weekly, daily or hourly, by how often the data really changes. Head-to-head standings only change when a week ends; points and rotisserie standings move daily; injuries and lineups change within a day.
- **Details:** the weekly cutoff lines up with Yahoo's week rollover. It's worked out with `Intl`, without a time-zone library, and was checked across both 2026 daylight-saving changes.
- **Cost:** weekly data can be a week old unless someone presses Refresh.

### 4.3 Refresh on first visit, no scheduled job
- **Decision:** the first visit after data is due fetches it with that visitor's token.
- **Why:** a scheduled job would need every user's Yahoo refresh token in the database, which is a security cost.
- **Cost:** that visit waits on Yahoo, behind placeholders.

### 4.4 Versioned copies, and old data over errors
- **Decision:** saved copies carry a version, and bumping it makes old ones unreadable. If Yahoo fails and a copy exists, the old copy is shown.
- **Why:** a parser fix has to replace what the old parser saved. Showing an old copy beats an error page.

### 4.5 Refresh button and "Yahoo data from" line
- **Decision:** each tab and league page shows when its data was fetched, with a button to fetch it again.
- **Why:** an escape hatch for mid-week changes, such as a trade.

### 4.6 One database query per page
- **Decision:** the header and tab load everything saved for the team, its league and the team list in **one** query (`scopeTo`).
- **Why:** separate lookups landed at different times and made the page fill in piece by piece.

### 4.7 `db()` reads the environment every time
- **Decision:** "no database" is never cached.
- **Why:** if a page ran before `DATABASE_URL` was added, nothing was saved until a full restart.

### 4.8 League-wide data is shared
- **Decision:** data every league member can see is saved once per league, only through `sharedRead` (`src/lib/yahoo/team.ts`).
- **Why:** two league mates opening the same team shouldn't each call Yahoo.
- **Safety:** `sharedRead` checks league membership before serving a saved row ([how it works](YAHOO-DATA.md#who-can-see-what)). Shared rows hold no viewer-specific fields. Compare 1.4.
- **Cost:** someone who leaves a league can read its shared data until their team list refreshes (weekly).

## 5. Page loading

### 5.1 Each tab has its own loading boundary
- **Decision:** each tab page renders a placeholder straight away and streams its content inside `<Suspense>`, with no `loading.tsx`.
- **Why:** Next 16's dev check flagged that tab pages blocked navigation, and the blank `loading.tsx` was one more visible stage.
- **Cost:** not-found pages return HTTP 200, not 404, because the page has started streaming before the team or league is checked. Visitors still see the not-found page, and Next marks it `noindex`.

### 5.2 Placeholders match what replaces them
- **Decision:** skeletons are the same size as the real header, tabs and cards. `/my-teams`, `/my-leagues` and `/weekly-matchup` show the destination page's placeholders while they look up where to redirect.
- **Why:** nothing moves when the content arrives, and the app's title doesn't flash where the team name then appears.
- **Cost:** signed-out visitors see the placeholder for a moment before the sign-in prompt. Weekly Matchup and leagues hide a tab in some leagues, so their tab bar needs a placeholder too.

### 5.3 Fade in, no slide, and a reserved scrollbar
- **Decision:** tab content fades in over 0.2s. The scrollbar's space is always reserved (`scrollbar-gutter: stable` in `globals.css`).
- **Why:** pages shifted sideways on Windows as the scrollbar came and went between short placeholders and long content. The slide animation looked like the cause and wasn't, but it could replay when streamed content arrived, so it stayed out.
- **Cost:** short pages have an empty strip on the right.

### 5.4 Load My Teams ahead of the click
- **Decision:** loaders are `'use cache: private'` with a 5-minute browser lifetime, and links into My Teams use `prefetch={true}`.
- **Why:** this is Next 16's documented way to make signed-in pages instant, and nothing is kept on the server. It replaced a warm-up step that loaded all four tabs on entering a team.
- **Cost:** background requests; see the first two risks below.

### 5.5 Next's internal errors are rethrown
- **Decision:** `rethrowNextErrors()` runs first in every `catch` around data loading. It covers `unstable_rethrow` plus the Neon driver's `sourceError`.
- **Why:** Next cuts off prefetch renders, and our catches treated that as a broken database: they logged warnings and wasted Yahoo calls.

### 5.6 The team menu is placed by script
- **Decision:** JavaScript positions the team and league switcher's menu under its button (`src/components/dashboard/team-switcher.tsx`).
- **Why:** with CSS anchor positioning, it opened in the top-left corner because the anchor didn't resolve in the browser.

### 5.7 The home page fits one screen
- **Decision:** team cards show only the logo, team and league, and apps are slim buttons with an icon, name and tagline. On phones, each sport's teams stay on one line that swipes sideways.
- **Why:** the page is for getting to a team or app, and it used to take a scroll to reach the apps. Rank and record are one click away in My Teams.
- **Cost:** full app descriptions only show inside each app. On phones, a sport's third team is only partly visible until you swipe. With a small window, the page still scrolls.

### 5.8 One icon for the home screen, tab and header
- **Decision:** a basketball, football and puck, white on black. The 16px tab icon drops the seams and laces. The icon files and the manifest load without an invite code, listed by exact path in `src/proxy.ts`.
- **Why:** phones had no icon to use on the home screen. Browsers fetch the manifest without cookies, so the gate would redirect it to the invite page. The files hold only the site's name and picture.
- **Cost:** adding a sport means redrawing the icon. On a home screen it's a shortcut that opens in the browser (`"display": "browser"`), not a separate app window, where people might have to enter their code and sign in again.

## Known risks

| Risk | Impact | What to do |
|---|---|---|
| **Prefetching makes background requests.** Each prefetched link is a server invocation and a database read. | Grows with teams and users; counts against Vercel and Neon free-tier limits | Watch usage. If needed, use plain links for the home team cards, or prefetch on hover. |
| **Weekly burst.** The first home visit after the cutoff loads every team's Overview. | About 4 Yahoo calls per team at once. Yahoo publishes no rate limit and throttles "excessive" use. | Fine for a few users. With many, stagger refreshes. |
| **Error results stay in the browser for 5 minutes,** like any other. | After a Yahoo hiccup, the error can persist while clicking around | Refresh, sign-in and sign-out clear it |
| **Yahoo's JSON and ESPN's schedule are undocumented.** | A change shows up as missing data, not an error | Check with `/api/yahoo/raw` |
| **Newer Next 16 features and internals:** `partialPrefetching`, `use cache: private`, `instant`, `unstable_rethrow`, how prefetches are cut off. | A Next upgrade could change behavior | Re-check prefetching and the logs after upgrades |
| **`instant = false`** on the app layouts and entry pages turns off Next's dev checks for entering them. | Regressions there aren't flagged | Tab-to-tab navigation is still checked |
| **No automated tests.** | Regressions rely on manual testing | See follow-ups |
| **Invite codes have no rate limit.** | Low: each generated code is 24 random characters | Keep codes long. Add a Vercel Firewall rule on `/api/access` if the site gets wider use. |
| **Neon's free tier sleeps when idle.** | The first query afterwards is slower | Accept it, or pay for a tier that doesn't |

## Follow-ups

- Compare raw team details for an owner and a league mate. If they match, use `sharedRead`.
- Stop caching error results in the loaders.
- Add tests for `weekCutoff`, the parsers and `cached()`, plus an end-to-end check of instant tab switches.
- Request Yahoo's `openid` scope. Its ID token should carry a real user ID, so saved data would follow a person across devices (1.4).
- Remember the last team viewed. Each app opens your first team or league.
- Add an `.env.example`.
- Improve the prediction and recommendations: see "Later, maybe" in [ADVANCED-PREDICTION.md](ADVANCED-PREDICTION.md) and [RECOMMENDATIONS.md](RECOMMENDATIONS.md).
