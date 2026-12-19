# Yahoo data rules

How every feature must read from Yahoo. What each read returns and when it refreshes: [README](../README.md#how-yahoo-data-is-saved-and-loaded). Why it works this way: [REVIEW](REVIEW.md), section 3.

## The rule

**Call Yahoo once per refresh period, save the result, and serve everyone else the saved copy.**

1. Someone opens a page. If the saved copy is still fresh, they get it and Yahoo isn't called.
2. If it's missing or due, that visitor's request fetches it from Yahoo and saves it.
3. Everyone who opens it after that, until the next refresh is due, gets the saved copy.

Data the whole league can see is saved once per league, so one member's visit covers all of them. Private data is saved per user.

## Adding a new read

1. **Check for an existing read first.** If a saved read already has the data, or makes the same Yahoo calls, build on it. Example: win-loss per category is worked out from the scoreboards Power Rankings loads, and saved with them.
2. **Choose who it's saved for:**

   | Data | Use |
   |---|---|
   | Looks the same to every league member | `sharedRead` in `src/lib/yahoo/team.ts` |
   | League or team data that might differ by viewer, or you're unsure | `leagueRead` (saved per user) |
   | Private to one user, e.g. pending claims | `cached` without `shared`, after `assertMyTeam` |

3. **Choose the slowest refresh that's still useful:**

   | Tier | Due | For |
   |---|---|---|
   | `weekly` | Monday 6:00 AM ET (Tuesday for football) | Anything that only changes when a week ends. The default choice. |
   | `daily` | 6:00 AM ET | Numbers that change during the week |
   | `hourly` | An hour after the last fetch | Rosters, injuries, moves |

   Weekly reads need the league's `sport` (or `sportOf`), so football uses Tuesday.
4. **Wrap it in React `cache()`,** so a layout and page in the same request share one read.
5. **Load it through a `'use cache: private'` loader** built on `load()`. See `src/lib/my-leagues/loaders.ts`.
6. **Count the calls.** Know how many Yahoo calls a first visit makes. If it's one per week or per team, limit how many run at once (`mapLimit`) and don't prefetch links to it.
7. **Update the docs:** the endpoint and refresh tables in the README.

## Never

- Call `yahooGet` from a page, component or loader. It belongs in a fetcher behind one of the reads above. The only exception is the dev-only `/api/yahoo/raw`.
- Set `shared: true` outside `sharedRead`. It checks league membership, which Yahoo can't do when a saved copy is served.
- Save viewer-specific fields (e.g. `is_current_login`) in shared data.
- Change what's saved without making old copies unreadable: bump `VERSION` in `src/lib/yahoo/snapshots.ts`, or the version in that read's own `kind` (e.g. `POWER_RANKINGS_VERSION`).

## Checking it

In dev, each real call is logged as `Yahoo GET <path>`. Open the page, wait 5 minutes (your browser keeps its own copy that long) or use another browser, and open it again: the second visit should log nothing.

## When Yahoo is called more than once

- **Refresh button:** clears the saved copies for that team or league, so the next load fetches them again. Shared copies under 5 minutes old are kept.
- **Two people at the same moment:** if both open a page while its data is due, both fetch it. There's no lock; the last one saved wins.
- **Late results:** Power Rankings and win-loss re-check hourly while a finished week isn't final at Yahoo.
- **No database:** without `DATABASE_URL`, or while the database can't be reached, every read goes straight to Yahoo.
