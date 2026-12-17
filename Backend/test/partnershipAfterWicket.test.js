import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import validate from "../src/middleware/validate.js";
import { updateScoreSchema, revertLastBallSchema, editBallSchema } from "../src/validators/scoreValidators.js";
import { updateScore, revertLastBall, editBall } from "../src/controllers/scoreController.js";
import { getMatchPartnershipsSummary } from "../src/controllers/matchController.js";
import { getMatchPartnerships, getActivePartnership } from "../src/controllers/analyticsController.js";
import Partnership from "../src/models/Partnership.js";
import { ScoringEngine } from "../src/services/scoring/ScoringEngine.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// QA 8 Dec 2026: after a wicket, the partnership was recorded under the wrong
// pair. The wicket closed the stand first, then the partnership step saw it
// closed and opened a new one for the wicket ball's own batters (one of them
// the batter just out). The closed stand lost its last ball, and the next
// pair's runs went into the stand of the batter who was out.
//
// The rule now: the wicket ball counts in the stand it ends, and the next
// pair's stand opens on the next delivery they face.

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

const stand = (p) => ({
  batsman1: p.batsman1 == null ? null : String(p.batsman1),
  batsman2: p.batsman2 == null ? null : String(p.batsman2),
  runs: p.runs,
  balls: p.balls,
  startedAt: p.startedAt,
  endedAt: p.endedAt ?? null,
  endedBy: p.endedBy == null ? null : String(p.endedBy),
});

const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] || 0), 0);

test("engine: the wicket ball counts in the stand it ends; the next pair starts on their first ball", () => {
  const engine = newEngine();
  engine.processDelivery(ball({ runs: 0 }));
  engine.processDelivery(ball({ isWicket: true, wicketType: "caught", dismissedPlayer: "batter-1", fielder: "fielder-1" }));

  let innings = engine.match.innings[0];
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 0, balls: 2, startedAt: 1, endedAt: 1, endedBy: "batter-1" },
  ], "one stand, ended by the wicket, holding both balls; no stand for the batter who is out");

  engine.processDelivery(ball({ batsmanOnStrike: "batter-3", runs: 1 }));
  innings = engine.match.innings[0];
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 0, balls: 2, startedAt: 1, endedAt: 1, endedBy: "batter-1" },
    { batsman1: "batter-3", batsman2: "batter-2", runs: 1, balls: 1, startedAt: 2, endedAt: null, endedBy: null },
  ]);
});

test("engine: runs and extras on a wicket ball stay with the stand it ends", () => {
  const engine = newEngine();
  engine.processDelivery(ball({ runs: 2 }));
  // One run completed, then the non-striker run out going for the second.
  engine.processDelivery(ball({ runs: 1, isWicket: true, wicketType: "runOut", dismissedPlayer: "batter-2", fielder: "fielder-1" }));
  // The new batter is stumped off a wide: the wide's run is the stand's, the
  // ball is not one of the six.
  engine.processDelivery(ball({ batsmanOnStrike: "batter-3", batsmanNonStrike: "batter-1", isWide: true, isWicket: true, wicketType: "stumped", dismissedPlayer: "batter-3" }));

  const innings = engine.match.innings[0];
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 3, balls: 2, startedAt: 1, endedAt: 1, endedBy: "batter-2" },
    { batsman1: "batter-3", batsman2: "batter-1", runs: 1, balls: 0, startedAt: 2, endedAt: 2, endedBy: "batter-3" },
  ]);
  assert.equal(sum(innings.partnerships, "runs"), innings.runs);
  assert.equal(sum(innings.partnerships, "balls"), innings.balls);
});

test("engine: a wicket on the first ball of the innings is a stand of its own", () => {
  const engine = newEngine();
  engine.processDelivery(ball({ isWicket: true, wicketType: "bowled", dismissedPlayer: "batter-1" }));
  assert.deepEqual(engine.match.innings[0].partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 0, balls: 1, startedAt: 1, endedAt: 1, endedBy: "batter-1" },
  ]);
});

test("engine: undo takes the ball back out of its stand and reopens a stand the wicket ended", () => {
  const engine = newEngine();
  engine.processDelivery(ball({ runs: 4 }));
  engine.processDelivery(ball({ isWicket: true, wicketType: "bowled", dismissedPlayer: "batter-1" }));
  engine.processDelivery(ball({ batsmanOnStrike: "batter-3", runs: 1 }));

  // Undo the new pair's only ball: their stand goes, the ended one stays ended.
  engine.processDelivery(ball({ revertBall: true }));
  let innings = engine.match.innings[0];
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 4, balls: 2, startedAt: 1, endedAt: 1, endedBy: "batter-1" },
  ]);

  // Undo the wicket: the stand is open again, without the wicket ball.
  engine.processDelivery(ball({ revertBall: true }));
  innings = engine.match.innings[0];
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 4, balls: 1, startedAt: 1, endedAt: null, endedBy: null },
  ]);

  // Scoring on carries the same stand.
  engine.processDelivery(ball({ runs: 2 }));
  innings = engine.match.innings[0];
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: "batter-1", batsman2: "batter-2", runs: 6, balls: 2, startedAt: 1, endedAt: null, endedBy: null },
  ]);
});

