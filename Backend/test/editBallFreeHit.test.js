import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import validate from "../src/middleware/validate.js";
import { updateScoreSchema, editBallSchema } from "../src/validators/scoreValidators.js";
import { updateScore, editBall, revertLastBall } from "../src/controllers/scoreController.js";
import { getMatchAnalytics, getMatchBoundaries } from "../src/controllers/analyticsController.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// Two things an edited ball left behind (21 Dec 2026):
//
// * a ball edited into a no-ball gave no free hit, and a no-ball edited into a
//   legal ball kept giving one, so the next ball's wicket was counted or
//   cancelled the wrong way;
// * the Analytics tab's fours and sixes never followed an edit.
//
// The yardstick is the same balls scored right the first time.

let mongod;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);
  const [teamA, teamB] = await Team.create([{ name: "Hawks" }, { name: "Eagles" }]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;
  for (const key of ["bat1", "bat2", "bowl1", "bowl2"]) ids[key] = (await Player.create({ name: `Free hit ${key}` }))._id;
});

after(async () => {
  await stopTestDb(mongod);
});

/** A two-over match in its first innings. */
const newMatch = () =>
  Match.create({
    title: `edit-free-hit-${Date.now()}-${Math.random()}`,
    matchType: "Custom",
    teams: [ids.teamA, ids.teamB],
    totalOvers: 2,
    status: "live",
    currentInnings: 0,
    innings: [
      {
        team: ids.teamA,
        status: "live",
        currentBatsman1: ids.bat1,
        currentBatsman2: ids.bat2,
        onStrikeBatsman: ids.bat1,
        currentBowler: ids.bowl1,
      },
      { team: ids.teamB, status: "upcoming" },
    ],
  });

const read = (matchId) => Match.findById(matchId).lean();

function call(schema, handler, fields) {
  const req = mockReq(fields);
  const res = mockRes();
  let passed = false;
  validate(schema)(req, res, () => {
    passed = true;
  });
  assert.ok(passed, `validator rejected the request: ${JSON.stringify(res.body)}`);
  return handler(req, res).then(() => res);
}

/** Scores balls with whoever is on strike now. */
const score = async (matchId, balls) => {
  for (const ball of balls) {
    const inn = (await read(matchId)).innings[0];
    const last = inn.oversHistory[inn.oversHistory.length - 1];
    const inOver = last && last.balls.filter((b) => !b.isWide && !b.isNoBall).length < 6;
    const overNo = inOver ? last.overNumber : inn.oversHistory.length;
    const striker = String(inn.onStrikeBatsman || ids.bat1);
    const res = await call(updateScoreSchema, updateScore, {
      params: { matchId: String(matchId) },
      body: {
        inningsIndex: 0,
        runs: 0,
        batsmanOnStrikeId: striker,
        batsmanNonStrikeId: String(striker === String(ids.bat1) ? ids.bat2 : ids.bat1),
        bowlerId: String(overNo % 2 ? ids.bowl2 : ids.bowl1),
        ...ball,
      },
    });
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  }
};

/** Edits ball `n` (0-based, as stored) of over `overIdx`. */
const edit = async (matchId, overIdx, n, body) => {
  const over = (await read(matchId)).innings[0].oversHistory[overIdx];
  return call(editBallSchema, editBall, {
    params: { matchId: String(matchId) },
    body: { inningsIndex: 0, overNumber: over.overNumber, ballNumber: over.balls[n].ballNumber, runs: 0, ...body },
  });
};

const edited = async (...args) => {
  const res = await edit(...args);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
};

const balls = async (matchId) => (await read(matchId)).innings[0].oversHistory.flatMap((o) => o.balls);
const freeHitNext = async (matchId) => (await balls(matchId)).map((b) => !!b.freeHitNext);

const dot = { runs: 0 };
const runs = (n) => ({ runs: n });
const noBall = { runs: 0, isNoBall: true };
const wide = { runs: 0, isWide: true };
const bowled = { isWicket: true, wicketType: "bowled" };
const runOut = { isWicket: true, wicketType: "runOut" };
const dots = (n) => Array.from({ length: n }, () => dot);

// ── Free hit ─────────────────────────────────────────────────────────────

test("the last ball edited into a no-ball makes the next ball a free hit", async () => {
  const scored = await newMatch();
  await score(scored._id, [...dots(5), noBall, bowled]);

  const match = await newMatch();
  await score(match._id, dots(6));
  await edited(match._id, 0, 5, noBall);
  assert.deepEqual(await freeHitNext(match._id), [false, false, false, false, false, true]);
  await score(match._id, [bowled]);

  const [now, yardstick] = [await read(match._id), await read(scored._id)];
  assert.equal(now.innings[0].wickets, 0, "bowled on a free hit is not out");
  assert.equal(now.innings[0].wickets, yardstick.innings[0].wickets);
  assert.deepEqual(await freeHitNext(match._id), await freeHitNext(scored._id));
});

