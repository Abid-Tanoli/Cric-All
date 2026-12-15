import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import validate from "../src/middleware/validate.js";
import { updateScoreSchema, revertLastBallSchema, editBallSchema } from "../src/validators/scoreValidators.js";
import { updateScore, revertLastBall, editBall } from "../src/controllers/scoreController.js";
import { ScoringEngine } from "../src/services/scoring/ScoringEngine.js";
import { computeBallAccounting } from "../src/services/scoring/ballAccounting.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// QA 8 Dec 2026, small scoring bugs:
// - a no-ball is a ball the striker faced (Law 34); only a wide is not;
// - the fall-of-wicket over counts the wicket ball itself (out on the 3rd ball
//   of the 2nd over is 1.3, not 1.2).

const engineInnings = (team) => ({
  team,
  runs: 0,
  wickets: 0,
  balls: 0,
  status: "upcoming",
  extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 },
  oversHistory: [],
  batting: [],
  bowling: [],
  fielding: [],
  partnerships: [],
  fallOfWickets: [],
});

const newEngine = () =>
  new ScoringEngine({
    matchType: "T20",
    status: "scheduled",
    currentInnings: 0,
    innings: [engineInnings({ _id: "team-1" }), engineInnings({ _id: "team-2" })],
  });

const ball = (overrides = {}) => ({
  inningsIndex: 0,
  batsmanOnStrike: "batter-1",
  batsmanNonStrike: "batter-2",
  bowler: "bowler-1",
  runs: 0,
  ...overrides,
});

const facedBy = (innings, player) => innings.batting.find((row) => String(row.player) === player)?.ballsFaced;

test("ball accounting: a no-ball and a bye are balls faced, a wide is not", () => {
  assert.equal(computeBallAccounting({ isNoBall: true, extraRuns: 1 }).batting.balls, 1);
  assert.equal(computeBallAccounting({ isNoBall: true, batsmanRuns: 4, extraRuns: 1 }).batting.balls, 1);
  assert.equal(computeBallAccounting({ isBye: true, extraRuns: 2 }).batting.balls, 1);
  assert.equal(computeBallAccounting({ isWide: true, extraRuns: 1 }).batting.balls, 0);
  assert.equal(computeBallAccounting({ batsmanRuns: 2 }).batting.balls, 1);
  // A no-ball is still not one of the over's six.
  assert.equal(computeBallAccounting({ isNoBall: true, extraRuns: 1 }).isLegal, false);
});

test("engine: the striker faces a no-ball, not a wide; undo takes the ball back", () => {
  const engine = newEngine();
  engine.processDelivery(ball({ isNoBall: true, runs: 0 }));
  engine.processDelivery(ball({ isNoBall: true, runs: 2 }));
  let innings = engine.match.innings[0];
  assert.equal(innings.balls, 0, "no-balls are not legal balls of the over");
  assert.equal(facedBy(innings, "batter-1"), 2);

  engine.processDelivery(ball({ isWide: true, runs: 0 }));
  innings = engine.match.innings[0];
  assert.equal(facedBy(innings, "batter-1"), 2, "a wide is not faced");

  engine.processDelivery(ball({ revertBall: true }));
  engine.processDelivery(ball({ revertBall: true }));
  innings = engine.match.innings[0];
  assert.equal(facedBy(innings, "batter-1"), 1, "undoing the no-ball takes its ball back");
});

test("engine: the fall-of-wicket over counts the wicket ball", () => {
  const engine = newEngine();
  for (let i = 0; i < 8; i += 1) engine.processDelivery(ball({ runs: 0 }));
  engine.processDelivery(ball({ isWicket: true, wicketType: "bowled", dismissedPlayer: "batter-1" }));
  let innings = engine.match.innings[0];
  assert.equal(innings.balls, 9);
  assert.equal(innings.fallOfWickets[0].overs, "1.3", "out on the 3rd ball of the 2nd over");

  // A run-out off a no-ball is not one of the six: the over stays where it is.
  engine.processDelivery(ball({
    batsmanOnStrike: "batter-3",
    isNoBall: true,
    isWicket: true,
    wicketType: "runOut",
    dismissedPlayer: "batter-3",
    fielder: "fielder-1",
  }));
  innings = engine.match.innings[0];
  assert.equal(innings.fallOfWickets[1].overs, "1.3");

  // The last ball of an over is written the way every other over figure is.
  for (let i = 0; i < 2; i += 1) engine.processDelivery(ball({ batsmanOnStrike: "batter-4", runs: 0 }));
  engine.processDelivery(ball({ batsmanOnStrike: "batter-4", isWicket: true, wicketType: "lbw", dismissedPlayer: "batter-4" }));
  innings = engine.match.innings[0];
  assert.equal(innings.balls, 12);
  assert.equal(innings.fallOfWickets[2].overs, "2.0");
});

// ---------------------------------------------------------------------------
// Through the route's validator and controller, saved to the database
// ---------------------------------------------------------------------------