// ---------------------------------------------------------------------------
// Through the route's validator and controller, saved to the database
// ---------------------------------------------------------------------------

let mongod;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);
  const [teamA, teamB] = await Team.create([{ name: "Partnership A" }, { name: "Partnership B" }]);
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
    title: `partnership-${Date.now()}-${Math.random()}`,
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

const score = async (matchId, body = {}) => {
  const res = await run(updateScoreSchema, updateScore, {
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
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res;
};

const undo = async (matchId) => {
  const res = await run(revertLastBallSchema, revertLastBall, {
    params: { matchId: String(matchId) },
    body: { inningsIndex: 0 },
  });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res;
};

const stored = async (matchId) => (await Match.findById(matchId).lean()).innings[0];

test("a saved wicket keeps the ended stand closed, and the next pair's stand opens on their first ball", async () => {
  const match = await newMatch();
  await score(match._id, { runs: 0 });
  await score(match._id, { isWicket: true, wicketType: "caught", nextBatsmanId: String(ids.bat3) });

  let innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: String(ids.bat1), batsman2: String(ids.bat2), runs: 0, balls: 2, startedAt: 1, endedAt: 1, endedBy: String(ids.bat1) },
  ], "the ended stand is saved as ended, with the wicket ball in it");

  await score(match._id, { runs: 1, batsmanOnStrikeId: String(ids.bat3) });
  innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: String(ids.bat1), batsman2: String(ids.bat2), runs: 0, balls: 2, startedAt: 1, endedAt: 1, endedBy: String(ids.bat1) },
    { batsman1: String(ids.bat3), batsman2: String(ids.bat2), runs: 1, balls: 1, startedAt: 2, endedAt: null, endedBy: null },
  ]);

  // Undo the new pair's ball, then the wicket: back to one open stand.
  await undo(match._id);
  innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: String(ids.bat1), batsman2: String(ids.bat2), runs: 0, balls: 2, startedAt: 1, endedAt: 1, endedBy: String(ids.bat1) },
  ]);

  await undo(match._id);
  innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: String(ids.bat1), batsman2: String(ids.bat2), runs: 0, balls: 1, startedAt: 1, endedAt: null, endedBy: null },
  ]);

  await score(match._id, { runs: 3 });
  innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map(stand), [
    { batsman1: String(ids.bat1), batsman2: String(ids.bat2), runs: 3, balls: 2, startedAt: 1, endedAt: null, endedBy: null },
  ]);
});

test("editing a ball keeps the saved stands in step with the balls", async () => {
  const match = await newMatch();
  await score(match._id, { runs: 0 });
  await score(match._id, { isWicket: true, wicketType: "bowled", nextBatsmanId: String(ids.bat3) });
  await score(match._id, { runs: 0, batsmanOnStrikeId: String(ids.bat3) });

  let innings = await stored(match._id);
  const over = innings.oversHistory[0];
  const edit = async (ballNumber, body) => {
    const res = await run(editBallSchema, editBall, {
      params: { matchId: String(match._id) },
      body: { inningsIndex: 0, overNumber: over.overNumber, ballNumber, ...body },
    });
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  };

  // An edit cannot add or take away a wicket (Undo does that); it changes
  // runs and extras on either side of one.
  await edit(over.balls[0].ballNumber, { runs: 4 });
  innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map((p) => [p.runs, p.balls, p.startedAt, p.endedAt ?? null]), [
    [4, 2, 1, 1],
    [0, 1, 2, null],
  ], "the edited runs reach the stand the wicket ended");

  await edit(over.balls[2].ballNumber, { runs: 1, isWide: true });
  innings = await stored(match._id);
  assert.deepEqual(innings.partnerships.map((p) => [p.runs, p.balls, p.startedAt, p.endedAt ?? null]), [
    [4, 2, 1, 1],
    [2, 0, 2, null],
  ], "a wide with a run is 2 runs and no ball for the new pair");
  assert.equal(sum(innings.partnerships, "runs"), innings.runs);
  assert.equal(sum(innings.partnerships, "balls"), innings.balls);
});


