import Tournament from "../models/Tournament.js";
import Match from "../models/Match.js";
import { invalidateTournamentStatsCache } from "./tournamentStats.js";
import { addRunTotals, inningsTeamId, matchRunTotals, netRunRate } from "./netRunRate.js";
import {
  countFixtures,
  defaultRules,
  groupQualifierPairs,
  isBracketSize,
  leaguePlayoffPairs,
  newDrawSeed,
  normalizeBestOf,
  playoffRows,
  rulesInPlainWords,
  seriesFixtures,
  shuffleWithSeed,
  splitIntoGroups,
} from "./fixtureFormats.js";

export const DEFAULT_POINTS = { win: 2, tie: 1, noResult: 1 };

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const idOf = (value) => String(value?._id || value || "");
const sameId = (a, b) => Boolean(idOf(a)) && idOf(a) === idOf(b);

/** Points awarded for a result type on a tournament (pointsConfig, else default). */
export const pointsConfigOf = (tournament, key) => {
  const cfg = tournament?.pointsConfig || {};
  const value = toNumber(cfg?.[key], DEFAULT_POINTS[key]);
  return value >= 0 ? value : DEFAULT_POINTS[key];
};

/**
 * Recompute a tournament's points table from its completed matches, from
 * scratch. This is idempotent by construction: re-running it after a result is
 * re-saved rebuilds the same rows, so a completed match can never double-count.
 *
 * Tie and no-result are distinct rows (`tied` / `noResult`), each earning the
 * configured tie / noResult points; an abandoned match is a no-result. NRR,
 * runs and wickets come from netRunRate.js: innings are matched by team, overs
 * by legal balls, and a side bowled out is charged its full quota.
 */
export const recomputeTournamentPoints = async (tournamentId) => {
  // A publish/completion changes the public stats payload; drop the cached copy
  // before (and after) the recompute so the next read sees the new scorecard.
  invalidateTournamentStatsCache(tournamentId);
  const tournament = await Tournament.findById(tournamentId).populate({
    path: "matches",
    populate: { path: "teams", select: "name" },
  });

  if (!tournament) return null;

  const newPointsTable = (tournament.teams || []).map((teamId) => ({
    team: teamId,
    matchesPlayed: 0,
    won: 0,
    lost: 0,
    tied: 0,
    noResult: 0,
    points: 0,
    netRunRate: 0,
    for: 0,
    against: 0,
    wicketsFor: 0,
    wicketsAgainst: 0,
    seriesForm: [],
  }));

  const rowFor = (teamId) =>
    newPointsTable.find((row) => sameId(row.team, teamId));

  // A match counts once it is over: completed, or abandoned (a no-result).
  // "postponed" and anything still to play count for nothing.
  const countedMatches = (tournament.matches || []).filter(
    (match) =>
      (match?.status === "completed" || match?.status === "abandoned") &&
      Array.isArray(match?.teams) &&
      match.teams.length === 2,
  );

  const runTotals = new Map();

  for (const match of countedMatches) {
    const team1 = match.teams[0];
    const team2 = match.teams[1];
    const t1 = rowFor(team1);
    const t2 = rowFor(team2);
    if (!t1 || !t2) continue;

    t1.matchesPlayed += 1;
    t2.matchesPlayed += 1;

    const resultType = match.result?.resultType;
    const isTie = resultType === "tie";
    const isNoResult =
      match.status === "abandoned" ||
      resultType === "no result" ||
      resultType === "no_result" ||
      resultType === "abandoned";

    if (isNoResult) {
      // Both sides share the no-result points; the match is left out of NRR
      // and of runs for/against, as in ICC playing conditions.
      const points = pointsConfigOf(tournament, "noResult");
      for (const row of [t1, t2]) {
        row.noResult += 1;
        row.points += points;
        row.seriesForm.push("NR");
      }
      continue;
    }

    if (isTie) {
      const points = pointsConfigOf(tournament, "tie");
      for (const row of [t1, t2]) {
        row.tied += 1;
        row.points += points;
        row.seriesForm.push("T");
      }
    } else if (match.result?.winner) {
      // A tie settled by a super over has a winner and lands here.
      const winPoints = pointsConfigOf(tournament, "win");
      const teamWins = sameId(match.result.winner, team1);
      const winningRow = teamWins ? t1 : t2;
      const losingRow = teamWins ? t2 : t1;
      winningRow.won += 1;
      winningRow.points += winPoints;
      winningRow.seriesForm.push("W");
      losingRow.lost += 1;
      losingRow.seriesForm.push("L");
    }

    // Runs, wickets and NRR follow `innings.team` (see netRunRate.js), not the
    // order of the innings array.
    const totals = matchRunTotals(match);
    addRunTotals(runTotals, totals);
    (match.innings || []).forEach((innings, index) => {
      const batting = rowFor(inningsTeamId(match, innings, index));
      if (!batting) return;
      const fielding = batting === t1 ? t2 : t1;
      batting.wicketsAgainst += toNumber(innings.wickets);
      fielding.wicketsFor += toNumber(innings.wickets);
    });
  }

  newPointsTable.forEach((row) => {
    const totals = runTotals.get(idOf(row.team));
    row.for = totals?.runsFor || 0;
    row.against = totals?.runsAgainst || 0;
    row.netRunRate = totals ? netRunRate(totals) : 0;
    row.seriesForm = (row.seriesForm || []).slice(-5);
  });

  tournament.pointsTable = newPointsTable;
  await tournament.save();
  return tournament;
};

