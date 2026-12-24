import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Team from "../src/models/Team.js";
import Player from "../src/models/Player.js";
import Match from "../src/models/Match.js";
import { updateScore, revertLastBall, setBowler, startSuperOverInnings } from "../src/controllers/scoreController.js";
import { setOpeners } from "../src/controllers/matchController.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";
import { checkWrongTeamScorecards, wrongTeamRows } from "../src/scripts/checkWrongTeamScorecards.js";

// Status check, 24 Dec 2026: the ball that ended innings 1 wrote its batters
// into innings 2, so the public page showed the fielding side's players as
// batting through the break, and the server then took balls from them.

let mongod;
let seq = 0;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);

  const [teamA, teamB] = await Team.create([
    { name: "OPENCODE_TEST_break_crease_a" },
    { name: "OPENCODE_TEST_break_crease_b" },
  ]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;

  const names = ["a1", "a2", "a3", "aBowl", "b1", "b2", "b3", "bBowl", "guest1", "guest2"];
  const players = await Player.create(names.map((name) => ({ name: `OPENCODE_TEST_crease_${name}` })));
  names.forEach((name, index) => { ids[name] = players[index]._id; });
});

after(async () => {
  await stopTestDb(mongod);
});

const same = (a, b) => String(a?._id || a || "") === String(b?._id || b || "");

const emptyInnings = (team, overrides = {}) => ({
  team,
  runs: 0,
  wickets: 0,
  balls: 0,
  overs: 0,
  status: "upcoming",
  batting: [],
  bowling: [],
  oversHistory: [],
  partnerships: [],
  fallOfWickets: [],
  ...overrides,
});

/** Innings 1 of a one-over match, `legal` singles in, team A's a1 and a2 batting. */
const firstInnings = (legal, overrides = {}) =>
  emptyInnings(ids.teamA, {
    runs: legal,
    balls: legal,
    status: "live",
    currentBatsman1: ids.a1,
    currentBatsman2: ids.a2,
    onStrikeBatsman: ids.a1,
    currentBowler: ids.bBowl,
    batting: [ids.a1, ids.a2].map((player) => ({ player, runs: 0, balls: 0, isOut: false })),
    bowling: [{ player: ids.bBowl, balls: legal, runs: legal }],
    oversHistory: legal
      ? [{
          overNumber: 0,
          bowler: ids.bBowl,
          runsScored: legal,
          balls: Array.from({ length: legal }, (_, i) => ({
            ballNumber: i + 1,
            displayBallNumber: i + 1,
            runs: 1,
            batsmanRuns: 1,
            batsmanOnStrike: ids.a1,
            batsmanNonStrike: ids.a2,
            bowler: ids.bBowl,
          })),
        }]
      : [],
    ...overrides,
  });

const bothXIs = () => [
  { team: ids.teamA, players: [ids.a1, ids.a2, ids.a3, ids.aBowl] },
  { team: ids.teamB, players: [ids.b1, ids.b2, ids.b3, ids.bBowl] },
];

async function newMatch(overrides = {}) {
  seq += 1;
  return Match.create({
    title: `OPENCODE_TEST_break_crease_${seq}`,
    matchType: "Custom",
    teams: [ids.teamA, ids.teamB],
    totalOvers: 1,
    status: "live",
    currentInnings: 0,
    playingXI: bothXIs(),
    innings: [firstInnings(5), emptyInnings(ids.teamB)],
    ...overrides,
  });
}

/** The state between the innings: innings 1 is over, innings 2 has `second`. */
const atTheBreak = (second = {}, overrides = {}) =>
  newMatch({
    status: "innings_break",
    currentInnings: 1,
    innings: [firstInnings(6, { status: "completed" }), emptyInnings(ids.teamB, { target: 7, ...second })],
    ...overrides,
  });

async function call(handler, match, body) {
  const res = mockRes();
  await handler(mockReq({ params: { matchId: String(match._id) }, body }), res);
  return res;
}

const ball = (inningsIndex, striker, nonStriker, bowler, extra = {}) => ({
  inningsIndex,
  runs: 1,
  batsmanOnStrikeId: String(striker),
  batsmanNonStrikeId: String(nonStriker),
  bowlerId: String(bowler),
  ...extra,
});

const stored = (match) => Match.findById(match._id).lean();

const assertEmptyCrease = (innings) => {
  assert.equal(innings.currentBatsman1 ?? null, null);
  assert.equal(innings.currentBatsman2 ?? null, null);
  assert.equal(innings.onStrikeBatsman ?? null, null);
};

