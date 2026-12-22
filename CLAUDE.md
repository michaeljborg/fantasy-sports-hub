# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Project rules (workflow, privacy, code patterns) are in AGENTS.md, imported here. Put new rules there; this file only adds commands and architecture.

@AGENTS.md

## Commands

```
pnpm dev:https              # dev server at https://localhost:3000; Yahoo sign-in only works over HTTPS
pnpm dev                    # HTTP, enough for anything that doesn't need sign-in
pnpm lint [path]            # ESLint, whole repo or one file/folder
pnpm exec next typegen      # regenerate route types
pnpm exec tsc --noEmit      # type check
pnpm build
pnpm db:setup               # create the snapshots table; safe to re-run, needs DATABASE_URL in .env.local
```

- There are no automated tests and no CI. Checks are lint, types, build and trying it by hand.
- `PageProps<"/route">` and `LayoutProps<"/route">` are generated. If `tsc` reports a route that "does not satisfy the constraint 'AppRoutes'", the types in `.next` are stale, usually after switching branches: run `next typegen`. Errors left in `.next/dev/types` come from the last `next dev` run; that folder is generated and safe to delete.
- In dev, every real Yahoo call is logged as `Yahoo GET <path>`. Use that to check a change doesn't add calls.

## Architecture

### Request flow

1. `src/proxy.ts` runs on every request except build assets: invite gate first, then the Yahoo session. It refreshes the access token and makes sure the session has a `userId`, because Server Components can't write cookies.
2. The page renders a same-size skeleton and streams its content inside `<Suspense>`.
3. A loader (`src/lib/<app>/loaders.ts`, `'use cache: private'`) checks access and gathers the page's reads. The result stays in the visitor's browser for 5 minutes, never on the server.
4. Reads (`src/lib/yahoo/api.ts`, `team.ts`) are wrapped in React `cache()`, so a layout and page share them, and go through `cached()` in `snapshots.ts`: a fresh Postgres row is returned, otherwise Yahoo is called with the visitor's token and the result saved.
5. `yahooGet()` (`client.ts`) makes the call and `parse.ts` flattens Yahoo's nested JSON.

So there are three cache layers: browser (5 minutes), request (React `cache()`), and database (weekly, daily or hourly). When data looks stale, work out which one is serving it. The Refresh button (`src/app/my-teams/actions.ts`) deletes the saved rows, then `refresh()` drops the browser copy and re-renders.

### Loaders

- `load()` in `src/lib/my-teams/loaders.ts` is the base for every app's loaders. It returns a `Loaded<T>` status (`ok`, `signed-out`, `not-found`, `error`) instead of throwing, since cached results must be plain data. Pages turn the status into a redirect, `notFound()` or `<LoadError>`.
- It also calls `scopeTo(leagueKey, teamKey)`, which makes all of the page's snapshot reads one database query. A key only joins that query if it is the league or team key, or starts with one plus `:` (e.g. `466.l.1.t.3:w6`).
- `loadMine` adds "is this your own team"; `loadProfile` (My Leagues) is for other teams and returns `null` for your own, which opens in My Teams.

### Access to saved data

Every access check rests on the visitor's own team list (`getMyTeams`), because Yahoo doesn't check anything when a saved row is served. How users, leagues and saved rows are matched: docs/YAHOO-DATA.md, "Who can see what".

### Snapshot versions

Bumping `VERSION` in `snapshots.ts` makes every saved row stale and refetches everything. When only one read's shape changes, version its own `kind` instead (e.g. `power-rankings-v…`).

### Keys and URLs

Yahoo keys look like `466.l.12345` (league) and `466.l.12345.t.3` (team). URLs use dashes instead of dots; convert with `src/lib/my-teams/slug.ts`, which also rejects malformed ones. A key contains the season's game ID, so it changes every season.

### Apps

- `src/lib/apps.ts` lists the apps for the home page and menu, with each one's accent token. Each app's tabs and URLs are in its `sections.ts`.
- My Teams, My Leagues and team profiles share components in `src/components/my-teams/`; the `own` prop switches the wording.
- `src/lib/fantasy/` holds shared types such as `SportId`, used by the Yahoo code too.
- Weekly Matchup's logic (`src/lib/weekly-matchup/`) is pure functions, apart from `loaders.ts`. Game schedules come from ESPN (`src/lib/schedule.ts`), the only source besides Yahoo, and are optional: pages must work without them.
- Draft Prep is separate from all of the above: client-side state in `src/components/draft/draft-state.tsx`, lost on reload, filled from `src/lib/draft/mock-*.ts`. Differences between sports belong in `src/lib/draft/sports.ts`.
- Leagues differ by sport and scoring type (categories, points, rotisserie). Use the helpers in `team.ts`, such as `isHeadToHead` and `isPointsLeague`, and don't assume a fixed set of categories.