/**
 * Legacy name kept so the score controller's completion hook
 * (`scoreController.js`) keeps working unchanged. Errors are logged, never
 * thrown: a failed standings rebuild must not break scoring.
 */
export const updateTournamentPoints = async (tournamentId) => {
  try {
    await recomputeTournamentPoints(tournamentId);
  } catch (error) {
    console.error("[TournamentSync] Error:", error);
  }
};

// --- Fixture generation (pure helpers, no DB) -------------------------------

export const nextPowerOfTwo = (n) => (n > 0 ? 2 ** Math.ceil(Math.log2(n)) : 0);

const rotateRow = (row) => {
  if (row.length < 3) return row;
  // Circle method: keep index 0 fixed, rotate the rest right by one.
  return [row[0], row[row.length - 1], ...row.slice(1, row.length - 1)];
};

/**
 * Single round-robin by the circle method. Odd team counts insert a BYE so
 * every round has a complete set of pairings.
 * Returns [{ round, matches: [{ team1, team2 }], bye }].
 * Undefined/empty team ids are treated as byes.
 */
export function generateRoundRobinRounds(teams) {
  if (!Array.isArray(teams) || teams.length < 2) return [];
  const row = teams.slice().filter((t) => t != null);
  const n = row.length;
  if (n < 2) return [];

  const slots = n % 2 === 1 ? [...row, null] : [...row];
  const m = slots.length;
  // With an even number of slots the circle method needs m-1 rounds; an odd
  // team count is padded to m = n+1 slots, so this is n rounds either way.
  const numRounds = m - 1;
  const rounds = [];

  for (let r = 0; r < numRounds; r += 1) {
    const matches = [];
    let bye = null;
    for (let i = 0; i < m / 2; i += 1) {
      const a = slots[i];
      const b = slots[m - 1 - i];
      if (a == null) bye = b;
      else if (b == null) bye = a;
      else matches.push({ team1: a, team2: b });
    }
    rounds.push({ round: r + 1, matches, bye });
    slots.splice(0, slots.length, ...rotateRow(slots));
  }
  return rounds;
}

/**
 * T1.5: the rounds of every leg. Leg 2 replays leg 1 with each pair's order
 * swapped and its round numbers continuing after leg 1's.
 */
