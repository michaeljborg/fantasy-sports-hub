<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Fantasy Sports Hub

Setup, layout and Yahoo endpoints: README.md. Past decisions and why: docs/REVIEW.md.
Read the relevant REVIEW section before changing auth, saved data or page loading.
Read docs/YAHOO-DATA.md before adding or changing any Yahoo read: one call per refresh period, saved and reused by everyone who can see it.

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
- Changed a saved data shape or parser? Bump `VERSION` in `src/lib/yahoo/snapshots.ts`.

## Code patterns

- `src/app`: thin pages. `src/lib`: data and logic. `src/components`: UI.
- Yahoo-backed pages follow `src/app/my-teams/[team]/page.tsx`: placeholder, `<Suspense>`, then a `'use cache: private'` loader.
- In a `catch` around data loading, call `rethrowNextErrors(error)` first. For optional reads use `.catch(fallbackTo(value))`.
- Don't add `prefetch={true}` without counting the Yahoo calls it causes.
- Yahoo fields are optional. Check real responses with `/api/yahoo/raw` (dev only); don't guess field names.
- Default to Server Components; use `"use client"` only for interaction.
- Use color tokens from `src/styles/theme.css`, never raw colors. Support light and dark.
- Reuse `Panel`, `Empty`, `LoadError` and `TabSkeleton`.
- Show the Yahoo attribution wherever Yahoo data appears.
- Draft Prep and Weekly Matchup's `(sample)` tabs use mock data; don't present it as real.

## Docs

Plain and concise. Update README.md for behavior or setup changes, and docs/REVIEW.md for decisions (Decision / Why / Cost).
