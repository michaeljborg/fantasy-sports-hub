# Sit / start recommendations

How the Recommendations panel on Matchup Analysis decides. It builds on the [advanced prediction](ADVANCED-PREDICTION.md) and is for basketball category leagues. Why it's built this way: [REVIEW](REVIEW.md), 3.9.

## The idea

On busy days you have to bench someone with a game. This looks at who you're benching from today on, and checks whether your week would look better with them in the lineup.

**"Better" means better for this matchup, not better overall.** A category league is won by category. If you already lead points by 100, a scorer adds nothing, and a player with fewer points but more steals may be the right start.

## Steps

1. **Find the benched games.** For today and each day left, everyone on your bench who has a game that day, isn't ruled out and has averages. Often a few a week, sometimes none.
2. **List the possible swaps.** Each of them in for each starter that day, or into an open slot. The new lineup has to fit your league's slots, using each player's eligible positions.
3. **Work out each swap.** Add the benched player's averages for that game to your projected week, and take away the starter's. A starter with no game, or who is ruled out, costs nothing to sit.
4. **Score it.** Compare the categories you'd win on average before and after (see below).
5. **Keep the best one, then look again.** The best swap is applied before the next is judged, because each one changes what's close. It stops when no swap gains at least 0.05 categories.

If two swaps gain the same, it picks the one that needs fewer moves. Nobody is moved twice on the same day.

## Scoring a swap

Each category gets a chance of winning it, from your projected gap. Even is 50%, and it climbs towards 100% as your lead grows. The gap is measured against how much such a stat swings: 3 × the toss-up margin in [MATCHUP-RULES](MATCHUP-RULES.md).

Points against an opponent projected for 500:

| Your projection | Chance |
|---|---|
| 490 | 35% |
| 500 | 50% |
| 505 | 58% |
| 520 | 78% |
| 560 | 98% |

Adding up the chances gives the categories you'd win on average. A swap's gain is how much that total goes up.

So 10 more points are worth 15 percentage points going from 490 to 500, and almost nothing at 560. Turnovers count the other way, and a poor shooter costs you FG%.

## On the page

- **Predicted now / With these changes:** the advanced prediction's score, before and after every swap. It can stay the same: a swap may improve your chances in a category without changing who is ahead.
- **Each swap:** the day, who to start, who to sit, and what it does to your projected week. Green helps you, red hurts.
- **"Needs another starter to change slots":** the benched player can't take that slot directly, so another starter has to change slots too.

## Decisions

| Decision | Why |
|---|---|
| Judge by the matchup, not overall averages | See [the idea](#the-idea). It also uses the same numbers as the prediction above it, so the two can't disagree. |
| Use chances, not the predicted score | One game rarely flips a category on its own. Going only by the score would hide most useful swaps. |
| At least 0.05 categories | Below that, two players are about even and the advice would be noise. |
| Suggest open slots and starters without a game too | They're the easiest gains, and common on days you haven't set yet. |
| Only your lineup | Your opponent's is used as they've set it. |

## Known limits

- **Today's games may have started.** The schedule has no times, so a swap for today can be one Yahoo has already locked.
- **Questionable players (GTD) count as playing,** on both sides of a swap. Their status shows next to the name: check it before you start them.
- **Players without averages** are never recommended. If they have a game, they aren't swapped out either.
- **Best swap first isn't always the best combination.** Two swaps that only pay off together can be missed.
- It has the prediction's limits too: season averages only, no recent form or opponent strength, and no results from this week so far.
- The 3 × margin and the 0.05 are judgment calls. They haven't been tested against past results.

## Code

The algorithm is all in `src/lib/weekly-matchup/recommendations.ts`: plain functions, with no Yahoo reads or UI.

| Part | Does |
|---|---|
| `recommend()` | Steps 1 to 5 |
| `winChance()` | The chance of winning one category |
| `SPREAD` | How much a stat swings, in toss-up margins (3) |
| `MIN_GAIN` | The smallest gain worth showing (0.05) |

It borrows `projectTeam` and `compareProjections` from the advanced prediction, `canStart` and `maxStarters` from `lineup.ts`, and `closeMargin` from `matchup.ts`. `loadAdvancedPrediction()` in `loaders.ts` runs it on the lineups and averages the prediction already loaded, so it makes no Yahoo calls of its own. `src/components/weekly-matchup/recommendations.tsx` shows it.

Update this page when you change a rule.

## Later, maybe

- Leave out games that have started.
- Show it on the Schedule tab.
- Count this week's results so far.
- Recent form instead of the whole season.
