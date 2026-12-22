import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import validate from "../src/middleware/validate.js";
import { updateScoreSchema, editBallSchema } from "../src/validators/scoreValidators.js";
import { updateScore, editBall } from "../src/controllers/scoreController.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// Editing a ball (PUT /matches/:matchId/edit-ball) must leave the innings
// exactly as if the ball had been scored that way. It used to work out the
// old and new ball's effect from `runs` alone: a bye's runs stayed in the
// total when edited away and were charged to the bowler when edited in, a
// wide with runs counted its runs twice, and a run-out still credited the
// bowler. A wicket can no longer be added or removed by an edit (Abid,
// 17 Dec 2026): that changes who is out and who is at the crease, which
// only Undo and a fresh ball keep right.

let mongod;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);
  const [teamA, teamB] = await Team.create([{ name: "Edit A" }, { name: "Edit B" }]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;
  const names = ["bat1", "bat2", "bat3", "bowl1", "field1"];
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
    title: `edit-ball-${Date.now()}-${Math.random()}`,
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
};

const stored = async (matchId) => (await Match.findById(matchId).lean()).innings[0];

// The n-th ball (0-based) of the first over, as the scorer's edit sends it.
const edit = async (matchId, n, body) => {
  const over = (await stored(matchId)).oversHistory[0];
  return run(editBallSchema, editBall, {
    params: { matchId: String(matchId) },
    body: {
      inningsIndex: 0,
      overNumber: over.overNumber,
      ballNumber: over.balls[n].ballNumber,
      runs: 0,
      isWide: false,
      isNoBall: false,
      isBye: false,
      isLegBye: false,
      isWicket: false,
      wicketType: "",
      commentary: "",
      ...body,
    },
  });
};

const entryOf = (rows, playerId) => {
  const row = rows.find((r) => String(r.player) === String(playerId)) || {};
  return row;
};

// Everything a ball changes, so two innings can be compared field by field.
const snapshot = (inn) => {
  const bat = entryOf(inn.batting, ids.bat1);
  const bowl = entryOf(inn.bowling, ids.bowl1);
  return {
    runs: inn.runs,
    balls: inn.balls,
    wickets: inn.wickets,
    extras: {
      wides: inn.extras.wides,
      noBalls: inn.extras.noBalls,
      byes: inn.extras.byes,
      legByes: inn.extras.legByes,
      total: inn.extras.total,
    },
    overRuns: inn.oversHistory[0].runsScored,
    balls1: inn.oversHistory[0].balls.map((b) => ({
      runs: b.runs,
      extraRuns: b.extraRuns,
      extraType: b.extraType,
      isWide: b.isWide,
      isNoBall: b.isNoBall,
      isBye: b.isBye,
      isLegBye: b.isLegBye,
      isWicket: b.isWicket,
    })),
    batter: { runs: bat.runs, balls: bat.balls, fours: bat.fours, sixes: bat.sixes, dotBalls: bat.dotBalls },
    bowler: {
      runs: bowl.runs,
      balls: bowl.balls,
      wides: bowl.wides,
      noBalls: bowl.noBalls,
      wickets: bowl.wickets,
      dotBalls: bowl.dotBalls,
    },
    partnerships: inn.partnerships.map((p) => [p.runs, p.balls]),
    fallOfWickets: inn.fallOfWickets.map((f) => [f.runs, f.overs, f.wicketType]),
  };
};

const BALLS = {
  dot: { runs: 0 },
  four: { runs: 4 },
  six: { runs: 6 },
  bye2: { runs: 2, isBye: true },
  // Even runs, so the strike stays as it was in both copies.
  legBye2: { runs: 2, isLegBye: true },
  wide: { runs: 0, isWide: true },
  wide2: { runs: 2, isWide: true },
  noBall4: { runs: 4, isNoBall: true },
};

const CASES = [
  ["dot", "bye2"],
  ["dot", "legBye2"],
  ["dot", "wide2"],
  ["dot", "noBall4"],
  ["dot", "four"],
  ["bye2", "dot"],
  ["legBye2", "four"],
  ["wide2", "six"],
  ["noBall4", "bye2"],
  ["four", "wide"],
];