let mongod;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);
  const [teamA, teamB] = await Team.create([{ name: "Small Bugs A" }, { name: "Small Bugs B" }]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;
  const names = ["bat1", "bat2", "bat3", "bowl1"];
  const players = await Player.create(names.map((name) => ({ name })));
  names.forEach((name, i) => {
    ids[name] = players[i]._id;
  });
});

after(async () => {
  await stopTestDb(mongod);
});

const inningsDoc = (teamId, overrides = {}) => ({
  team: teamId,
  runs: 0,
  wickets: 0,
  balls: 0,
  overs: 0,
  status: "upcoming",
  extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 },
  oversHistory: [],
  batting: [],
  bowling: [],
  partnerships: [],
  fallOfWickets: [],
  ...overrides,
});

const newMatch = () =>
  Match.create({
    title: `small-bugs-${Date.now()}-${Math.random()}`,
    matchType: "T20",
    teams: [ids.teamA, ids.teamB],
    totalOvers: 20,
    status: "live",
    currentInnings: 0,
    innings: [
      inningsDoc(ids.teamA, {
        status: "live",
        currentBatsman1: ids.bat1,
        currentBatsman2: ids.bat2,
        onStrikeBatsman: ids.bat1,
        currentBowler: ids.bowl1,
      }),
      inningsDoc(ids.teamB),
    ],
  });

function run(schema, handler, fields) {
  const req = mockReq(fields);
  const res = mockRes();
  let passed = false;
  validate(schema)(req, res, () => {
    passed = true;
  });
  assert.ok(passed, `validator rejected the request: ${JSON.stringify(res.body)}`);
  return handler(req, res).then(() => res);
}

const score = (matchId, body = {}) =>
  run(updateScoreSchema, updateScore, {
    params: { matchId: String(matchId) },
    body: {
      inningsIndex: 0,
      runs: 0,
      batsmanOnStrikeId: String(ids.bat1),
      batsmanNonStrikeId: String(ids.bat2),
      bowlerId: String(ids.bowl1),
      ...body,
    },
  });

const undo = (matchId) =>
  run(revertLastBallSchema, revertLastBall, { params: { matchId: String(matchId) }, body: { inningsIndex: 0 } });

const stored = async (matchId) => (await Match.findById(matchId).lean()).innings[0];
const ballsOf = (innings, playerId) =>
  innings.batting.find((row) => String(row.player?._id || row.player) === String(playerId))?.balls;

test("scoring a no-ball saves it as a ball faced; a wide does not; undo takes it back", async () => {
  const match = await newMatch();

  assert.equal((await score(match._id, { isNoBall: true, runs: 1 })).statusCode, 200);
  let innings = await stored(match._id);
  assert.equal(innings.balls, 0);
  assert.equal(ballsOf(innings, ids.bat1), 1, "the striker faced the no-ball");

  // One run off the no-ball crossed the batters: bat2 is on strike now.
  assert.equal((await score(match._id, {
    isWide: true,
    batsmanOnStrikeId: String(ids.bat2),
    batsmanNonStrikeId: String(ids.bat1),
  })).statusCode, 200);
  innings = await stored(match._id);
  assert.equal(ballsOf(innings, ids.bat2) ?? 0, 0, "a wide is not faced");

  assert.equal((await undo(match._id)).statusCode, 200);
  assert.equal((await undo(match._id)).statusCode, 200);
  innings = await stored(match._id);
  assert.equal(ballsOf(innings, ids.bat1) ?? 0, 0, "undoing the no-ball takes its ball back");
});

test("the saved fall of wicket counts the wicket ball", async () => {
  const match = await newMatch();
  for (let i = 0; i < 2; i += 1) assert.equal((await score(match._id, { runs: 0 })).statusCode, 200);
  const res = await score(match._id, { isWicket: true, wicketType: "bowled", nextBatsmanId: String(ids.bat3) });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const innings = await stored(match._id);
  assert.equal(innings.balls, 3);
  assert.equal(innings.fallOfWickets[0].overs, 0.3, "out on the 3rd ball of the 1st over");
});

test("editing a ball into or out of a no-ball keeps the striker's balls faced", async () => {
  const match = await newMatch();
  assert.equal((await score(match._id, { runs: 2 })).statusCode, 200);
  let innings = await stored(match._id);
  assert.equal(ballsOf(innings, ids.bat1), 1);
  const first = innings.oversHistory[0].balls[0];

  const edit = (body) =>
    run(editBallSchema, editBall, {
      params: { matchId: String(match._id) },
      body: { inningsIndex: 0, overNumber: innings.oversHistory[0].overNumber, ballNumber: first.ballNumber, ...body },
    });

  assert.equal((await edit({ runs: 2, isNoBall: true })).statusCode, 200);
  innings = await stored(match._id);
  assert.equal(innings.balls, 0, "the no-ball is not one of the six");
  assert.equal(ballsOf(innings, ids.bat1), 1, "the striker still faced it");

  assert.equal((await edit({ runs: 0, isWide: true })).statusCode, 200);
  innings = await stored(match._id);
  assert.equal(ballsOf(innings, ids.bat1), 0, "a wide is not faced");
});