test("the last ball of innings 1 leaves innings 2 with nobody at the crease", async () => {
  const match = await newMatch();

  const res = await call(updateScore, match, ball(0, ids.a1, ids.a2, ids.bBowl));

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const after = await stored(match);
  assert.equal(after.innings[0].status, "completed");
  assert.equal(after.currentInnings, 1);
  assertEmptyCrease(after.innings[1]);
  const pair = [after.innings[0].currentBatsman1, after.innings[0].currentBatsman2].map(String).sort();
  assert.deepEqual(pair, [ids.a1, ids.a2].map(String).sort(), "innings 1 keeps its own last pair");
});

test("a batter sent in on a wicket that ends the innings never came in", async () => {
  const match = await newMatch();

  const res = await call(updateScore, match, ball(0, ids.a1, ids.a2, ids.bBowl, {
    runs: 0,
    isWicket: true,
    wicketType: "bowled",
    dismissedPlayerId: String(ids.a1),
    nextBatsmanId: String(ids.a3),
  }));

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const [first, second] = (await stored(match)).innings;
  assertEmptyCrease(second);
  const crease = [first.currentBatsman1, first.currentBatsman2, first.onStrikeBatsman];
  assert.ok(!crease.some((id) => same(id, ids.a3)), "a3 did not bat");
  assert.ok(crease.some((id) => same(id, ids.a2)), "a2 is still not out");
});

test("a wicket inside the innings still brings the next batter in", async () => {
  const match = await newMatch({ innings: [firstInnings(2), emptyInnings(ids.teamB)] });

  const res = await call(updateScore, match, ball(0, ids.a1, ids.a2, ids.bBowl, {
    runs: 0,
    isWicket: true,
    wicketType: "bowled",
    dismissedPlayerId: String(ids.a1),
    nextBatsmanId: String(ids.a3),
  }));

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const [first] = (await stored(match)).innings;
  assert.ok(same(first.onStrikeBatsman, ids.a3));
});

test("undoing the last ball of innings 1 puts its batters back and leaves innings 2 empty", async () => {
  const match = await newMatch();
  await call(updateScore, match, ball(0, ids.a1, ids.a2, ids.bBowl));

  const res = await call(revertLastBall, match, { inningsIndex: 0 });

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const after = await stored(match);
  assert.equal(after.status, "live");
  assert.equal(after.currentInnings, 0);
  assert.ok(same(after.innings[0].onStrikeBatsman, ids.a1));
  assertEmptyCrease(after.innings[1]);
});

test("a ball by the other team's batters is refused and nothing is written", async () => {
  const match = await atTheBreak();

  const res = await call(updateScore, match, ball(1, ids.a1, ids.a2, ids.aBowl));

  assert.equal(res.statusCode, 400, JSON.stringify(res.body));
  assert.equal(res.body.code, "BATTER_NOT_IN_BATTING_TEAM");
  assert.match(res.body.message, /OPENCODE_TEST_break_crease_b/, "names the batting team");
  const after = await stored(match);
  assert.equal(after.status, "innings_break");
  assert.equal(after.innings[1].balls, 0);
  assert.equal(after.innings[1].batting.length, 0);
});

test("a break saved by the old code is refused until the right openers are set, then scores", async () => {
  const match = await atTheBreak({
    currentBatsman1: ids.a1,
    currentBatsman2: ids.a2,
    onStrikeBatsman: ids.a1,
  });

  // The stored pair wins over the pair in the request, so it has to be put right.
  const refused = await call(updateScore, match, ball(1, ids.b1, ids.b2, ids.aBowl));
  assert.equal(refused.statusCode, 400, JSON.stringify(refused.body));
  assert.equal(refused.body.code, "BATTER_NOT_IN_BATTING_TEAM");

  const openers = await call(setOpeners, match, {
    inningsIndex: 1, batsman1Id: String(ids.b1), batsman2Id: String(ids.b2),
  });
  assert.equal(openers.statusCode, 200, JSON.stringify(openers.body));

  const res = await call(updateScore, match, ball(1, ids.b1, ids.b2, ids.aBowl));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const after = await stored(match);
  assert.equal(after.innings[1].balls, 1);
  assert.ok(after.innings[1].batting.every((row) => [ids.b1, ids.b2].some((id) => same(id, row.player))));
});