for (const [from, to] of CASES) {
  test(`editing a ${from} into a ${to} leaves the innings as if a ${to} had been scored`, async () => {
    const edited = await newMatch();
    await score(edited._id, BALLS[from]);
    await score(edited._id, { runs: 0 });
    await score(edited._id, { runs: 0 });
    const res = await edit(edited._id, 0, BALLS[to]);
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));

    const scored = await newMatch();
    await score(scored._id, BALLS[to]);
    await score(scored._id, { runs: 0 });
    await score(scored._id, { runs: 0 });

    assert.deepEqual(snapshot(await stored(edited._id)), snapshot(await stored(scored._id)));
  });
}

test("an edit cannot add a wicket or take one away, and leaves the match as it was", async () => {
  const match = await newMatch();
  await score(match._id, { runs: 1 });
  await score(match._id, { isWicket: true, wicketType: "bowled", nextBatsmanId: String(ids.bat3) });
  const before = await stored(match._id);

  const add = await edit(match._id, 0, { runs: 1, isWicket: true, wicketType: "caught" });
  assert.equal(add.statusCode, 409);
  assert.equal(add.body.code, "EDIT_WICKET_USE_UNDO");
  assert.match(add.body.message, /undo/i);

  const remove = await edit(match._id, 1, { runs: 0, isWicket: false, wicketType: "" });
  assert.equal(remove.statusCode, 409);
  assert.equal(remove.body.code, "EDIT_WICKET_USE_UNDO");

  const after = await stored(match._id);
  assert.deepEqual(snapshot(after), snapshot(before));
});

test("changing how a batter was out updates the batter, the fall of wicket and the bowler's wickets", async () => {
  const match = await newMatch();
  await score(match._id, { runs: 0 });
  await score(match._id, {
    isWicket: true, wicketType: "caught", fielderId: String(ids.field1), nextBatsmanId: String(ids.bat3),
  });
  let inn = await stored(match._id);
  assert.equal(entryOf(inn.bowling, ids.bowl1).wickets, 1);

  // The edit screen sends "run out" with a space; it is saved as scoring saves it.
  let res = await edit(match._id, 1, { isWicket: true, wicketType: "run out" });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  inn = await stored(match._id);
  assert.equal(inn.oversHistory[0].balls[1].wicketType, "runOut");
  assert.equal(entryOf(inn.batting, ids.bat1).dismissalType, "runOut");
  assert.equal(entryOf(inn.batting, ids.bat1).isOut, true);
  assert.equal(inn.fallOfWickets[0].wicketType, "runOut");
  assert.equal(entryOf(inn.bowling, ids.bowl1).wickets, 0, "a run-out is not the bowler's wicket");
  assert.equal(inn.wickets, 1);

  res = await edit(match._id, 1, { isWicket: true, wicketType: "bowled" });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  inn = await stored(match._id);
  assert.equal(entryOf(inn.batting, ids.bat1).dismissalType, "bowled");
  assert.equal(inn.fallOfWickets[0].wicketType, "bowled");
  assert.equal(entryOf(inn.bowling, ids.bowl1).wickets, 1);
});

test("the fall of wickets follows an edit to an earlier ball", async () => {
  const edited = await newMatch();
  await score(edited._id, { runs: 0 });
  await score(edited._id, { runs: 0 });
  await score(edited._id, { isWicket: true, wicketType: "bowled", nextBatsmanId: String(ids.bat3) });
  assert.deepEqual((await stored(edited._id)).fallOfWickets.map((f) => [f.runs, f.overs]), [[0, 0.3]]);

  assert.equal((await edit(edited._id, 0, { runs: 4 })).statusCode, 200);
  assert.deepEqual((await stored(edited._id)).fallOfWickets.map((f) => [f.runs, f.overs]), [[4, 0.3]]);

  // A wide is not one of the six, so the wicket now fell on the 2nd ball.
  assert.equal((await edit(edited._id, 1, { runs: 0, isWide: true })).statusCode, 200);

  const scored = await newMatch();
  await score(scored._id, { runs: 4 });
  await score(scored._id, { runs: 0, isWide: true });
  await score(scored._id, { isWicket: true, wicketType: "bowled", nextBatsmanId: String(ids.bat3) });
  assert.deepEqual(snapshot(await stored(edited._id)), snapshot(await stored(scored._id)));
  assert.deepEqual((await stored(edited._id)).fallOfWickets.map((f) => [f.runs, f.overs]), [[5, 0.2]]);
});
