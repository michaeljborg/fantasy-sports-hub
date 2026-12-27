# Advanced prediction

How the advanced prediction on Matchup Analysis works, and the [live prediction](#live-prediction) on Live Matchup, which builds on it. Both are for basketball category leagues. Why it's built this way: [REVIEW](REVIEW.md), 3.8 and 3.10.

## The idea

The basic prediction compares season averages per week, so it treats every week the same. This one looks at the lineup set for each day, and counts the games each player starts.

> Cooper Flagg averages 20 points and starts 3 games this week, so he adds 60 points to his team's total.

Do that for every player and category, add it up for both teams, and compare. (Numbers in this document are made up.)

## Steps

1. **Read the lineup for each day of the week,** for both teams: as played for past days, as set in Yahoo so far for today and the days to come.
2. **Count each player's games.** A game counts if they're in a starting slot that day. A game on a day they're benched doesn't, and neither does one in an injured slot. The games are the same ones the Schedule tab shows.
   - Players ruled out don't count from today on. Questionable players (GTD) do.
   - Players added or dropped mid-week count only for the days they're on the roster.
3. **Project each player.** Per-game average × games, for every category.
4. **Add up the team.**
   - **Counting stats:** the sum of the players' totals.
   - **Percentages:** total makes ÷ total attempts. See below.
5. **Compare the teams.** The better total wins the category; fewer turnovers is better. Close ones are toss-ups, by the same margins as everywhere else ([MATCHUP-RULES](MATCHUP-RULES.md)).
6. **Score it.** Predicted, worst case and best case, counted as in the basic prediction.

### Example: a busy Wednesday

Your team has 13 players with a game on Wednesday and 10 starting slots, so you bench 3. Those 3 games are left out. The same 3 players still count on every other day they start.

| Player | Mon | Wed | Fri | Games counted |
|---|---|---|---|---|
| A | Starts | Starts | Starts | 3 |
| B | Starts | **Benched** | Starts | 2 |

### Why percentages use makes and attempts

Averaging players' percentages would count someone who takes 2 shots as much as someone who takes 20.

| Player | Per game | Games | Makes | Attempts |
|---|---|---|---|---|
| Starter A | 8 of 16 (.500) | 3 | 24 | 48 |
| Starter B | 1 of 2 (.500) | 4 | 4 | 8 |
| Starter C | 3 of 12 (.250) | 4 | 12 | 48 |
| **Team** | | | **40** | **104** |

The team's FG% is 40 ÷ 104 = **.385**. Averaging the three percentages would give .417.

## Live prediction

The advanced prediction, with real results for the days that are over:

> Your team has 412 points through Wednesday, and its starters project to 480 from Thursday on. The live prediction is 892.

1. **Days that are over:** both teams' real totals for each day, as Yahoo counted them. Players dropped since then are included.
2. **Today and the days left:** steps 1 to 4 above, for those days only.
3. **Add the two.** Percentages add the makes and attempts of both parts first, then divide.
4. **Compare and score it** as in steps 5 and 6, with the same margins.

A day is over at 6:00 AM US Eastern the next morning, because late games run past midnight. **Today is projected in full, even once games have started,** so the score at the top of the tab can be ahead of what the prediction knows until the next morning.

On the first day of the week it equals the advanced prediction. Once Yahoo has the week as final, it's hidden.

## Decisions

| Decision | Why |
|---|---|
| The advanced prediction covers the full week, from averages only. Real results only count in the live one. | One shows how the week should go, the other where it's heading. |
| The live prediction switches from projected to real a whole day at a time | Yahoo doesn't say which of today's games are over, so mixing the two could count a game twice or not at all. |
| Use each day's own lineup, not today's for the whole week | Who sits changes daily: a bench player on Monday often starts on Tuesday. |
| Trust the lineup as set, even if a benched player would fit in an open slot | It's what will happen unless someone changes it. The prediction follows when they do. |
| Same toss-up margins as the basic prediction | The two can be compared directly. |

## When the numbers change

- **Lineups and injuries:** saved for up to an hour. Refresh fetches them again right away, so use it after changing your lineup in Yahoo. Past days are saved for the week.
- **Averages:** saved for up to an hour. Refresh fetches them again, except copies under 5 minutes old.
- **Schedule:** daily, so postponed games drop out.
- **Results of finished days:** saved for the week. Refresh fetches them again, for example after a stat correction.

Days that aren't set yet give a low prediction, because players with a game may still be on the bench. The **Benched** column under Projected totals shows how many games that is.

## Known limits

- A team that sets its lineup day by day looks weaker early in the week than it will be. That can apply to your opponent too.
- A player dropped this week has no averages any more, so the games they started count as nothing.
- A player without season stats counts as nothing. The page names them under the totals (`noAverages`).
- Averages cover the whole season: no recent form, opponent strength, rest days or changes in role.
- Injured players who may return mid-week count for no games or, if questionable, for all of them.
- The margins haven't been tested against past results. The live prediction uses the same ones all week, though less can change near the end.

## Where the data comes from

Endpoints and refresh times are in [YAHOO-DATA](YAHOO-DATA.md#every-read).

**Lineups:** `getMatchupLineups()`, one call per day for both teams. Yahoo names the day in its answer, and the read fails if it's another day's lineup.

**Averages:** `getRosterAverages()`, turned into the algorithm's input by `src/lib/weekly-matchup/player-averages.ts`.

| Category | Yahoo stat | Example |
|---|---|---|
| Counting stats | The category's own stat | `10.4` |
| FG% | 9004003, makes/attempts per game | `4.1/10.0` |
| FT% | 9007006, makes/attempts per game | `1.1/1.6` |

- Yahoo rounds averages to one decimal. That's up to 10% off for a small one like 0.5 steals, and mostly evens out across a team.
- Other percentages and ratios (3PT%, A/T) are left out of the prediction: they can't be added up, and their makes and attempts haven't been checked.

**Results of finished days:** `getMatchupDayStats()`, one call per day for both teams. The read fails if it's not that day's stats, and the prediction does if a percentage comes without its makes and attempts. They use the same stat IDs as the averages.

## Code

The algorithm is all in `src/lib/weekly-matchup/advanced-prediction.ts`: plain functions, with no Yahoo reads or UI.

| Function | Does |
|---|---|
| `countGames(lineups, week)` | Step 2: the games each player starts and sits |
| `projectTeam(roster, categories, soFar?)` | Steps 3 and 4: each player's and the team's totals. `soFar` is the live prediction's real totals. |
| `compareProjections(categories, mine, theirs)` | Step 5: who wins each category, and the toss-ups |

It borrows three shared rules: which slots are starters (`groupOf`), who is ruled out (`canStart` in `lineup.ts`), and the margins (`isClose` in `matchup.ts`). Step 6 is `predict()` in `prediction.ts`.

The input is one `DayLineup` per day and team, then one `PlayerInput` per player: the games counted, and per-game averages by category ID, with percentages as makes and attempts. `loadAdvancedPrediction()` in `loaders.ts` puts it together, and `src/components/weekly-matchup/advanced-prediction.tsx` shows it. For the live prediction, that's `loadLivePrediction()` and `live-prediction.tsx`; `addDays()` in `player-averages.ts` adds up the finished days.

## Later, maybe

- Count today's finished games in the live prediction.
- Narrow the live prediction's margins as fewer games are left.
- Fill open slots on days that aren't set yet.
- Recent form instead of the whole season.
- Compare past predictions with results, and set the margins from that.