export function roundRobinLegs(roundRows, legs = 1) {
  const perLeg = roundRows.length;
  const out = [];
  for (let leg = 1; leg <= legs; leg += 1) {
    for (const rr of roundRows) {
      out.push({
        round: rr.round + (leg - 1) * perLeg,
        leg,
        bye: rr.bye,
        matches: leg === 1 ? rr.matches : rr.matches.map((m) => ({ team1: m.team2, team2: m.team1 })),
      });
    }
  }
  return out;
}

/**
 * Seeded knockout bracket with byes to the next power of two.
 * Round 1 keeps concrete teams (top seeds that get a bye do not appear in
 * round 1); later rounds are placeholders (team1/team2 null, `isTbd: true`).
 * Returns { rounds: [{ round, matches: [{ round, matchNumber, team1, team2,
 * isTbd, label }] }] }.
 */
export function generateKnockoutRoundStructure(teams) {
  const seedOrder = Array.isArray(teams) ? teams.slice().filter((t) => t != null) : [];
  const n = seedOrder.length;
  const size = nextPowerOfTwo(n);
  const byes = Math.max(size - n, 0);

  const rounds = [];
  let matchNumber = 0;

  // Only the teams without a bye play round one: (n - byes) / 2 matches. Looping
  // over size / 2 slots paired every team twice (s2 v s5, then s5 v s2) whenever
  // the count was not a power of two.
  const roundOneCount = Math.max(0, (n - byes) / 2);
  const r1 = [];
  for (let i = 0; i < roundOneCount; i += 1) {
    matchNumber += 1;
    // The top `byes` seeds sit out round one, so seed `byes + i` faces seed
    // `n - 1 - i` (a mirror pairing that keeps 1-vs-last in later rounds).
    const team1 = byes + i < n ? seedOrder[byes + i] : null;
    const team2 = n - 1 - i >= byes ? seedOrder[n - 1 - i] : null;
    if (team1 == null || team2 == null || sameId(team1, team2)) {
      // Not enough concrete teams for a meaningful pair — collapse rather than
      // invent a self-pair.
      continue;
    }
    r1.push({ team1, team2, round: 1, matchNumber, isTbd: false });
  }
  rounds.push({ round: 1, matches: r1 });

  let pending = size / 2;
  for (let round = 2; pending >= 2; round += 1) {
    const count = pending / 2;
    const matches = [];
    let exact = true;
    for (let i = 0; i < count; i += 1) {
      matchNumber += 1;
      if (count === 1) {
        matches.push({ team1: null, team2: null, round, matchNumber, isTbd: true, label: "Final" });
      } else {
        matches.push({
          team1: null,
          team2: null,
          round,
          matchNumber,
          isTbd: true,
          label: `W${round === 2 ? "R1" : `R${round - 1}`}M${i + 1} vs W${round === 2 ? "R1" : `R${round - 1}`}M${i + 2}`,
        });
      }
    }
    rounds.push({ round, matches, exact });
    pending = count;
  }

  return { rounds, byes, size };
}

// --- Scheduling helper (shared by preview + apply) ---------------------------

const matchCategoryDefault = "Other";
const startAtFor = (base, index, gapHours) =>
  new Date(base.getTime() + index * Math.max(gapHours, 0) * 60 * 60 * 1000);

/**
 * P3: map a knockout round to the bracket stage the public bracket groups by.
 * Rounds are 1-based and only the last three carry a named stage, so a deeper
 * bracket's early rounds (e.g. a round of 16) stay unnamed rather than being
 * mislabelled as quarter-finals.
 */
export function knockoutStageForRound(roundNumber, totalRounds) {
  if (!totalRounds || totalRounds < 1 || !roundNumber) return "";
  const fromEnd = totalRounds - roundNumber; // 0 = final
  if (fromEnd === 0) return "final";
  if (fromEnd === 1) return "semi_final";
  if (fromEnd === 2) return "quarter_final";
  return "";
}

/**
 * Human slot label for a stage match: QF1..QF4, SF1, SF2, Final.
 */
export function knockoutStageLabel(stage, ordinal) {
  if (stage === "final") return "Final";
  if (stage === "third_place") return "3rd place";
  if (stage === "semi_final") return `SF${ordinal}`;
  if (stage === "quarter_final") return `QF${ordinal}`;
  return "";
}