test("a new batter from the other team is refused with the wicket", async () => {
  const match = await newMatch({ innings: [firstInnings(2), emptyInnings(ids.teamB)] });

  const res = await call(updateScore, match, ball(0, ids.a1, ids.a2, ids.bBowl, {
    runs: 0,
    isWicket: true,
    wicketType: "bowled",
    dismissedPlayerId: String(ids.a1),
    nextBatsmanId: String(ids.b3),
  }));

  assert.equal(res.statusCode, 400, JSON.stringify(res.body));
  assert.equal(res.body.code, "BATTER_NOT_IN_BATTING_TEAM");
  assert.equal((await stored(match)).innings[0].wickets, 0);
});

test("openers from the other team are refused", async () => {
  const match = await atTheBreak();

  const res = await call(setOpeners, match, {
    inningsIndex: 1, batsman1Id: String(ids.b1), batsman2Id: String(ids.a2),
  });

  assert.equal(res.statusCode, 400, JSON.stringify(res.body));
  assert.equal(res.body.code, "BATTER_NOT_IN_BATTING_TEAM");
  assertEmptyCrease((await stored(match)).innings[1]);
});

test("a super over opens with the side that batted second, and refuses the other side's batters", async () => {
  const level = () => newMatch({
    status: "pending_tie_resolution",
    tieResolution: "super_over",
    currentInnings: 1,
    innings: [
      firstInnings(6, { status: "completed" }),
      emptyInnings(ids.teamB, { runs: 6, balls: 6, target: 7, status: "completed" }),
    ],
  });

  const match = await level();
  const wrong = await call(startSuperOverInnings, match, {
    batsmenIds: [String(ids.a1), String(ids.a2)], bowlerId: String(ids.bBowl),
  });
  assert.equal(wrong.statusCode, 400, JSON.stringify(wrong.body));
  assert.equal(wrong.body.code, "BATTER_NOT_IN_BATTING_TEAM");
  assert.equal((await stored(match)).innings.length, 2, "no super over innings is added");

  const right = await call(startSuperOverInnings, match, {
    batsmenIds: [String(ids.b1), String(ids.b2)], bowlerId: String(ids.aBowl),
  });
  assert.equal(right.statusCode, 200, JSON.stringify(right.body));
  const after = await stored(match);
  assert.ok(same(after.innings[2].team, ids.teamB));

  const res = await call(updateScore, match, ball(2, ids.b1, ids.b2, ids.aBowl));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
});

// The club's Squads screen saves `squad15`; the setup wizard saves `playingXI`.
test("a match with only its squads saved refuses the other team's batters too", async () => {
  const match = await atTheBreak({}, { playingXI: [], squad15: bothXIs() });

  const wrong = await call(updateScore, match, ball(1, ids.a1, ids.a2, ids.aBowl));
  assert.equal(wrong.statusCode, 400, JSON.stringify(wrong.body));
  assert.equal(wrong.body.code, "BATTER_NOT_IN_BATTING_TEAM");

  const right = await call(updateScore, match, ball(1, ids.b1, ids.b2, ids.aBowl));
  assert.equal(right.statusCode, 200, JSON.stringify(right.body));
});

// Club matches are often scored with players nobody listed first.
test("players in neither XI can bat", async () => {
  const match = await atTheBreak();
  const res = await call(updateScore, match, ball(1, ids.guest1, ids.guest2, ids.aBowl));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
});

test("a player in both XIs can bat for both", async () => {
  const [xiA, xiB] = bothXIs();
  const match = await atTheBreak({}, {
    playingXI: [xiA, { ...xiB, players: [...xiB.players, ids.a1] }],
  });
  const res = await call(updateScore, match, ball(1, ids.a1, ids.b1, ids.aBowl));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
});

test("a match without saved line-ups scores as before", async () => {
  const match = await atTheBreak({}, { playingXI: [] });
  const res = await call(updateScore, match, ball(1, ids.b1, ids.b2, ids.aBowl));
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
});

