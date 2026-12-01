// Tournament format wizard: format cards, organization-type defaults and the
// live "N teams -> X matches, Y rounds" estimate. The estimate mirrors
// Backend/src/services/fixtureFormats.js countFixtures(); the server preview is
// what gets created.
import { orgTypeOf } from "../../../Shared/orgTypes.js";

export const WIZARD_FORMATS = [
  {
    value: "single",
    label: "Single match",
    urdu: "دو ٹیموں کا ایک میچ",
    explain: "One match between two teams.",
    minTeams: 2,
    maxTeams: 2,
  },
  {
    value: "series",
    label: "Series (best of N)",
    urdu: "دو ٹیموں کی سیریز",
    explain: "Two teams play 1, 3, 5 or more matches; most wins takes the series.",
    minTeams: 2,
    maxTeams: 2,
  },
  {
    value: "round-robin",
    label: "League / tri-series",
    urdu: "ہر ٹیم ہر ٹیم سے کھیلے",
    explain: "Every team plays every other team once (or twice). Optional final or top-four playoffs.",
    minTeams: 3,
  },
  {
    value: "knockout",
    label: "Knockout",
    urdu: "ہارنے والی ٹیم باہر",
    explain: "Lose and you are out. Byes are added when the team count is not 4, 8 or 16.",
    minTeams: 2,
  },
  {
    value: "group",
    label: "Groups + knockout",
    urdu: "گروپ مرحلہ، پھر ناک آؤٹ",
    explain: "Teams play in groups; the top teams of each group go to quarter-finals, semi-finals and a final.",
    minTeams: 4,
  },
];

const SCHOOL_TYPES = new Set(["school", "college", "university"]);

/** Organization type only picks a starting format; the organizer can change it. */
export function defaultFormatFor(org, teamCount = 0) {
  const type = orgTypeOf(org);
  if (teamCount === 2) return "series";
  if (SCHOOL_TYPES.has(type)) return teamCount >= 8 ? "group" : "knockout";
  return teamCount >= 8 ? "group" : "round-robin";
}

const rrMatches = (n) => (n * (n - 1)) / 2;
const rrRounds = (n) => (n < 2 ? 0 : n % 2 === 0 ? n - 1 : n);
const log2ceil = (n) => (n <= 1 ? 0 : Math.ceil(Math.log2(n)));
const bestOfOf = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= 15 ? n : 3;
};

function groupSizes(n, groupCount) {
  const count = Math.max(1, Math.min(Number(groupCount) || 1, Math.floor(n / 2) || 1));
  return Array.from({ length: count }, (_, i) => Math.floor(n / count) + (i < n % count ? 1 : 0));
}

export function estimateFixtures(format, teamCount, options = {}) {
  const n = Math.max(0, Number(teamCount) || 0);
  const legs = Number(options.legs) === 2 ? 2 : 1;
  if (format === "single") return { matches: n === 2 ? 1 : 0, rounds: n === 2 ? 1 : 0 };
  if (format === "series") return { matches: n === 2 ? bestOfOf(options.bestOf) : 0, rounds: n === 2 ? bestOfOf(options.bestOf) : 0 };
  if (format === "knockout") {
    if (n < 2) return { matches: 0, rounds: 0 };
    return { matches: n - 1 + (options.thirdPlace && n >= 4 ? 1 : 0), rounds: log2ceil(n) };
  }
  if (format === "group") {
    const sizes = groupSizes(n, options.groupCount || 2);
    const matches = sizes.reduce((sum, size) => sum + rrMatches(size) * legs, 0);
    const rounds = Math.max(0, ...sizes.map((size) => rrRounds(size) * legs));
    const qualifiers = sizes.length * Math.max(1, Number(options.qualifiersPerGroup) || 2);
    const ko = qualifiers >= 2 ? qualifiers - 1 + (options.thirdPlace && qualifiers >= 4 ? 1 : 0) : 0;
    return { matches: matches + ko, rounds: rounds + log2ceil(qualifiers) };
  }
  const playoffs = options.playoffs || "none";
  const extra = playoffs === "top4" && n >= 4 ? 3 : playoffs === "final" && n >= 2 ? 1 : 0;
  const extraRounds = playoffs === "top4" && n >= 4 ? 2 : playoffs === "final" && n >= 2 ? 1 : 0;
  return { matches: rrMatches(n) * legs + extra, rounds: rrRounds(n) * legs + extraRounds };
}

/** Why the picked team count does not fit the format, or "" when it does. */
export function teamCountProblem(format, teamCount) {
  const meta = WIZARD_FORMATS.find((f) => f.value === format);
  if (!meta) return "";
  if (meta.maxTeams && teamCount !== meta.maxTeams) return `Pick exactly ${meta.maxTeams} teams.`;
  if (teamCount < meta.minTeams) return `Pick at least ${meta.minTeams} teams.`;
  return "";
}

const idText = (v) => String(v?._id || v || "");
const FINISHED = new Set(["completed", "abandoned"]);

/**
 * Bilateral series state from the fixtures. A series is decided once one team
 * cannot be caught: its wins exceed the other's wins plus the matches left.
 */
export function seriesStateFromFixtures(fixtures = [], teams = [], bestOf = 0) {
  const n = Number(bestOf) || 0;
  if (n < 1 || teams.length !== 2) return null;
  const [a, b] = teams.map(idText);
  const wins = { [a]: 0, [b]: 0 };
  let played = 0;
  for (const m of fixtures) {
    if (!FINISHED.has(m?.status)) continue;
    played += 1;
    const w = idText(m?.result?.winner);
    if (w === a || w === b) wins[w] += 1;
  }
  const remaining = Math.max(0, n - played);
  const winner = wins[a] > wins[b] + remaining ? a : wins[b] > wins[a] + remaining ? b : null;
  return { wins, played, remaining, winner, decided: Boolean(winner) || remaining === 0, deadRubbers: winner ? remaining : 0, teams: [a, b] };
}
