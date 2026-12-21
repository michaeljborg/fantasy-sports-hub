/** Sit / start: days with more players than the lineup can hold. Pure functions only. */
import { groupOf, isOut } from "@/lib/my-teams/roster";
import { gameDays, type WeekGames } from "@/lib/schedule";
import type { RosterPlayer } from "@/lib/yahoo/team";

/** The most players that can start at once, given the slots each one is eligible for. */
export function maxStarters(players: Pick<RosterPlayer, "eligible">[], slots: string[]) {
  /** Slot index -> the player holding it */
  const holder = new Map<number, number>();
  // Gives the player a slot, moving others to another slot they can play if that frees one up.
  const place = (player: number, tried: Set<number>): boolean =>
    slots.some((slot, i) => {
      if (tried.has(i) || !players[player].eligible.includes(slot)) return false;
      tried.add(i);
      const current = holder.get(i);
      if (current !== undefined && !place(current, tried)) return false;
      holder.set(i, player);
      return true;
    });
  return players.filter((_, i) => place(i, new Set())).length;
}
/** The league's slots without the bench and injured ones. */
export const startingSlots = (rosterSlots: string[]) => rosterSlots.filter((slot) => groupOf(slot) === "starters");

/** Players who are ruled out or in an injured slot can't start. */
export const canStart = (p: RosterPlayer) => groupOf(p.slot) !== "injured" && !isOut(p.status);

export type LineupDay = {
  /** "YYYY-MM-DD" */
  day: string;
  /** How many players who can start have a game */
  playing: number;
  /** How many of them won't fit in the lineup */
  sit: number;
  /** Slots left empty with the fullest lineup */
  open: number;
};

/** Every day of the week: who has a game, and whether they all fit. */
export function lineupDays(players: RosterPlayer[], rosterSlots: string[], week: WeekGames): LineupDay[] {
  const slots = startingSlots(rosterSlots);
  const available = players.filter(canStart);
  return week.days.map((day, i) => {
    const playing = available.filter((p) => gameDays(week, p.proTeam).includes(i));
    const starts = maxStarters(playing, slots);
    return { day, playing: playing.length, sit: playing.length - starts, open: slots.length - starts };
  });
}

/** Players on the bench who have a game on `day` and could have started. */
export const benchedOn = (players: RosterPlayer[], week: WeekGames, day: string) =>
  players.filter(
    (p) => groupOf(p.slot) === "bench" && canStart(p) && gameDays(week, p.proTeam).includes(week.days.indexOf(day)),
  );

/** The days from `today` on when someone with a game has to be benched. */
export const decisionDays = (players: RosterPlayer[], rosterSlots: string[], week: WeekGames, today: string) =>
  lineupDays(players, rosterSlots, week).filter((d) => d.day >= today && d.sit > 0);

/**
 * Games the lineup can still use from `today` on. Today's count even if they've
 * been played: the schedule doesn't say. Football counts the current starters;
 * the others the fullest lineup each day.
 */
export function gamesLeft(players: RosterPlayer[], rosterSlots: string[], week: WeekGames, today: string) {
  if (week.sport === "football") {
    return players
      .filter((p) => groupOf(p.slot) === "starters" && canStart(p))
      .flatMap((p) => gameDays(week, p.proTeam))
      .filter((i) => week.days[i] >= today).length;
  }
  return lineupDays(players, rosterSlots, week)
    .filter((d) => d.day >= today)
    .reduce((sum, d) => sum + d.playing - d.sit, 0);
}

/**
 * Football sets one lineup a week, so the decision is who to replace: starters
 * who are hurt or on bye, with the bench players who could take the slot.
 * Players whose game day has passed are locked, so they're left out.
 */
export function startersToCheck(players: RosterPlayer[], week: WeekGames | null, today: string) {
  const isBye = (p: RosterPlayer) => week !== null && !gameDays(week, p.proTeam).length;
  const isLocked = (p: RosterPlayer) => week !== null && gameDays(week, p.proTeam).some((i) => week.days[i] < today);
  const bench = players.filter((p) => groupOf(p.slot) === "bench" && canStart(p) && !isBye(p) && !isLocked(p));
  return players
    .filter((p) => groupOf(p.slot) === "starters" && !isLocked(p) && (isBye(p) || p.status))
    .map((player) => ({
      player,
      bye: isBye(player),
      options: bench
        .filter((p) => player.slot && p.eligible.includes(player.slot))
        .sort((a, b) => (b.points ?? 0) - (a.points ?? 0)),
    }));
}
