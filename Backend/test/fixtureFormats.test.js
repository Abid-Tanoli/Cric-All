// Pure fixture generators for the tournament format wizard (no DB).
import test from "node:test";
import assert from "node:assert/strict";
import {
  countFixtures,
  defaultRules,
  groupQualifierPairs,
  playoffRows,
  rulesInPlainWords,
  seriesFixtures,
  seriesState,
  shuffleWithSeed,
  splitIntoGroups,
} from "../src/services/fixtureFormats.js";
import {
  fixtureOptionsFrom,
  generateKnockoutRoundStructure,
  generateRoundRobinRounds,
  planTournamentFixtures,
  roundRobinLegs,
} from "../src/services/tournamentService.js";

const teams = (n) => Array.from({ length: n }, (_, i) => `t${i + 1}`);
const pairKey = (m) => [m.team1, m.team2].sort().join("|");

for (const n of [3, 4, 5, 6, 7, 8]) {
  test(`single round robin, ${n} teams: every pair once, nobody twice in a round`, () => {
    const rounds = generateRoundRobinRounds(teams(n));
    const all = rounds.flatMap((r) => r.matches);
    assert.equal(all.length, (n * (n - 1)) / 2);
    assert.equal(new Set(all.map(pairKey)).size, all.length);
    assert.equal(rounds.length, n % 2 ? n : n - 1);
    for (const r of rounds) {
      const playing = r.matches.flatMap((m) => [m.team1, m.team2]);
      assert.equal(new Set(playing).size, playing.length);
      if (n % 2) assert.ok(r.bye, "odd team count gives one bye per round");
    }
  });
}

test("double round robin: every pair twice, home side swapped", () => {
  const legs = roundRobinLegs(generateRoundRobinRounds(teams(5)), 2);
  const all = legs.flatMap((r) => r.matches);
  assert.equal(all.length, 20);
  const first = legs[0].matches[0];
  const mirrored = legs[5].matches[0];
  assert.deepEqual([mirrored.team1, mirrored.team2], [first.team2, first.team1]);
});

for (let n = 3; n <= 16; n += 1) {
  test(`knockout bracket, ${n} teams: n-1 matches, byes to the next power of two`, () => {
    const { rounds, byes, size } = generateKnockoutRoundStructure(teams(n));
    const total = rounds.reduce((sum, r) => sum + r.matches.length, 0);
    assert.equal(size, 2 ** Math.ceil(Math.log2(n)));
    assert.equal(byes, size - n);
    assert.equal(rounds[0].matches.length, (size - byes * 2) / 2);
    assert.equal(total, n - 1);
    assert.equal(rounds.at(-1).matches.length, 1);
  });
}

test("knockout plan: third-place match and a reproducible random draw", () => {
  const t = { teams: teams(8), type: "knockout" };
  const seeded = planTournamentFixtures(t, { format: "knockout", thirdPlace: true });
  const third = seeded.matches.filter((m) => m.stage === "third_place");
  assert.equal(third.length, 1);
  assert.deepEqual(third[0].seeds, ["Loser SF1", "Loser SF2"]);
  assert.equal(seeded.matches.length, 8);

  const a = planTournamentFixtures(t, { format: "knockout", seeding: "random", drawSeed: 42 });
  const b = planTournamentFixtures(t, { format: "knockout", seeding: "random", drawSeed: 42 });
  assert.equal(a.drawSeed, 42);
  assert.deepEqual(a.matches.map(pairKey), b.matches.map(pairKey));
  assert.deepEqual(shuffleWithSeed(teams(8), 7), shuffleWithSeed(teams(8), 7));
  assert.notDeepEqual(shuffleWithSeed(teams(8), 7), teams(8));
});