/**
 * Wizard options shared by preview and apply. Unknown values fall back to the
 * previous behaviour, so older clients get exactly what they got before.
 */
export function fixtureOptionsFrom(body = {}) {
  return {
    format: body.format,
    startAt: body.startAt,
    gapHours: body.gapHours,
    venue: body.venue,
    legs: body.legs,
    withFinal: body.withFinal,
    teamIds: Array.isArray(body.teamIds) ? body.teamIds.map(String) : undefined,
    bestOf: body.bestOf,
    seeding: body.seeding === "random" ? "random" : "seeded",
    drawSeed: Number(body.drawSeed) > 0 ? Number(body.drawSeed) : undefined,
    thirdPlace: body.thirdPlace === true || body.thirdPlace === "true",
    groupCount: Number(body.groupCount) || undefined,
    qualifiersPerGroup: Number(body.qualifiersPerGroup) || undefined,
    playoffs: ["none", "final", "top4"].includes(body.playoffs) ? body.playoffs : undefined,
    reserveDay: body.reserveDay === true || body.reserveDay === "true",
  };
}

/** Tournament teams limited to (and ordered like) the wizard's picked ids. */
export function pickTeams(teams = [], teamIds) {
  if (!Array.isArray(teamIds) || !teamIds.length) return teams;
  const byId = new Map(teams.map((t) => [idOf(t), t]));
  return teamIds.map((id) => byId.get(String(id))).filter(Boolean);
}

/**
 * Propose fixtures for a tournament without touching the DB.
 * options: { format: 'round-robin'|'group'|'knockout', startAt, gapHours, venue,
 *   legs: 1|2, withFinal }
 * `legs: 2` plays every league/group pair twice (T1.5). `withFinal` ends a
 * league with the final as a to-be-decided row: its teams come from the points
 * table, so it is created later, never by apply.
 * Returns a summary meant for both preview and apply.
 */
export function planTournamentFixtures(tournament, options = {}) {
  const teams = pickTeams(tournament.teams || [], options.teamIds);
  const scoped = { type: tournament.type, groups: tournament.groups, venue: tournament.venue, teams };
  const plan = planFixturesFor(scoped, options);
  const rules = defaultRules({
    matchFormat: tournament.format,
    totalOvers: tournament.totalOvers,
    pointsConfig: tournament.pointsConfig,
  });
  if (options.reserveDay) rules.reserveDay = true;
  plan.teamCount = teams.length;
  plan.rules = rules;
  plan.rulesText = rulesInPlainWords(rules);
  plan.estimate = countFixtures(plan.format, teams.length, options);
  return plan;
}