// The same rule for the bowler: a player listed only for the batting team
// cannot bowl to it.
test("from the last ball of innings 1 into innings 2: both sides' players are checked", async () => {
  const match = await newMatch();
  assert.equal((await call(updateScore, match, ball(0, ids.a1, ids.a2, ids.bBowl))).statusCode, 200);

  const openers = await call(setOpeners, match, {
    inningsIndex: 1, batsman1Id: String(ids.b1), batsman2Id: String(ids.b2),
  });
  assert.equal(openers.statusCode, 200, JSON.stringify(openers.body));

  // The bowler of innings 1 now bats; he cannot also bowl this innings.
  const wrong = await call(updateScore, match, ball(1, ids.b1, ids.b2, ids.bBowl));
  assert.equal(wrong.statusCode, 400, JSON.stringify(wrong.body));
  assert.equal(wrong.body.code, "BOWLER_NOT_IN_BOWLING_TEAM");
  assert.match(wrong.body.message, /OPENCODE_TEST_break_crease_a/, "names the bowling team");
  let second = (await stored(match)).innings[1];
  assert.equal(second.balls, 0);
  assert.equal(second.bowling.length, 0);

  const right = await call(updateScore, match, ball(1, ids.b1, ids.b2, ids.aBowl));
  assert.equal(right.statusCode, 200, JSON.stringify(right.body));
  second = (await stored(match)).innings[1];
  assert.equal(second.balls, 1);
  assert.deepEqual(second.bowling.map((row) => String(row.player)), [String(ids.aBowl)]);
});

test("choosing a bowler from the batting team is refused", async () => {
  const match = await atTheBreak();

  const wrong = await call(setBowler, match, { inningsIndex: 1, bowlerId: String(ids.bBowl) });
  assert.equal(wrong.statusCode, 400, JSON.stringify(wrong.body));
  assert.equal(wrong.body.code, "BOWLER_NOT_IN_BOWLING_TEAM");
  assert.equal((await stored(match)).innings[1].currentBowler ?? null, null);

  const right = await call(setBowler, match, { inningsIndex: 1, bowlerId: String(ids.aBowl) });
  assert.equal(right.statusCode, 200, JSON.stringify(right.body));
});

test("a super over refuses a bowler of the side that bats in it", async () => {
  const match = await newMatch({
    status: "pending_tie_resolution",
    tieResolution: "super_over",
    currentInnings: 1,
    innings: [
      firstInnings(6, { status: "completed" }),
      emptyInnings(ids.teamB, { runs: 6, balls: 6, target: 7, status: "completed" }),
    ],
  });

  const res = await call(startSuperOverInnings, match, {
    batsmenIds: [String(ids.b1), String(ids.b2)], bowlerId: String(ids.bBowl),
  });

  assert.equal(res.statusCode, 400, JSON.stringify(res.body));
  assert.equal(res.body.code, "BOWLER_NOT_IN_BOWLING_TEAM");
  assert.equal((await stored(match)).innings.length, 2, "no super over innings is added");
});

test("a bowler nobody listed, or listed for both sides, or in a match without line-ups, can bowl", async () => {
  const [xiA, xiB] = bothXIs();
  const cases = [
    [await atTheBreak(), ids.guest1],
    [await atTheBreak({}, { playingXI: [{ ...xiA, players: [...xiA.players, ids.b3] }, xiB] }), ids.b3],
    [await atTheBreak({}, { playingXI: [] }), ids.b3],
  ];
  for (const [match, bowler] of cases) {
    const res = await call(updateScore, match, ball(1, ids.b1, ids.b2, bowler));
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  }
});

test("the read-only check lists saved rows of the wrong team, and nothing in a clean match", async () => {
  const clean = await atTheBreak({
    batting: [{ player: ids.b1, runs: 4, balls: 3 }],
    bowling: [{ player: ids.aBowl, balls: 3, runs: 4 }],
  });
  assert.deepEqual(wrongTeamRows(await stored(clean)), []);

  const mixed = await atTheBreak({
    currentBatsman1: ids.a2,
    batting: [{ player: ids.b1, runs: 4, balls: 3 }, { player: ids.a1, runs: 9, balls: 5 }],
    bowling: [{ player: ids.bBowl, balls: 6, runs: 13 }],
  });
  assert.deepEqual(
    wrongTeamRows(await stored(mixed)).map(({ innings, place, playerId }) => [innings, place, playerId]),
    [[2, "batting", String(ids.a1)], [2, "at the crease", String(ids.a2)], [2, "bowling", String(ids.bBowl)]],
  );
});

test("the read-only check reports a saved match by name and changes nothing", async () => {
  const match = await atTheBreak({ batting: [{ player: ids.a1, runs: 9, balls: 5 }] });
  const before = JSON.stringify(await stored(match));

  const report = await checkWrongTeamScorecards();

  const found = report.matches.find((entry) => entry.matchId === String(match._id));
  assert.equal(found.teams, "OPENCODE_TEST_break_crease_a vs OPENCODE_TEST_break_crease_b");
  assert.deepEqual(found.rows.map(({ player, figures }) => [player, figures]), [["OPENCODE_TEST_crease_a1", "9 (5)"]]);
  assert.equal(JSON.stringify(await stored(match)), before);
});