test("groups: snake split keeps sizes within one", () => {
  const groups = splitIntoGroups(teams(12), 4);
  assert.deepEqual(groups.map((g) => g.name), ["Group A", "Group B", "Group C", "Group D"]);
  assert.deepEqual(groups[0].teams, ["t1", "t8", "t9"]);
  const odd = splitIntoGroups(teams(10), 3);
  const sizes = odd.map((g) => g.teams.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
  assert.equal(sizes.reduce((x, y) => x + y, 0), 10);
});

test("groups + knockout: 8 teams, 2 groups, top 2 -> semis, final", () => {
  const plan = planTournamentFixtures({ teams: teams(8), type: "mixed" }, { format: "group", groupCount: 2, qualifiersPerGroup: 2 });
  assert.equal(plan.autoGroups.length, 2);
  const groupMatches = plan.matches.filter((m) => m.group && !m.isTbd);
  assert.equal(groupMatches.length, 12);
  const ko = plan.matches.filter((m) => m.stage);
  assert.deepEqual(ko.map((m) => m.stageLabel), ["SF1", "SF2", "Final"]);
  assert.deepEqual(ko[0].seeds, ["Winner Group A", "Runner-up Group B"]);
  assert.deepEqual(plan.estimate, countFixtures("group", 8, { groupCount: 2, qualifiersPerGroup: 2 }));
});

test("groups + knockout: 12 teams, 4 groups, top 2 -> quarter-finals", () => {
  const plan = planTournamentFixtures({ teams: teams(12), type: "mixed" }, { format: "group", groupCount: 4, qualifiersPerGroup: 2, thirdPlace: true });
  const labels = plan.matches.filter((m) => m.stage).map((m) => m.stageLabel);
  assert.deepEqual(labels, ["QF1", "QF2", "QF3", "QF4", "SF1", "SF2", "3rd place", "Final"]);
  assert.equal(plan.warnings.length, 0);
});

test("groups + knockout warns when the qualifiers do not make a bracket", () => {
  const plan = planTournamentFixtures({ teams: teams(9), type: "mixed" }, { format: "group", groupCount: 3, qualifiersPerGroup: 2 });
  assert.ok(plan.warnings.some((w) => /2, 4, 8 or 16/.test(w)));
});

test("qualifier pairs keep same-group teams apart", () => {
  assert.deepEqual(groupQualifierPairs(["Group A", "Group B"], 2), [
    ["Winner Group A", "Runner-up Group B"],
    ["Runner-up Group A", "Winner Group B"],
  ]);
  const rows = playoffRows([["a", "b"], ["c", "d"]], { thirdPlace: true });
  assert.deepEqual(rows.map((r) => r.stage), ["semi_final", "semi_final", "third_place", "final"]);
});

test("league playoffs: top four adds two semis and a final; the old final option is unchanged", () => {
  const top4 = planTournamentFixtures({ teams: teams(6), type: "league" }, { playoffs: "top4" });
  const ko = top4.matches.filter((m) => m.stage);
  assert.deepEqual(ko.map((m) => m.stageLabel), ["SF1", "SF2", "Final"]);
  assert.deepEqual(ko[0].seeds, ["1st on the points table", "4th on the points table"]);
  const old = planTournamentFixtures({ teams: teams(3), type: "league" }, { withFinal: true });
  assert.equal(old.final, true);
  assert.equal(old.matches.at(-1).stageLabel, "Final");
  assert.equal(old.totalMatches, 3);
});

test("tri-series: 3 teams double round robin plus final", () => {
  const plan = planTournamentFixtures({ teams: teams(3), type: "league" }, { legs: 2, playoffs: "final" });
  assert.equal(plan.totalMatches, 6);
  assert.equal(plan.matches.filter((m) => m.stage === "final").length, 1);
  assert.deepEqual(plan.estimate, { matches: 7, rounds: 7 });
});

test("bilateral series: best of 5, alternating home side, decided after 3 wins", () => {
  const plan = planTournamentFixtures({ teams: teams(2), type: "league" }, { format: "series", bestOf: 5 });
  assert.equal(plan.totalMatches, 5);
  assert.equal(plan.decidesAfter, 3);
  assert.equal(plan.matches[1].team1, "t2");
  assert.equal(plan.matches[0].stageLabel, "Match 1 of 5");
  assert.deepEqual(seriesFixtures("a", "b", 1).length, 1);
  const warn = planTournamentFixtures({ teams: teams(3), type: "league" }, { format: "series", bestOf: 3 });
  assert.ok(warn.warnings[0].includes("exactly 2 teams"));
});

test("series state: decided early, dead rubbers, drawn series", () => {
  assert.deepEqual(seriesState(["a", "b"], ["a", "a"], 3), {
    wins: { a: 2, b: 0 },
    played: 2,
    remaining: 1,
    decided: true,
    winner: "a",
    drawn: false,
    deadRubbers: 1,
  });
  assert.equal(seriesState(["a", "b"], ["a", "b"], 3).decided, false);
  const drawn = seriesState(["a", "b"], ["a", "b", "no_result"], 3);
  assert.equal(drawn.drawn, true);
  assert.equal(drawn.winner, null);
});

test("single match: one fixture between the two picked teams", () => {
  const plan = planTournamentFixtures({ teams: teams(4), type: "league" }, { format: "single", teamIds: ["t3", "t1"] });
  assert.equal(plan.totalMatches, 1);
  assert.deepEqual([plan.matches[0].team1, plan.matches[0].team2], ["t3", "t1"]);
});

test("picked teams limit and order the plan", () => {
  const plan = planTournamentFixtures({ teams: teams(6), type: "league" }, { teamIds: ["t2", "t4", "t6"] });
  assert.equal(plan.teamCount, 3);
  assert.equal(plan.totalMatches, 3);
});

test("rules: ICC-style defaults and plain words", () => {
  const rules = defaultRules({ matchFormat: "ODI", pointsConfig: { win: 2, tie: 1, noResult: 1 } });
  assert.equal(rules.oversPerInnings, 50);
  assert.equal(rules.bowlerQuota, 10);
  assert.equal(rules.powerplayOvers, 10);
  assert.deepEqual(rules.tieBreak, ["points", "wins", "netRunRate", "headToHead"]);
  const words = rulesInPlainWords(rules).join(" ");
  assert.match(words, /win 2, tie 1, no result 1, loss 0/);
  assert.match(words, /super over/);
  assert.equal(defaultRules({ matchFormat: "Custom", totalOvers: 12 }).bowlerQuota, 3);
});

test("fixtureOptionsFrom keeps old requests unchanged", () => {
  const opts = fixtureOptionsFrom({ format: "round-robin", legs: 2, withFinal: true });
  assert.equal(opts.format, "round-robin");
  assert.equal(opts.teamIds, undefined);
  assert.equal(opts.seeding, "seeded");
  assert.equal(opts.playoffs, undefined);
});

test("live preview counts match the generated plans", () => {
  assert.deepEqual(countFixtures("round-robin", 5, { legs: 1 }), { matches: 10, rounds: 5 });
  assert.deepEqual(countFixtures("knockout", 6, { thirdPlace: true }), { matches: 6, rounds: 3 });
  assert.deepEqual(countFixtures("series", 2, { bestOf: 3 }), { matches: 3, rounds: 3 });
  for (const n of [4, 6, 8]) {
    const plan = planTournamentFixtures({ teams: teams(n), type: "knockout" }, { format: "knockout" });
    assert.equal(plan.matches.length, countFixtures("knockout", n).matches);
  }
});
