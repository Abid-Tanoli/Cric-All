// Pure helpers for the tournament format wizard (no DB, no Express).
//
// planTournamentFixtures (tournamentService.js) uses these for the formats it
// did not have yet: a bilateral series (best of N), groups split automatically,
// a seeded or random knockout draw, a third-place match and league playoffs.
// Points and NRR math are NOT here (tournamentService.recomputeTournamentPoints
// owns them).

const idOf = (value) => String(value?._id || value || "");

// --- Deterministic randomness (preview and apply must draw the same) --------

/** Small seeded PRNG (mulberry32). Same seed, same sequence. */
export function seededRandom(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle driven by a seed; returns a new array. */
export function shuffleWithSeed(list, seed) {
  const out = list.slice();
  const rand = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const newDrawSeed = () => Math.floor(Math.random() * 2 ** 31) + 1;

// --- Groups -------------------------------------------------------------------

export const groupName = (index) => `Group ${String.fromCharCode(65 + index)}`;

/**
 * Split teams (in seeding order) into `groupCount` groups by snake seeding:
 * A B C D D C B A A B ... so every group gets a fair mix of strong and weak
 * seeds and group sizes differ by at most one.
 */
export function splitIntoGroups(teams, groupCount) {
  const list = (teams || []).filter((t) => t != null);
  const count = Math.max(1, Math.min(Number(groupCount) || 1, Math.floor(list.length / 2) || 1));
  const groups = Array.from({ length: count }, (_, i) => ({ name: groupName(i), teams: [] }));
  list.forEach((team, index) => {
    const lap = Math.floor(index / count);
    const pos = index % count;
    const g = lap % 2 === 0 ? pos : count - 1 - pos;
    groups[g].teams.push(team);
  });
  return groups;
}

const SUFFIX = { 1: "st", 2: "nd", 3: "rd" };
const ordinalPlace = (place) =>
  place === 1 ? "Winner" : place === 2 ? "Runner-up" : `${place}${SUFFIX[place] || "th"} place`;

/** True when a knockout can start from this many qualifiers without byes. */
export const isBracketSize = (n) => [2, 4, 8, 16].includes(n);

/**
 * First-round pairs for the knockout after a group stage, in bracket order:
 * teams from the same group meet as late as possible (A1 v B2 and A2 v B1 sit
 * in different halves). Labels look like "Winner Group A". Needs an even
 * number of groups, or one group.
 */
export function groupQualifierPairs(groupNames, perGroup) {
  const names = groupNames || [];
  const per = Math.max(1, Number(perGroup) || 1);
  if (names.length === 1) {
    const pairs = [];
    for (let i = 0; i < Math.floor(per / 2); i += 1) {
      pairs.push([`${ordinalPlace(i + 1)} ${names[0]}`, `${ordinalPlace(per - i)} ${names[0]}`]);
    }
    return pairs;
  }
  // Place p of one group meets place (per + 1 - p) of its partner group.
  // Ordered by place first, so A1 and B1 land in different halves.
  const pairs = [];
  for (let p = 1; p <= per; p += 1) {
    for (let g = 0; g + 1 < names.length; g += 2) {
      pairs.push([`${ordinalPlace(p)} ${names[g]}`, `${ordinalPlace(per + 1 - p)} ${names[g + 1]}`]);
    }
  }
  return pairs;
}

// --- Knockout placeholder rows (teams decided later) -------------------------

export function stageForMatchesInRound(matchesInRound) {
  if (matchesInRound === 1) return "final";
  if (matchesInRound === 2) return "semi_final";
  if (matchesInRound === 4) return "quarter_final";
  return "";
}

const stageShort = { final: "Final", semi_final: "SF", quarter_final: "QF" };

/**
 * TBD knockout rows from seed labels. `pairs` is [[seedA, seedB], ...] for the
 * first round (2, 4 or 8 pairs, or fewer); later rounds pair the winners.
 * Optionally a third-place match between the semi-final losers.
 */
export function playoffRows(pairs, { thirdPlace = false, startRound = 1 } = {}) {
  const rows = [];
  let round = startRound;
  let current = pairs.map(([a, b]) => ({ seeds: [a, b] }));
  while (current.length >= 1) {
    const stage = stageForMatchesInRound(current.length);
    const labels = current.map((m, i) => {
      const short = stageShort[stage];
      const label = stage === "final" ? "Final" : short ? `${short}${i + 1}` : `R${round} M${i + 1}`;
      rows.push({ round, stage, stageLabel: label, seeds: m.seeds, isTbd: true });
      return label;
    });
    if (stage === "semi_final" && thirdPlace) {
      rows.push({
        round: round + 1,
        stage: "third_place",
        stageLabel: "3rd place",
        seeds: [`Loser ${labels[0]}`, `Loser ${labels[1]}`],
        isTbd: true,
      });
    }
    if (current.length === 1) break;
    const next = [];
    for (let i = 0; i < labels.length; i += 2) {
      next.push({ seeds: [`Winner ${labels[i]}`, `Winner ${labels[i + 1] || labels[i]}`] });
    }
    current = next;
    round += 1;
  }
  return rows;
}

/** League playoffs: "final" (1st v 2nd) or "top4" (1v4, 2v3, final). */
export function leaguePlayoffPairs(playoffs) {
  if (playoffs === "top4") return [["1st on the points table", "4th on the points table"], ["2nd on the points table", "3rd on the points table"]];
  if (playoffs === "final") return [["1st on the points table", "2nd on the points table"]];
  return [];
}

// --- Bilateral series ----------------------------------------------------------

export const normalizeBestOf = (value) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 1 && n <= 15 ? n : 3;
};

/** N fixtures between the same two teams; home side alternates. */
export function seriesFixtures(teamA, teamB, bestOf) {
  const n = normalizeBestOf(bestOf);
  return Array.from({ length: n }, (_, i) => ({
    round: i + 1,
    team1: i % 2 === 0 ? teamA : teamB,
    team2: i % 2 === 0 ? teamB : teamA,
    stageLabel: `Match ${i + 1} of ${n}`,
  }));
}

/**
 * Series state from results so far. `results` is a list of winner ids, with
 * "tie" / "no_result" for matches that gave nobody a win.
 * A series is decided when one side cannot be caught: its wins exceed the
 * other side's wins plus every match still to play.
 */
export function seriesState(teamIds, results, bestOf) {
  const n = normalizeBestOf(bestOf);
  const [a, b] = (teamIds || []).map(idOf);
  const wins = { [a]: 0, [b]: 0 };
  for (const r of results || []) {
    const id = idOf(r);
    if (id === a || id === b) wins[id] += 1;
  }
  const played = (results || []).length;
  const remaining = Math.max(0, n - played);
  let winner = null;
  if (wins[a] > wins[b] + remaining) winner = a;
  else if (wins[b] > wins[a] + remaining) winner = b;
  const decided = Boolean(winner) || remaining === 0;
  return {
    wins,
    played,
    remaining,
    decided,
    winner,
    drawn: remaining === 0 && !winner,
    deadRubbers: winner ? remaining : 0,
  };
}

// --- Live preview counts (wizard: "N teams -> X matches, Y rounds") -----------

const rrMatches = (n) => (n * (n - 1)) / 2;
const rrRounds = (n) => (n < 2 ? 0 : n % 2 === 0 ? n - 1 : n);
const log2ceil = (n) => (n <= 1 ? 0 : Math.ceil(Math.log2(n)));

export function countFixtures(format, teamCount, options = {}) {
  const n = Math.max(0, Number(teamCount) || 0);
  const legs = Number(options.legs) === 2 ? 2 : 1;
  if (format === "single") return { matches: n >= 2 ? 1 : 0, rounds: n >= 2 ? 1 : 0 };
  if (format === "series") return { matches: n === 2 ? normalizeBestOf(options.bestOf) : 0, rounds: n === 2 ? normalizeBestOf(options.bestOf) : 0 };
  if (format === "knockout") {
    if (n < 2) return { matches: 0, rounds: 0 };
    const extra = options.thirdPlace && n >= 4 ? 1 : 0;
    return { matches: n - 1 + extra, rounds: log2ceil(n) };
  }
  if (format === "group") {
    const groups = splitIntoGroups(Array.from({ length: n }, (_, i) => i), options.groupCount || 2);
    const groupMatches = groups.reduce((sum, g) => sum + rrMatches(g.teams.length) * legs, 0);
    const groupRounds = Math.max(0, ...groups.map((g) => rrRounds(g.teams.length) * legs));
    const qualifiers = groups.length * Math.max(1, Number(options.qualifiersPerGroup) || 2);
    const ko = qualifiers >= 2 ? qualifiers - 1 + (options.thirdPlace && qualifiers >= 4 ? 1 : 0) : 0;
    return { matches: groupMatches + ko, rounds: groupRounds + log2ceil(qualifiers) };
  }
  // round-robin league (also tri-series)
  const league = rrMatches(n) * legs;
  const playoffs = options.playoffs || (options.withFinal ? "final" : "none");
  const extra = playoffs === "top4" && n >= 4 ? 3 : playoffs === "final" && n >= 2 ? 1 : 0;
  const extraRounds = playoffs === "top4" && n >= 4 ? 2 : playoffs === "final" && n >= 2 ? 1 : 0;
  return { matches: league + extra, rounds: rrRounds(n) * legs + extraRounds };
}

// --- ICC-style rules in plain words -------------------------------------------

const OVERS = { "6 Overs": 6, "8 Overs": 8, T6: 6, T8: 8, T10: 10, T20: 20, ODI: 50 };
const POWERPLAY = { 6: 2, 8: 2, 10: 3, 20: 6, 50: 10 };

/** Defaults for one match format; the organizer can change every value. */
export function defaultRules({ matchFormat = "T20", totalOvers, pointsConfig } = {}) {
  const overs = matchFormat === "Custom" ? Number(totalOvers) || 20 : OVERS[matchFormat] || Number(totalOvers) || 20;
  return {
    oversPerInnings: overs,
    bowlerQuota: Math.ceil(overs / 5),
    powerplayOvers: POWERPLAY[overs] ?? Math.max(1, Math.round(overs * 0.3)),
    points: {
      win: pointsConfig?.win ?? 2,
      tie: pointsConfig?.tie ?? 1,
      noResult: pointsConfig?.noResult ?? 1,
      loss: 0,
    },
    tieBreak: ["points", "wins", "netRunRate", "headToHead"],
    superOverInKnockout: true,
    reserveDay: false,
  };
}

const TIE_BREAK_WORDS = { points: "points", wins: "more wins", netRunRate: "net run rate", headToHead: "head-to-head result" };

export function rulesInPlainWords(rules) {
  const r = rules || defaultRules();
  const p = r.points || {};
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  return [
    `${plural(r.oversPerInnings, "over")} per side; a bowler can bowl at most ${plural(r.bowlerQuota, "over")}.`,
    `Powerplay: the first ${plural(r.powerplayOvers, "over")}.`,
    `Points: win ${p.win}, tie ${p.tie}, no result ${p.noResult}, loss ${p.loss ?? 0}.`,
    `Teams level on points are split by ${(r.tieBreak || []).slice(1).map((k) => TIE_BREAK_WORDS[k] || k).join(", then ")}.`,
    r.superOverInKnockout ? "A tied knockout match is decided by a super over." : "A tied knockout match stays tied.",
    r.reserveDay ? "Knockout matches have a reserve day if rain stops play." : "No reserve day.",
  ];
}
