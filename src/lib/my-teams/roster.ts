/** What Yahoo's roster slots and injury codes mean. */

const OUT = new Set(["O", "INJ", "IL", "IL+", "IR", "IR-LT", "IR-NR", "NA", "SUSP", "PUP-P", "PUP-R", "NFI-R"]);

/** Ruled out, rather than questionable. */
export const isOut = (status?: string) => status !== undefined && OUT.has(status);

const INJURED_SLOTS = new Set(["IL", "IL+", "IR", "IR+", "NA"]);

export function groupOf(slot?: string) {
  if (slot === "BN") return "bench";
  if (slot && INJURED_SLOTS.has(slot)) return "injured";
  return "starters";
}

/** "Luka Van Der Berg" as "L. Van Der Berg". Football defenses are named after a city, so they stay whole. */
export function shortName({ name, positions }: { name: string; positions?: string }) {
  const [first, ...rest] = name.split(" ");
  return rest.length && positions !== "DEF" ? `${first[0]}. ${rest.join(" ")}` : name;
}
