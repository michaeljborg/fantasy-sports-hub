# Fantasy Sports Hub

Fantasy sports tools for your Yahoo basketball, football and hockey leagues. Sign in with Yahoo to see your teams and leagues. The site is invite-only: every page needs a personal invite code.

Built with Next.js 16, React 19 and Tailwind CSS 4.

## Docs

| Doc | What's in it |
|---|---|
| [INVITES.md](docs/INVITES.md) | Entering a code, adding and removing people, how the gate works |
| [YAHOO-DATA.md](docs/YAHOO-DATA.md) | Rules for reading from Yahoo, every endpoint, refresh times, sign-in |
| [REVIEW.md](docs/REVIEW.md) | Past decisions and why, known risks, follow-ups |
| [MATCHUP-RULES.md](docs/MATCHUP-RULES.md) | Weekly Matchup: likely win, toss-up or likely loss |
| [ADVANCED-PREDICTION.md](docs/ADVANCED-PREDICTION.md) | Weekly Matchup: the predictions from each day's lineup, before and during the week |
| [RECOMMENDATIONS.md](docs/RECOMMENDATIONS.md) | Weekly Matchup: who to start and sit |

## Apps

| App | URL | Data |
|---|---|---|
| My Teams | `/my-teams/<team>` | Yahoo |
| My Leagues | `/my-leagues/<league>` | Yahoo |
| Weekly Matchup | `/weekly-matchup/<team>` | Yahoo, and ESPN for the game schedule |
| Draft Prep | `/draft-prep/<sport>` | Mock; nothing is saved |
| Hall of Fame | `/hall-of-fame` | Placeholder page |

### My Teams

Your own teams.
- **Overview:** this week's opponent, standings, team status and season stats
- **Roster:** players by slot, with injuries and season stats
- **Draft:** your picks, and which are still on your roster
- **Activity:** pending claims and offers, plus completed adds, drops and trades

### My Leagues

- **Overview:** standings and settings
- **Power Rankings:** standings by all-play record, as if every team played the whole league each week. Points leagues compare weekly points; category leagues count each category as its own result. Regular season only. ▲/▼ is the difference from the real standings, and the dashed line is the playoff cutoff.
- **Stats** (not football): every team's win-loss record per category (head-to-head leagues) and season totals, sortable by column

Each team has a profile (`/my-leagues/<league>/teams/<number>`) with the same tabs as My Teams, but public information only. Your own team opens in My Teams.

### Weekly Matchup

Your own teams, in all three sports.
- **My Team:** this week's score, lineup decisions, waivers and how your season compares with your opponent's, your roster's stats this week and this season, and your league rank per category
- **Matchup Preview:** both teams' seasons side by side, as totals or per week
- **Matchup Analysis** (category leagues, after the first full week): the predicted score with a worst and best case. Basketball adds an advanced prediction and sit / start recommendations.
- **Live Matchup:** the score so far, a live prediction of the final score (basketball category leagues: real results plus projections for the days left), categories grouped into Winning, Close and Losing, what it takes to flip the close ones, and games left
- **Schedule:** for each day, how many players have a game, who won't fit in the lineup and who was benched. Pick a day to see its lineup. It also lists everyone who is hurt. Football sets one lineup a week, so it shows only the games and who is hurt or on bye.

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
   | `ACCESS_CODES` | Optional locally: leave it empty and `pnpm dev` turns the invite gate off. Format: [INVITES.md](docs/INVITES.md). |

3. **Database (optional):** create a free Postgres database at https://neon.com (US East region), put its `postgresql://…` string in `DATABASE_URL`, then run `pnpm db:setup`. Keep the string private; it contains the password.
4. **Run:** `pnpm install`, then `pnpm dev:https`, and open https://localhost:3000. Accept the self-signed certificate warning once.

| Script | What it does |
|---|---|
| `pnpm dev:https` | Dev server over HTTPS. Needed to sign in: Yahoo only redirects to HTTPS. |
| `pnpm dev` | Dev server over HTTP |
| `pnpm build` / `pnpm start` | Production build / run it (http://localhost:3000; an existing sign-in still works) |
| `pnpm lint` | ESLint |
| `pnpm db:setup` | Create the database table (safe to re-run) |

**Choppy animations on Windows?** Open `chrome://gpu`. If compositing and rasterization say "Software only", turn on hardware acceleration in Chrome's settings. `next dev` also adds some overhead; `pnpm build` and `pnpm start` are closer to the deployed site.

## Deploying to Vercel

Pushing to `main` deploys to production. Set these in **Project → Settings → Environment Variables** for Production and Preview, and redeploy after changing one:
- `YAHOO_CLIENT_ID`, `YAHOO_CLIENT_SECRET`, `SESSION_SECRET`, `DATABASE_URL`: as in `.env.local`.
- `YAHOO_REDIRECT_URI`: that deployment's `/api/auth/yahoo/callback` URL. Add the same URI to the Yahoo app.
- `ACCESS_CODES`: required. Without it, nobody can get in.

Previews need both your Vercel login and an invite code.

## Project layout

```
db/, scripts/            Database table, and the script that creates it
src/
  proxy.ts               Runs before every request: invite gate, Yahoo token refresh
  app/                   Pages and routes, one folder per app
    access/, api/access/ Invite code form, and the route that checks codes
    api/auth/yahoo/      Sign-in, callback, sign-out
    api/yahoo/raw/       Dev-only raw Yahoo JSON viewer
  components/            UI: one folder per app, plus dashboard/ and ui/ for shared pieces
  lib/                   Data and logic
    my-teams/, my-leagues/, weekly-matchup/
                         Each app's loaders and logic
    draft/               Draft Prep (mock data)
    fantasy/             Sport IDs, Weekly Matchup tabs and URLs
    yahoo/               Yahoo sign-in, API client, parsing, saved data
    schedule.ts          Pro game schedule (ESPN)
    access.ts            Invite codes and the access cookie
    apps.ts              Apps shown on the home page
    db.ts                Neon Postgres client
    next-errors.ts       Rethrows Next's internal errors inside catch blocks
  styles/                Color tokens and animations
```
