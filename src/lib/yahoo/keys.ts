/** "466.l.12345.t.3" -> "466.l.12345" */
export function leagueKeyOf(teamKey: string) {
  return teamKey.replace(/\.t\.\d+$/, "");
}
