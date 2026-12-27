# Matchup rules

How Weekly Matchup decides what is a likely win, a toss-up or a likely loss. Why it works this way: [REVIEW](REVIEW.md), 3.5 and 3.7.

These are rules of thumb, not probabilities. They haven't been tested against past results.

## Likely win, toss-up or likely loss (Matchup Analysis)

For each category, compare both teams' weekly averages this season:

1. **Toss-up:** the gap is within the margin below, whoever is ahead.
2. **Likely win:** the gap is bigger than the margin, and you have the better average.
3. **Likely loss:** the gap is bigger than the margin, and they have the better average.

"Better" follows the league's settings, so fewer turnovers is better. A category is left out if either team has no season value.

The advanced and live predictions use the same rules on each team's projected totals: [ADVANCED-PREDICTION](ADVANCED-PREDICTION.md).

## The margin

It depends on the kind of stat. "Average" is the average of the two teams' numbers.

| Kind | Example | Margin |
|---|---|---|
| Counting stats | PTS, REB, BLK | 0.4 × the square root of the average, and at least 1 |
| Percentages (decimals, average of 1 or less) | FG%, FT% | .015 |
| Other averages (decimals, average above 1) | Goals against | 5% of the average |

A gap exactly equal to the margin is a toss-up. Yahoo doesn't say which kind a stat is, so it goes by whether either value is written with decimals.

Counting stats at typical weekly sizes:

| Average per week | Toss-up if the gap is within |
|---|---|
| 1,000 (points) | 12.6 |
| 200 (rebounds) | 5.7 |
| 140 (assists) | 4.7 |
| 70 (turnovers) | 3.3 |
| 60 (threes) | 3.1 |
| 38 (steals) | 2.5 |
| 25 (blocks) | 2.0 |

Examples:
- **PTS, 1,000 vs 1,010:** the gap of 10 is within 12.7, so it's a toss-up.
- **REB, 200.5 vs 237.5:** the gap of 37 is over 5.9, so it's a likely loss.
- **FG%, .475 vs .460:** the gap is exactly .015, so it's a toss-up.

## Weekly averages

- **Counting stats:** season total ÷ weeks so far. The current week counts for the days finished: three days into week 9 is 8.43 weeks.
- **Percentages and other averages:** used as they are.
- **First week:** no predictions until one full week has been played.

## The three scores

| Score | How it's counted |
|---|---|
| Predicted | Every category, toss-ups included, goes to the better average. Exactly even is a tie. |
| Worst case | Likely wins stay wins. Every toss-up is a loss. |
| Best case | Likely losses stay losses. Every toss-up is a win. |

## Winning, Close and Losing (Live Matchup)

The Live Matchup tab uses the same margins on this week's actual numbers instead of weekly averages. A category without a value for both teams shows as "Pending" under Close and isn't added to the score.

## What the rules ignore

- Injuries, roster moves and games this week
- The score so far (Matchup Analysis) or the days left (Winning, Close and Losing on Live Matchup). The live prediction counts both.
- How much a stat swings from week to week. Real weeks vary more than these margins, so the final score can land outside the worst and best case.

## Changing them

- **Margins:** `closeMargin()` in `src/lib/weekly-matchup/matchup.ts`. Both tabs use it, and so do the [recommendations](RECOMMENDATIONS.md).
- **Predictions and the three scores:** `src/lib/weekly-matchup/prediction.ts`.

Update this page when you change either.