test("the partnerships summary marks no stand current between a wicket and the next pair's first ball", async () => {
  const match = await newMatch();
  const summary = async () => {
    const res = mockRes();
    await getMatchPartnershipsSummary(mockReq({ params: { id: String(match._id) } }), res);
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
    return res.body.innings[0].partnerships.map((p) => [p.runs, p.balls, p.isCurrent]);
  };

  await score(match._id, { runs: 2 });
  assert.deepEqual(await summary(), [[2, 1, true]], "the opening stand is current while it is open");

  await score(match._id, { isWicket: true, wicketType: "bowled", nextBatsmanId: String(ids.bat3) });
  assert.deepEqual(await summary(), [[2, 2, false]], "the stand the wicket ended is not current");

  await score(match._id, { runs: 1, batsmanOnStrikeId: String(ids.bat3) });
  assert.deepEqual(await summary(), [[2, 2, false], [1, 1, true]]);
});


// The Analytics tab's partnership wheel reads these two routes. They used to
// read the separate per-ball Partnership collection, which dropped the wicket
// ball and each stand's first ball, so the wheel showed less than the
// Partnerships tab.
const analyticsStands = async (matchId, inning = "1") => {
  const res = mockRes();
  await getMatchPartnerships(mockReq({ params: { id: String(matchId), inning } }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res.body.map((p) => [p.wicketNumber, p.runs, p.balls, p.isActive, String(p.batsman1Id), String(p.batsman2Id)]);
};
const activeStand = async (matchId) => {
  const res = mockRes();
  await getActivePartnership(mockReq({ params: { id: String(matchId), inning: "1" } }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res.body;
};

test("the Analytics partnership routes give the same stands as the scorecard, wicket ball and first balls included", async () => {
  const match = await newMatch();
  const [b1, b2, b3] = [String(ids.bat1), String(ids.bat2), String(ids.bat3)];
  await score(match._id, { runs: 4 });
  await score(match._id, { runs: 1 });
  // After the single bat2 is on strike, and is caught.
  await score(match._id, {
    isWicket: true, wicketType: "caught", batsmanOnStrikeId: b2, batsmanNonStrikeId: b1, nextBatsmanId: b3,
  });

  assert.deepEqual(await analyticsStands(match._id), [[1, 5, 3, false, b1, b2]], "the wicket ball counts in the stand it ends");
  assert.deepEqual(await activeStand(match._id), {}, "no stand is active before the new pair faces a ball");

  await score(match._id, { runs: 2, batsmanOnStrikeId: b3, batsmanNonStrikeId: b1 });
  assert.deepEqual(await analyticsStands(match._id), [
    [1, 5, 3, false, b1, b2],
    [2, 2, 1, true, b3, b1],
  ], "the new pair's first ball opens their stand");
  const active = await activeStand(match._id);
  assert.deepEqual([active.wicketNumber, active.runs, active.balls, active.isActive], [2, 2, 1, true]);

  const innings = await stored(match._id);
  const wheel = await analyticsStands(match._id);
  assert.equal(sum(wheel.map(([, runs, balls]) => ({ runs, balls })), "runs"), innings.runs);
  assert.equal(sum(wheel.map(([, runs, balls]) => ({ runs, balls })), "balls"), innings.balls);
  assert.deepEqual(await analyticsStands(match._id, "2"), [], "an innings not started has no stands");
});

test("an old match with no stands of its own still gets them from the Partnership collection", async () => {
  const match = await newMatch();
  await Partnership.create([
    { matchId: match._id, inning: 1, wicketNumber: 1, batsman1Id: ids.bat1, batsman2Id: ids.bat2, runs: 30, balls: 25, isActive: false },
    { matchId: match._id, inning: 1, wicketNumber: 2, batsman1Id: ids.bat3, batsman2Id: ids.bat2, runs: 12, balls: 9, isActive: true },
  ]);
  const [b1, b2, b3] = [String(ids.bat1), String(ids.bat2), String(ids.bat3)];
  assert.deepEqual(await analyticsStands(match._id), [
    [1, 30, 25, false, b1, b2],
    [2, 12, 9, true, b3, b2],
  ]);
  const active = await activeStand(match._id);
  assert.deepEqual([active.wicketNumber, active.runs], [2, 12]);
});

test("the Analytics partnership routes hide a match request the other club has not accepted", async () => {
  const match = await newMatch();
  await score(match._id, { runs: 1 });
  await Match.updateOne({ _id: match._id }, { $set: { "opponentRequest.status": "pending" } });
  for (const handler of [getMatchPartnerships, getActivePartnership]) {
    const res = mockRes();
    await handler(mockReq({ params: { id: String(match._id), inning: "1" } }), res);
    assert.equal(res.statusCode, 404, `${handler.name} should not show a private match`);
  }
});
