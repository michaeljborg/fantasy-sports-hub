<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fantasy Sports Hub

Setup, apps and project layout: README.md. Read the matching doc before you change:

- **Any Yahoo read, or sign-in:** docs/YAHOO-DATA.md. One call per refresh period, saved and reused by everyone who can see it.
- **Auth, saved data or page loading:** the relevant section of docs/REVIEW.md (past decisions and why).
- **Weekly Matchup rules:** docs/MATCHUP-RULES.md, docs/ADVANCED-PREDICTION.md or docs/RECOMMENDATIONS.md.
- **The invite gate:** docs/INVITES.md.

## Workflow

- Pushing to `main` deploys to production. Work on a branch and open a PR.
- Commits: `type(scope): summary`, e.g. `feat(my-leagues): …`.
- Use pnpm. Ask before adding a dependency.
- Before finishing, run `pnpm lint`, `pnpm exec tsc --noEmit` and `pnpm build`. Report anything you couldn't check, such as Yahoo sign-in.
- Keep changes small and simple. Don't refactor unrelated code.

## Privacy and data (never break these)

- Private saved data is keyed only by the session's `userId`, never by a raw Yahoo GUID (`realGuid()` must validate it first). Yahoo masks GUIDs as `--hidden--`, which once leaked one user's teams to another.
- Yahoo data reads go through `cached()`. Only `sharedRead` in `src/lib/yahoo/team.ts` may set `shared: true`.
- Shared data must look the same to every league member. If unsure, keep it private.
- My Leagues shows public data only. Never import `getPending` there.
- Check access in the loader or read, not only in the UI or layout.
- Yahoo access is read-only. Tokens stay in the encrypted cookie, never in the database or logs.
- Never weaken the invite gate in `src/proxy.ts`.
- Changed a saved data shape or parser? Version that read's own `kind` (e.g. `roster-v2`), or bump `VERSION` in `src/lib/yahoo/snapshots.ts` if it affects every read.

## Code patterns

- `src/app`: thin pages. `src/lib`: data and logic. `src/components`: UI.
- Yahoo-backed pages follow `src/app/my-teams/[team]/page.tsx`: placeholder, `<Suspense>`, then a `'use cache: private'` loader.
- In a `catch` around data loading, call `rethrowNextErrors(error)` first. For optional reads use `.catch(fallbackTo(value))`.
- Don't add `prefetch={true}` without counting the Yahoo calls it causes.
- Yahoo fields are optional. Check real responses with `/api/yahoo/raw` (dev only); don't guess field names.
- Default to Server Components; use `"use client"` only for interaction.
- Use color tokens from `src/styles/theme.css`, never raw colors. Support light and dark.
- Reuse `Panel`, `PanelGroup`, `Empty`, `LoadError` and `TabSkeleton`.
- Show the Yahoo attribution wherever Yahoo data appears.
- Draft Prep uses mock data; don't present it as real.

## Docs

Plain and concise. Keep each fact in one doc and link to it from the others. Update with your change:

- **README.md:** what each app does, setup, project layout
- **docs/YAHOO-DATA.md:** endpoints, refresh times, how data is saved
- **docs/REVIEW.md:** decisions (Decision / Why / Cost), risks and follow-ups. Rewrite an entry that no longer holds instead of adding to it.
- **The Weekly Matchup docs:** when a rule changes
