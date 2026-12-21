# Review: Yahoo data, My Teams, My Leagues and page loading

The decisions behind the Yahoo integration, the My Teams and My Leagues apps, saved data, and how pages load. Each entry covers what was decided, why, and what it costs. Known drawbacks and suggested follow-ups are at the end.

Covers work up to the `my-league` merge (PR #8). As of 2026-12-01.

---

## 1. Yahoo sign-in and session

### 1.1 Session in an encrypted cookie, no auth database
- **Decision:** Yahoo's tokens are stored in one httpOnly cookie (`fsh_yahoo`), encrypted with AES-GCM using `SESSION_SECRET`.
- **Why:** it works the same locally and on Vercel, and needs no database for sign-in. Each browser has its own session, so league mates can sign in later without changes.
- **Cost:** the server can't act for a user who isn't on the site. That rules out scheduled jobs (see 3.3). Signing out only affects the current browser.
- **Files:** `src/lib/yahoo/session.ts`, `crypto.ts`, `oauth.ts`, `src/app/api/auth/yahoo/*`

### 1.2 Token refresh in the proxy
- **Decision:** `src/proxy.ts` refreshes the 1-hour access token before a page renders.
- **Why:** Server Components can read cookies but can't write them. The proxy runs before rendering and can set the cookie for both the page and the browser.
- **Cost:** the proxy now runs on every request except build assets, including prefetches, because it also checks the invite code (1.5). The token work only happens when the session cookie is present, and it's cheap when the token is still fresh.

### 1.3 Read-only access
- **Decision:** the Yahoo app is registered as Fantasy Sports **Read**.
- **Why:** the app only shows data. Lineup changes, adds and trades stay on Yahoo.
- **Cost:** moving any of those into the app later means re-registering with Read/Write.

### 1.4 Each sign-in gets its own private saved-data key (incident fix)
- **Incident (2026-11-28):** a second user signed in with their own Yahoo account on their own device and saw the owner's teams.
  - **Cause:** saved data was keyed by the Yahoo GUID from `/users;use_login=1`, but Yahoo masks it as `--hidden--` for **every** user. So all users shared one key, and the database served the owner's saved team list to everyone.
  - The database held 48 rows under the single key `--hidden--`.
  - An earlier attempt removed `use cache: private`. That wasn't the cause, and it was reverted.
- **Decision:** saved data is keyed only by `userId` in the encrypted session cookie (`src/lib/yahoo/session.ts`):
  - the real GUID, if Yahoo ever sends one (`g:…`), or
  - a random ID made at sign-in (`s:…`).
  - `realGuid()` rejects `--hidden--` and anything that isn't a plain alphanumeric ID.
  - The proxy gives older sessions a fresh key and drops a stored `--hidden--`.
  - No key means nothing is read or saved.
- **Cleanup:** snapshots moved to `v2`, and all `v1` rows were deleted.
- **Cost:** with a random key, saved data is per sign-in, not per person. A new device or a fresh sign-in starts with an empty cache.
- **Follow-up:** enable OpenID on the Yahoo app and request the `openid` scope. The `id_token`'s `sub` is then a real GUID, so one person's saved data follows them across devices.
- **Test:** `key-test` checks that two users with `--hidden--` get different keys, and that a refresh keeps the key.

### 1.5 Invite-only site, gated in the proxy
- **Decision:** every page and API route needs a personal invite code from the `ACCESS_CODES` env var (`name:code` pairs). Without a valid code, the proxy sends pages to `/access` and returns 401 for API routes. A valid code sets an encrypted, httpOnly cookie (`fsh_access`) for a year.
- **Why:** on the Hobby plan, Vercel's Deployment Protection only covers preview URLs, so the production URL was public. Protecting production with Vercel needs Pro, and every visitor would need a Vercel account. Yahoo masks user IDs (1.4), so an allowlist of Yahoo accounts isn't possible either.
- **Details:**
  - The cookie's code is checked against `ACCESS_CODES` on every request, so removing a code locks that person out at once.
  - With no codes set, the site is closed to everyone. The only exception is `next dev`, where the gate is off.
  - Codes under 16 characters are ignored, comparisons take constant time, and the return path after a code is limited to this site.
- **Cost:** adding or removing a person means editing the env var and redeploying. Codes are shared secrets, so anyone holding one gets in.
- **Files:** `src/lib/access.ts`, `src/proxy.ts`, `src/app/access/page.tsx`, `src/app/api/access/route.ts`. How-to: `docs/INVITES.md`.

---

## 2. My Teams and My Leagues

### 2.1 Scope: team data, not matchup data
- **Decision:** My Teams has four tabs (Overview, Roster, Draft, Activity). The only matchup content is a small "This week" card showing the opponent with no score. For your own teams it links to Weekly Matchup.
- **Why:** to keep the two apps separate. The card links across instead of duplicating the matchup view.

### 2.2 Home-page team cards open My Teams
- **Decision:** clicking a team on the home page opens it in My Teams. "View on Yahoo" moved into the team header.

### 2.3 URL slugs
- **Decision:** team keys become slugs with dashes: `478.l.14326.t.2` → `478-l-14326-t-2`.
- **Why:** dots in a path segment look like file extensions.
- **File:** `src/lib/my-teams/slug.ts`

### 2.4 Defensive parsing and a dev-only raw viewer
- **Decision:** every Yahoo field is optional and missing values are hidden. `/api/yahoo/raw?path=…` shows the raw JSON, in dev only.
- **Why:** Yahoo's docs only have 2019 XML samples, and many fields (injury status, FAAB, manager details) aren't documented. The raw viewer is how the parsers get checked against real responses.
- **Cost:** a wrong field name shows up as missing data, not as an error, so it's easy to miss.
- **Files:** `src/lib/yahoo/parse.ts`, `team.ts`, `src/app/api/yahoo/raw/route.ts`

### 2.5 My Leagues: public profiles, separate from My Teams
- **Decision:** other teams open in their own app, with public data only. My Teams stays private to you. Both share components; `own` switches the wording.
- **Why:** keeping private reads out of the My Leagues loaders is safer than hiding them in the UI. `getPending` also refuses any team that isn't yours, and only moves Yahoo marks `successful` are shown.
- **Also fixed:** My Teams only checked ownership in the header, so tabs still loaded for other teams. Every loader checks now.
- **Cost:** profile links and tabs aren't prefetched, because a 12-team league would mean dozens of Yahoo calls. A profile's first open shows a skeleton.
- **Files:** `src/lib/my-leagues/`, `src/components/my-leagues/`, `src/app/my-leagues/`

### 2.6 League stats: win-loss is computed and saved with the power rankings
- **Decision:** the Stats tab works out each team's record per category by comparing the two teams in every matchup, from the same weekly scoreboards as the power rankings. Both are saved in one snapshot. Totals reuse the saved season totals.
- **Why:** the app had no per-category record to read, and a separate read would repeat about 20 scoreboard calls per league.
- **Cost:** values are compared as Yahoo displays them, so percentages that tie after rounding count as ties. Win-loss covers final regular-season weeks only, so it lags during the week while totals refresh daily. Where the scoreboard has no stats (points leagues), each week needs a second call; if any week's stats are missing, win-loss is left out rather than shown incomplete.
- **Files:** `src/lib/my-leagues/power-rankings.ts`, `src/components/my-leagues/league-stats.tsx`

### 2.7 Weekly Matchup: built one tab at a time
- **Decision:** My Team, Schedule (then called Sit / Start) and Matchup were moved from mock to real Yahoo data, for basketball, hockey and football. Tabs still on mock data were labeled "Sample" until the last one was done. The mock Waiver Wire and Trade Targets tabs were removed.
- **Why:** one tab at a time keeps changes small, and the mock pages were the reference for the next ones. The labels stop made-up numbers being read as your team's.
- **Changed from the mock:**
  - The Schedule tab matches players to lineup slots by position, instead of only comparing counts: two centers and one C slot is a decision even with other slots open. Football counts starters who are hurt or on bye, since its lineup is weekly. It counts who has to sit but doesn't pick: without games played there's no per-game average to compare daily players by.
  - Totals instead of per-game averages: the saved Yahoo data has no games played.
  - The waiver pickup and trade target tiles became waiver status and weakest categories, since there's nothing to base suggestions on yet.
- **Cost:** the score and weekly stats can be up to an hour old; Refresh updates them.
- **Files:** `src/lib/weekly-matchup/`, `src/components/weekly-matchup/`, `src/app/weekly-matchup/`

### 2.8 Player stats always name their period (bug fix)
- **Bug:** rosters were read from `/roster/players/stats` with no `type`. Yahoo then sends today's stats for basketball and hockey, and this week's for football, so My Teams and team profiles showed those as "Season stats".
- **Decision:** ask for `type=season` or `type=week` explicitly, and leave stats out if Yahoo says they cover another period. The saved rosters' kind is now `roster-v2`, so the wrong ones are never read.
- **Files:** `src/lib/yahoo/team.ts`

### 2.9 Game schedule from ESPN
- **Decision:** read who each team plays each day from ESPN's public scoreboard, and save it once per league and week with the Yahoo data. Refreshes daily.
- **Why:** The Schedule tab needs a game schedule and Yahoo's API has none. ESPN covers all three sports in one format, with no key. NBA.com refused the request.
- **Cost:** it's undocumented and can change or stop; the page then leaves the schedule out. Team codes differ from Yahoo's in a few places (`ESPN_CODE`), and a wrong one would show as a team without games.
- **Files:** `src/lib/schedule.ts`, `src/lib/weekly-matchup/lineup.ts`

### 2.10 Each day's lineup has its own page
- **Decision:** each day of the week opens at `/sit-start/<date>`, except today, which is the tab itself. It shows the same schedule, with the players in the slots they have that day. The rest of the tab sits in a layout, so only the schedule changes.
- **Why:** the Benched panel lists who sat each day, which needs the lineup you really had: slots change daily, so today's roster would name the wrong players. Each past day is one Yahoo call, saved and shared by the panel and the day's page.
- **Changed:** days to come used today's lineup, so a player benched today was listed on later days they start. They now use that day's lineup, from the reads the advanced prediction saves (2.14). Those days can be opened too; before, only past days could.
- **Cost:** the first visit makes up to 6 extra Yahoo calls (3 at a time, in their own `<Suspense>`), one per day other than today. Days to come are read again hourly. Refresh fetches them again. Past injuries aren't known, so a benched player who was hurt is listed too. Only days of the current week can be opened. The strip counts past days with today's roster, so its numbers can differ from the lineup you had.
- **Files:** `src/app/weekly-matchup/[team]/sit-start/`, `src/components/weekly-matchup/sit-start.tsx`

### 2.11 Live Matchup: "close" and games left are estimates
- **Decision:** the Live Matchup tab compares the two teams from the saved scoreboard. A category is "close" when the gap is within 0.4 × the square root of the average total (at least 1), .015 for percentages, or 5% for averages such as goals against. Games left counts the fullest lineup each remaining day, for both teams. Points leagues show the points and games left only. Until both teams have a value, a category shows 0 for what's missing, sits under Close as "Pending", and isn't added to the score.
- **Why:** the mock had a fixed margin for each of its nine basketball categories. Leagues choose their own categories, so one rule has to work for all of them; it gives about the same margins as the mock did.
- **Cost:** "close" ignores the games left and the day of the week, so gaps early in the week look more settled than they are. Percentages are recognized by how Yahoo writes them. Today's games count even after they're played, since the saved schedule has no results. The opponent's roster is one more Yahoo call.
- **Files:** `src/lib/weekly-matchup/matchup.ts`, `lineup.ts`, `src/components/weekly-matchup/matchup-view.tsx`

### 2.12 Matchup Preview is its own tab
- **Decision:** the season comparison has its own tab before Live Matchup, which only covers this week. Both teams share one spider chart instead of having one each.
- **Why:** the two answer different questions, and a tab has its own URL and loads only what it needs. Strengths are easier to compare on the same axes. It reads the weekly opponent and the league totals My Team already saves, so it adds no Yahoo call for anyone who has opened My Team.
- **Averages** are per week, not per game: Yahoo's saved totals have no games played. Totals are divided by the weeks so far, counting part of the current one, so category ranks and the chart stay the same.
- **Cost:** season totals include players a team has since dropped, and count players who are hurt now. A week that runs longer than usual still counts as one.
- **Files:** `src/app/weekly-matchup/[team]/matchup-preview/`, `src/components/weekly-matchup/matchup-preview.tsx`, `src/components/dashboard/radar-chart.tsx`

### 2.13 Matchup Analysis: a basic prediction from season averages
- **Rules:** [MATCHUP-RULES.md](MATCHUP-RULES.md)
- **Decision:** each category goes to the team with the better weekly average. Categories within the "close" margin (2.11) are toss-ups; losing or winning all of them gives the worst and best case. The tab is hidden in leagues without categories, like the league Stats tab in football.
- **Why:** it's easy to explain, and it uses the same saved reads as the Preview, so it adds no Yahoo calls.
- **Cost:** it ignores injuries, roster moves, this week's schedule and the score so far. Real weeks vary more than the margin allows for, so the actual score can fall outside the worst and best case. Hiding the tab needs the league, so the tab bar now waits for the same read as the header on the first visit.
- **Files:** `src/lib/weekly-matchup/prediction.ts`, `src/components/weekly-matchup/matchup-analysis.tsx`

### 2.14 Advanced prediction: averages from Yahoo, algorithm in its own file
- **Decision:** the algorithm (`advanced-prediction.ts`) has no Yahoo or UI code; `player-averages.ts` turns Yahoo's stats into its input. Rules, decisions and limits: [ADVANCED-PREDICTION.md](ADVANCED-PREDICTION.md).
- **Why:** the algorithm will change more than the rest. Yahoo has per-game averages (`type=average_season`, checked against a real response), so games played aren't needed.
- **Changed:** it first used today's lineup for the whole week, which dropped every game of players benched today. It now reads each day's lineup.
- **Cost:** 9 Yahoo calls on a first visit: one per day for both lineups (3 at a time, in their own `<Suspense>`), and 2 for averages. After that, today and the days to come are read again hourly. Lineups are saved per user until it's confirmed that everyone sees the same ones for future days. Basketball only: hockey's goalie averages can't be added up.
- **Files:** `src/lib/weekly-matchup/advanced-prediction.ts`, `player-averages.ts`, `src/components/weekly-matchup/advanced-prediction.tsx`

### 2.15 Recommendations judge a swap by the matchup
- **Decision:** a benched player is recommended when starting them raises the categories you'd win on average this week, not when their averages are better overall. Rules, decisions and limits: [RECOMMENDATIONS.md](RECOMMENDATIONS.md).
- **Why:** in a category league a player's worth depends on what's close. Points don't help if you already win points by 100. It reuses the advanced prediction, so the two can't disagree.
- **Cost:** no extra Yahoo calls. The spread and the smallest gain worth showing are judgment calls, not fitted to past results.
- **Files:** `src/lib/weekly-matchup/recommendations.ts`, `src/components/weekly-matchup/recommendations.tsx`

---

## 3. Saved Yahoo data (Neon Postgres)

### 3.1 Save every Yahoo read
- **Decision:** each read is saved (per user, or per league, see 3.8) in one table, `yahoo_snapshots`, keyed by the session's private key (1.4), kind and team or league key. Pages use the saved copy until it's due.
- **Why:** before this, opening My Teams and clicking through the tabs took about 22 Yahoo calls, and revisiting a tab fetched it again.
- **Files:** `src/lib/yahoo/snapshots.ts`, `src/lib/db.ts`, `db/schema.sql`

### 3.2 Three freshness tiers

| Data | Refreshes | Reason |
|---|---|---|
| Team list, this week's opponent, draft; standings and settings (head-to-head) | Weekly: Monday 6:00 AM ET (Tuesday for football) | Head-to-head standings only change when a week ends; the cutoff lines up with Yahoo's week rollover. |
| Season stats, team details; standings and settings (points, roto) | Daily: 6:00 AM ET | These change during the week. |
| Roster, moves, pending | At most hourly | Injuries, lineups, moves and waiver claims change daily. |

The cutoff is worked out with `Intl` (no time-zone library) and was tested across both 2026 daylight-saving changes.

### 3.3 Refresh on first visit, no scheduled job
- **Decision:** the first visit after data is due fetches it with that visitor's token and saves it.
- **Why:** a scheduled job would need every user's Yahoo refresh token stored in the database, which is a security cost. It would also only run once the app is deployed.
- **Cost:** the first visit after a cutoff waits on Yahoo.

### 3.4 Snapshot versioning and stale fallback
- **Decision:** a `VERSION` prefix sits on each kind. If Yahoo fails and an old copy exists, the old copy is shown.
- **Why:** bumping `VERSION` after a parser fix makes every old snapshot stale at once. Showing an old copy beats showing an error page.

### 3.5 Refresh button and "Yahoo data from" line
- **Decision:** each tab and league page shows when its data was fetched. Refresh deletes the saved data for the team, this week's opponent and their league (or just the league, on a league page), plus your team list, then re-renders the page. Shared copies under 5 minutes old are kept.
- **Why:** an escape hatch for mid-week changes, such as a trade.

### 3.6 One database query per page
- **Decision:** on team pages, the header and the tab load everything saved for the team, its league and the team list in **one** query (`scopeTo`). League pages do the same for the league and the team list.
- **Why:** separate lookups landed at different times and made the page fill in piece by piece.

### 3.7 `db()` reads the env every time
- **Decision:** the client is only created when `DATABASE_URL` is set, and "no database" is never cached.
- **Why:** it used to cache "no database" if a page ran before the URL was pasted in, so nothing was saved until a full restart.

### 3.8 League-wide data is shared
- **Decision:** data every league member can see is saved once, under `user_guid = 'shared'`. Reads stay private unless they go through `sharedRead` (`team.ts`).
- **Why:** two league mates opening the same team shouldn't each call Yahoo.
- **Safety:** a saved row is served without Yahoo checking the viewer, so `sharedRead` first confirms through the viewer's own team list that they're in the league, taking the league from the data's key. Shared rows hold no viewer-specific fields (`isMe` was removed). Compare 1.4.
- **Not shared yet:** team details, until raw responses for an owner and a league mate are compared.
- **Cost:** someone who leaves a league can read its shared data until their team list refreshes (weekly).

---

## 4. Page loading

### 4.1 Each tab has its own loading boundary
- **Decision:** each tab page renders its placeholder straight away and streams its content inside `<Suspense>`. The blank `loading.tsx` was removed.
- **Why:** Next 16's dev check flagged that tab pages blocked navigation. The blank box was also the first of several visible stages.

### 4.2 Placeholders the same size as the real content
- **Decision:**
  - The header skeleton matches the real header row heights.
  - The tab bar renders straight away, since it only needs the URL (except in Weekly Matchup and leagues, which hide a tab in some leagues; a placeholder shows until then).
  - The home-page skeleton matches the team-card grid.
- **Why:** so nothing moves when real content replaces a placeholder.

### 4.3 Short fade-in, no slide on My Teams tabs
- **Decision:** tab content fades in over 0.2s, which reduced-motion settings disable. The sideways slide was removed from My Teams tab pages.
- **Why:** the slide could replay when streamed content arrived. Note the diagnosis: the visible left-right movement turned out to be the scrollbar (4.4). Removing the slide didn't fix that.
- **Cost:** My Teams and Weekly Matchup tabs don't slide.

### 4.4 `scrollbar-gutter: stable`
- **Decision:** the scrollbar's space is always reserved, in `src/app/globals.css`.
- **Why:** this was the real cause of the shift. On Windows the scrollbar appeared and disappeared as short placeholders were swapped for long content, moving centered content sideways.
- **Cost:** short pages have an empty scrollbar-width strip on the right.

### 4.5 Load pages ahead of the click (`use cache: private` + `prefetch={true}`)
- **Decision:**
  - The home page's team list (`getAccount`) and every My Teams page loader (`src/lib/my-teams/loaders.ts`) are `'use cache: private'` with a 5-minute browser lifetime.
  - Links into My Teams use `prefetch={true}`: home team cards, the tabs, and the team switcher.
- **Why:** this is Next 16's documented way to make signed-in pages instant. The result is kept only in the user's browser, never on the server.
- **Cost:** background requests; see Drawbacks.

### 4.6 Warm-up step removed
- **Decision:** the invisible step that loaded all four tabs on entering a team is gone.
- **Why:** prefetching the tab links does the same job. Keeping it would have made every prefetched team card load all four tabs from Yahoo.

### 4.7 Next's internal errors are rethrown
- **Decision:** `rethrowNextErrors()` runs first in every `catch` around data loading. It covers `unstable_rethrow` plus the Neon driver's `sourceError`.
- **Why:** prefetch renders get cut off by Next, and our catches treated that as a broken database. They logged warnings and wasted Yahoo calls.
- **File:** `src/lib/next-errors.ts`

### 4.8 App entry pages show the destination's placeholders
- **Decision:** `/my-teams` and `/my-leagues` show the team or league page's header and tab bar placeholders while they look up where to redirect. The app header appears only when there's nothing to open (signed out, error, no teams).
- **Why:** the "My Teams" / "My Leagues" title flashed where the team or league name then appeared.
- **Cost:** signed-out visitors see the placeholder for a moment before the sign-in prompt.

---

## Drawbacks and risks

| # | Drawback | Impact | Mitigation or follow-up |
|---|---|---|---|
| D1 | **Background requests from prefetching.** Every prefetched link is a server invocation plus a database read. | Low for one user. It grows with teams on screen and with users; it counts against Vercel and Neon free-tier limits and uses mobile data. | Watch usage after deploying. If needed, switch the home team cards to plain links, or prefetch on hover. |
| D2 | **Weekly Yahoo burst.** The first home visit after the cutoff fetches every team's Overview in the background. | About 4 Yahoo calls per team at once. Yahoo publishes no rate limit and throttles "excessive" use. | Fine for one user. League mates already reuse shared data (3.8). With many users, stagger refreshes. |
| D3 | **Weekly data can be a week old** (head-to-head standings, team list). Season stats, team details, and points and roto standings are now daily. | Some numbers lag until Monday or a Refresh. | Accepted (3.2). |
| D4 | **Browser copy is up to 5 minutes old,** and error states are cached for those 5 minutes too. | After a Yahoo hiccup, the error can persist while clicking around. | Refresh, sign-in and sign-out clear it. Could stop caching error results. |
| D5 | **Team details are still saved per user.** Other league data is now shared (3.8). | One extra Yahoo call per user, team and day. | Compare raw responses, then use `sharedRead`. |
| D6 | **First visit after a cutoff is slow.** No scheduled refresh. | That one visit waits on Yahoo, behind placeholders. | Accepted to avoid storing Yahoo tokens (3.3). |
| D7 | **Neon free tier scales to zero** after a period of inactivity. | The first query after idling can take noticeably longer. | Paid tier, or accept it. |
| D8 | **Relies on newer Next 16 features and internals:** `partialPrefetching`, `use cache: private`, `instant`, `unstable_rethrow`, the prefetch abort behavior. | A Next upgrade could change behavior. | Re-check prefetching and the `rethrowNextErrors` logs after upgrades. |
| D9 | **Parsers rely on undocumented Yahoo JSON.** | A field rename shows up as missing data, not an error. | Use `/api/yahoo/raw` to check, and bump `VERSION` after parser fixes. |
| D10 | **No database means no caching.** | Every visit calls Yahoo live. | Intended fallback; set `DATABASE_URL` everywhere the app runs. |
| D11 | **`instant = false` on the My Teams and My Leagues layouts** turns off Next's dev checks for entering those pages. | Future regressions there won't be flagged. | Tab-to-tab navigations are still checked. |
| D12 | **No automated tests.** Everything here was checked by hand, with build and lint, and one script for the week cutoff. | Regressions rely on manual testing. | Add tests for `weekCutoff`, the parsers and `cached()`, plus an e2e check of instant tab switches. |
| D13 | **Invite codes have no rate limit.** `/api/access` accepts unlimited guesses. | Low: each generated code is 24 random characters, far too many to guess. | Keep codes long. Add a rate limit (for example a Vercel Firewall rule on `/api/access`) if the site gets wider use. |

## Suggested follow-ups
1. Confirm team details can be shared (D5).
2. Don't cache error results in the private loaders (D4).
3. Add tests (D12).
4. Optionally add an `.env.example` template. For now the README lists the variables directly.
5. Improve the advanced prediction: see "Later, maybe" in [ADVANCED-PREDICTION.md](ADVANCED-PREDICTION.md).