test("a no-ball edited into a legal ball takes the free hit away", async () => {
  const match = await newMatch();
  await score(match._id, [dot, noBall]);
  await edited(match._id, 0, 1, dot);
  assert.deepEqual(await freeHitNext(match._id), [false, false]);
  await score(match._id, [bowled]);
  assert.equal((await read(match._id)).innings[0].wickets, 1, "an ordinary ball, so bowled is out");
});

test("the free hit marks of the balls after an edited one follow it", async () => {
  const match = await newMatch();
  await score(match._id, [noBall, wide, runs(1), dot]);
  assert.deepEqual(await freeHitNext(match._id), [true, true, false, false]);
  await edited(match._id, 0, 0, dot);
  assert.deepEqual(await freeHitNext(match._id), [false, false, false, false], "the wide no longer carries a free hit");
  await edited(match._id, 0, 0, noBall);
  assert.deepEqual(await freeHitNext(match._id), [true, true, false, false]);
});

test("a later ball's wicket that a free hit would not allow is left to Undo", async () => {
  const match = await newMatch();
  await score(match._id, [dot, bowled]);
  const res = await edit(match._id, 0, 0, noBall);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.code, "EDIT_WICKET_USE_UNDO");
  assert.match(res.body.message, /free hit/i);
  const now = await read(match._id);
  assert.equal(now.innings[0].wickets, 1);
  assert.equal(now.innings[0].extras.noBalls, 0, "nothing was saved");

  const runOutMatch = await newMatch();
  await score(runOutMatch._id, [dot, runOut]);
  await edited(runOutMatch._id, 0, 0, noBall);
  assert.equal((await read(runOutMatch._id)).innings[0].wickets, 1, "a run-out stands on a free hit");
});

test("a wicket ball cannot become a no-ball or a wide its wicket could not happen on", async () => {
  const match = await newMatch();
  await score(match._id, [dot, bowled]);
  for (const extra of [{ isNoBall: true }, { isWide: true }]) {
    const res = await edit(match._id, 0, 1, { ...bowled, ...extra });
    assert.equal(res.statusCode, 409, JSON.stringify(res.body));
    assert.equal(res.body.code, "EDIT_WICKET_USE_UNDO");
  }
  await edited(match._id, 0, 1, { ...runOut, isNoBall: true });
  const now = await read(match._id);
  assert.equal(now.innings[0].wickets, 1);
  assert.equal((await balls(match._id))[1].freeHitNext, true);
});

test("Undo after an edited no-ball puts back the free hit the ball before it gave", async () => {
  const match = await newMatch();
  await score(match._id, [dot, dot]);
  await edited(match._id, 0, 0, noBall);
  const res = mockRes();
  await revertLastBall(mockReq({ params: { matchId: String(match._id) }, body: { inningsIndex: 0 } }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  await score(match._id, [bowled]);
  assert.equal((await read(match._id)).innings[0].wickets, 0, "the ball after the no-ball is still a free hit");
});

// ── Analytics: fours and sixes ───────────────────────────────────────────

const analytics = async (matchId) => {
  const res = mockRes();
  await getMatchAnalytics(mockReq({ params: { id: String(matchId) } }), res);
  const body = res.body.toObject ? res.body.toObject() : res.body;
  return { fours: body.totalFoursInning1, sixes: body.totalSixesInning1, runs: body.boundaryRunsInning1 };
};

const boundaries = async (matchId) => {
  const res = mockRes();
  await getMatchBoundaries(mockReq({ params: { id: String(matchId) } }), res);
  const { fours, sixes, boundaryRuns: runs } = res.body.inning1;
  return { fours, sixes, runs };
};

test("the Analytics tab's fours and sixes follow an edit", async () => {
  const match = await newMatch();
  await score(match._id, [runs(4), runs(6), dot]);
  assert.deepEqual(await analytics(match._id), { fours: 1, sixes: 1, runs: 10 });

  await edited(match._id, 0, 0, runs(1));
  await edited(match._id, 0, 2, runs(6));
  const expected = { fours: 0, sixes: 2, runs: 12 };
  assert.deepEqual(await analytics(match._id), expected);
  assert.deepEqual(await boundaries(match._id), expected);
});

test("they count what the scorecard counts, a four off a no-ball too", async () => {
  const match = await newMatch();
  await score(match._id, [{ ...noBall, runs: 4 }, runs(6)]);
  const card = (await read(match._id)).innings[0].batting;
  const fours = card.reduce((sum, row) => sum + (row.fours || 0), 0);
  assert.equal(fours, 1, "the scorecard gives the batter the four");
  assert.deepEqual(await analytics(match._id), { fours: 1, sixes: 1, runs: 10 });
});
