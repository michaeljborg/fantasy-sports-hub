/**
 * PLACEHOLDER DATA. Fictional players and teams so the UI has something to
 * render. Replace with scraped Yahoo data; keep the shapes from types.ts.
 */
import type {
  Matchup,
  Player,
  TeamData,
  Week,
} from "./types";

const s = (
  fgp: number, ftp: number, tpm: number, pts: number, reb: number,
  ast: number, stl: number, blk: number, to: number,
) => ({ fgp, ftp, tpm, pts, reb, ast, stl, blk, to });

export const week: Week = {
  number: 5,
  label: "Nov 16 – 22",
  days: [
    { short: "Mon", date: "16" },
    { short: "Tue", date: "17" },
    { short: "Wed", date: "18" },
    { short: "Thu", date: "19" },
    { short: "Fri", date: "20" },
    { short: "Sat", date: "21" },
    { short: "Sun", date: "22" },
  ],
  today: 1,
};

export const roster: Player[] = [
  { id: "p1", name: "Jalen Brooks", position: "PG", team: "ATL", status: "healthy", slot: "PG", games: [0, 2, 4, 6], stats: s(0.462, 0.884, 3.1, 24.1, 4.2, 8.9, 1.4, 0.3, 3.4) },
  { id: "p2", name: "Devin Carter", position: "SG", team: "MIA", status: "healthy", slot: "SG", games: [1, 2, 4, 5], stats: s(0.451, 0.861, 2.9, 19.8, 3.9, 4.1, 1.1, 0.4, 2.1) },
  { id: "p3", name: "Malik Ford", position: "PG,SG", team: "LAL", status: "healthy", slot: "G", games: [0, 2, 4, 5], stats: s(0.438, 0.902, 3.4, 17.2, 3.1, 5.6, 1.6, 0.2, 2.4) },
  { id: "p4", name: "Theo Lindqvist", position: "SF", team: "BOS", status: "healthy", slot: "SF", games: [1, 2, 4, 6], stats: s(0.489, 0.812, 2.2, 21.5, 6.8, 3.3, 1.2, 0.6, 2.2) },
  { id: "p5", name: "Isaiah Grant", position: "PF", team: "DEN", status: "healthy", slot: "PF", games: [0, 2, 4], stats: s(0.531, 0.744, 0.8, 16.4, 9.1, 2.4, 0.7, 1.1, 1.8) },
  { id: "p6", name: "Rafael Souza", position: "SF,PF", team: "MIL", status: "healthy", slot: "F", games: [1, 2, 4, 5], stats: s(0.472, 0.795, 1.9, 14.9, 6.2, 2.8, 1.0, 0.5, 1.5) },
  { id: "p7", name: "Kofi Mensah", position: "C", team: "OKC", status: "healthy", slot: "C", games: [0, 2, 4, 6], stats: s(0.584, 0.701, 0.3, 15.7, 11.4, 2.1, 0.8, 2.3, 1.9) },
  { id: "p8", name: "Bram de Vries", position: "C", team: "MIN", status: "dtd", slot: "C", games: [2, 3, 4], stats: s(0.562, 0.688, 0.6, 12.8, 10.2, 1.7, 0.6, 1.6, 1.4) },
  { id: "p9", name: "Jordan Pierce", position: "SG,SF", team: "PHX", status: "healthy", slot: "UTIL", games: [0, 2, 4, 5], stats: s(0.447, 0.871, 2.7, 15.3, 3.6, 2.9, 0.9, 0.3, 1.3) },
  { id: "p10", name: "Nate Albright", position: "PF,C", team: "SAC", status: "healthy", slot: "UTIL", games: [2, 3, 4], stats: s(0.518, 0.776, 1.1, 13.1, 8.0, 1.9, 0.6, 1.2, 1.2) },
  { id: "p11", name: "Eli Navarro", position: "PG", team: "SAS", status: "healthy", slot: "BN", games: [0, 2, 5], stats: s(0.429, 0.851, 1.8, 11.6, 2.8, 6.2, 1.3, 0.1, 2.0) },
  { id: "p12", name: "Marcus Webb", position: "SF", team: "NYK", status: "healthy", slot: "BN", games: [1, 3, 4], stats: s(0.455, 0.809, 1.6, 10.9, 4.4, 1.8, 0.8, 0.4, 0.9) },
  { id: "p13", name: "Trey Holloway", position: "SG", team: "GSW", status: "out", slot: "IL", games: [1, 3, 5], stats: s(0.441, 0.893, 3.0, 18.6, 3.2, 3.1, 1.0, 0.2, 1.7) },
];

export const matchup: Matchup = {
  me: { id: "t1", name: "Pick and Roll Call", manager: "You", record: { w: 7, l: 3, t: 0 }, rank: 2 },
  opponent: { id: "t2", name: "Board Man Gets Paid", manager: "Opponent", record: { w: 6, l: 4, t: 0 }, rank: 4 },
  totals: {
    me: s(0.478, 0.812, 14, 121, 44, 31, 8, 4, 15),
    opponent: s(0.471, 0.846, 10, 112, 51, 24, 7, 7, 14),
  },
  opponentGamesLeft: 31,
};

export const sampleTeam: TeamData = { roster, matchup };