function planFixturesFor(tournament, options = {}) {
  const format = options.format || "round-robin";
  const legs = Number(options.legs) === 2 ? 2 : 1;
  const withFinal = options.withFinal === true || options.withFinal === "true" || options.playoffs === "final";
  const topFour = options.playoffs === "top4";
  const base = options.startAt ? new Date(options.startAt) : new Date();
  const gapHours = toNumber(options.gapHours, 2);
  const venue = options.venue || tournament.venue || "";
  const warnings = [];
  const planned = []; // { matchNumber, round, group, team1, team2, startAt, venue, isTbd }

  let matchNumber = 0;
  let nextStart = () => {
    const start = startAtFor(base, planned.length, gapHours);
    return start;
  };

  const pushr = (round, group, pair) => {
    matchNumber += 1;
    planned.push({
      matchNumber,
      round,
      group: group || "",
      team1: pair.team1,
      team2: pair.team2,
      startAt: nextStart(),
      venue,
      isTbd: !(pair.team1 != null && pair.team2 != null),
    });
  };

  if (format === "single" || format === "series") {
    const list = tournament.teams || [];
    const bestOf = format === "single" ? 1 : normalizeBestOf(options.bestOf);
    if (list.length !== 2) {
      warnings.push((format === "single" ? "A single match" : "A series") + " needs exactly 2 teams (picked " + list.length + ").");
    }
    if (list.length >= 2) {
      for (const fx of seriesFixtures(list[0], list[1], bestOf)) {
        matchNumber += 1;
        planned.push({
          matchNumber,
          round: fx.round,
          group: "",
          team1: fx.team1,
          team2: fx.team2,
          startAt: nextStart(),
          venue,
          isTbd: false,
          stage: "",
          stageLabel: bestOf > 1 ? fx.stageLabel : "",
        });
      }
    }
    return {
      format,
      bestOf,
      decidesAfter: Math.floor(bestOf / 2) + 1,
      type: tournament.type,
      totalMatches: planned.length,
      tbdMatches: 0,
      rounds: groupRounds(planned),
      matches: planned,
      warnings,
    };
  }

  if (format === "knockout" || tournament.type === "knockout") {
    const seeding = options.seeding === "random" ? "random" : "seeded";
    const drawSeed = seeding === "random" ? options.drawSeed || newDrawSeed() : undefined;
    const drawOrder = seeding === "random" ? shuffleWithSeed(tournament.teams || [], drawSeed) : tournament.teams || [];
    const { rounds } = generateKnockoutRoundStructure(drawOrder);
    const totalRounds = rounds.length;
    const stageOrdinal = {};
    for (const rd of rounds) {
      const stage = knockoutStageForRound(rd.round, totalRounds);
      for (const match of rd.matches) {
        matchNumber += 1;
        let stageLabel = "";
        if (stage) {
          stageOrdinal[stage] = (stageOrdinal[stage] || 0) + 1;
          stageLabel = knockoutStageLabel(stage, stageOrdinal[stage]);
        }
        planned.push({
          matchNumber,
          round: rd.round,
          group: "",
          team1: match.team1,
          team2: match.team2,
          startAt: nextStart(),
          venue,
          isTbd: match.isTbd,
          stage,
          stageLabel,
        });
      }
      if (stage === "semi_final" && options.thirdPlace) {
        // Losers of the semi-finals; created by hand once both are known.
        matchNumber += 1;
        planned.push({
          matchNumber,
          round: rd.round + 1,
          group: "",
          team1: null,
          team2: null,
          startAt: nextStart(),
          venue,
          isTbd: true,
          stage: "third_place",
          stageLabel: knockoutStageLabel("third_place"),
          seeds: ["Loser SF1", "Loser SF2"],
        });
      }
    }
    if ((tournament.teams || []).length < 2) {
      warnings.push("Knockout requires at least 2 teams.");
    }
    return {
      format: "knockout",
      seeding,
      drawSeed,
      thirdPlace: Boolean(options.thirdPlace),
      type: tournament.type,
      totalMatches: planned.filter((p) => !p.isTbd).length,
      tbdMatches: planned.filter((p) => p.isTbd).length,
      rounds: groupRounds(planned),
      matches: planned,
      warnings,
    };
  }

  if (format === "group" || tournament.type === "group-stage" || tournament.type === "mixed") {
    let groups = tournament.groups || [];
    let autoGroups = null;
    if (!groups.length && options.groupCount) {
      // Wizard: split the picked teams by snake seeding; saved on apply.
      autoGroups = splitIntoGroups(tournament.teams || [], options.groupCount);
      groups = autoGroups;
    }
    if (!groups.length) {
      warnings.push("No groups assigned yet — assign groups before generating group fixtures.");
    }
    if (withFinal) {
      warnings.push("A final after a group stage comes from the knockout fixtures, not from this option.");
    }
    for (const group of groups) {
      const roundRows = roundRobinLegs(generateRoundRobinRounds(group.teams || []), legs);
      for (const rr of roundRows) {
        for (const match of rr.matches) {
          pushr(rr.round, group.name || "Group", match);
        }
        if (rr.bye != null) {
          planned.push({
            matchNumber: (matchNumber += 1),
            round: rr.round,
            group: group.name || "Group",
            team1: rr.bye,
            team2: null,
            startAt: nextStart(),
            venue,
            isTbd: true,
            bye: true,
          });
        }
      }
    }
    if (options.qualifiersPerGroup && groups.length) {
      const qualifiers = groups.length * options.qualifiersPerGroup;
      if ((groups.length === 1 || groups.length % 2 === 0) && isBracketSize(qualifiers)) {
        const lastRound = Math.max(0, ...planned.map((row) => row.round || 0));
        const rows = playoffRows(groupQualifierPairs(groups.map((g) => g.name || "Group"), options.qualifiersPerGroup), {
          thirdPlace: options.thirdPlace,
          startRound: lastRound + 1,
        });
        for (const row of rows) {
          matchNumber += 1;
          planned.push({ matchNumber, group: "", team1: null, team2: null, startAt: nextStart(), venue, ...row });
        }
      } else {
        warnings.push("Pick groups and qualifiers so 2, 4, 8 or 16 teams reach the knockout (with an even number of groups).");
      }
    }
    return {
      format: "group",
      autoGroups,
      qualifiersPerGroup: options.qualifiersPerGroup || 0,
      legs,
      type: tournament.type,
      totalMatches: planned.filter((p) => !p.isTbd).length,
      tbdMatches: planned.filter((p) => p.isTbd).length,
      rounds: groupRounds(planned),
      matches: planned,
      warnings,
    };
  }

  // league / round-robin default
  const roundRows = roundRobinLegs(generateRoundRobinRounds(tournament.teams || []), legs);
  for (const rr of roundRows) {
    for (const match of rr.matches) {
      pushr(rr.round, "", match);
    }
    if (rr.bye != null) {
      planned.push({
        matchNumber: (matchNumber += 1),
        round: rr.round,
        group: "",
        team1: rr.bye,
        team2: null,
        startAt: nextStart(),
        venue,
        isTbd: true,
        bye: true,
      });
    }
  }
  if (topFour && (tournament.teams || []).length >= 4) {
    const lastRound = roundRows.at(-1)?.round || 0;
    for (const row of playoffRows(leaguePlayoffPairs("top4"), { startRound: lastRound + 1 })) {
      matchNumber += 1;
      planned.push({ matchNumber, group: "", team1: null, team2: null, startAt: nextStart(), venue, ...row });
    }
  } else if (topFour) {
    warnings.push("Top-four playoffs need at least 4 teams.");
  }
  if (withFinal && !topFour && (tournament.teams || []).length >= 2) {
    // 1st v 2nd on the points table once the league is over; shown, not created.
    planned.push({
      matchNumber: (matchNumber += 1),
      round: (roundRows.at(-1)?.round || 0) + 1,
      group: "",
      team1: null,
      team2: null,
      startAt: nextStart(),
      venue,
      isTbd: true,
      stage: "final",
      stageLabel: "Final",
      seeds: ["1st on the points table", "2nd on the points table"],
    });
  }
  return {
    format: "round-robin",
    legs,
    final: withFinal && !topFour,
    playoffs: topFour ? "top4" : withFinal ? "final" : "none",
    type: tournament.type,
    totalMatches: planned.filter((p) => !p.isTbd).length,
    tbdMatches: planned.filter((p) => p.isTbd).length,
    rounds: groupRounds(planned),
    matches: planned,
    warnings,
  };
}

const groupRounds = (planned) => {
  const map = new Map();
  for (const match of planned) {
    const key = `${match.round || 1}:${match.group || ""}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(match);
  }
  return Array.from(map.entries()).map(([key, matches]) => {
    const [round, group] = key.split(":");
    return { round: Number(round), group, matches };
  });
};

/** Unordered pair key used to detect duplicate fixtures. */
export const fixturePairKey = (teamA, teamB) => {
  const sorted = [idOf(teamA), idOf(teamB)].sort();
  return `pair:${sorted[0]}:${sorted[1]}`;
};

export default { updateTournamentPoints, recomputeTournamentPoints, planTournamentFixtures };