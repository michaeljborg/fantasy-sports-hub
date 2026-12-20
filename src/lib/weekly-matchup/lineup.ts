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

export type DecisionDay = {
  /** "YYYY-MM-DD" */
  day: string;
  /** Players with a game who won't fit in the lineup */
  sit: number;
};

/**
 * The days from `today` on when someone with a game has to be benched. Players
 * who are ruled out or in an injured slot can't start, so they don't count.
 */
export function decisionDays(
  players: RosterPlayer[],
  rosterSlots: string[],
  week: WeekGames,
  today: string,
): DecisionDay[] {
  const slots = rosterSlots.filter((slot) => groupOf(slot) === "starters");
  const available = players.filter((p) => groupOf(p.slot) !== "injured" && !isOut(p.status));
  return week.days.flatMap((day, i) => {
    if (day < today) return [];
    const playing = available.filter((p) => gameDays(week, p.proTeam).includes(i));
    const sit = playing.length - maxStarters(playing, slots);
    return sit > 0 ? [{ day, sit }] : [];
  });
}

/** Football sets one lineup a week, so the decision is who to replace: starters who are hurt or on bye. */
export function startersToCheck(players: RosterPlayer[], week: WeekGames | null) {
  return players
    .filter((p) => groupOf(p.slot) === "starters")
    .map((player) => ({ player, bye: week !== null && !gameDays(week, player.proTeam).length }))
    .filter(({ player, bye }) => bye || player.status);
}
