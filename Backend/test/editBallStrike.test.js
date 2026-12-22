import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import Delivery from "../src/models/Delivery.js";
import Partnership from "../src/models/Partnership.js";
import validate from "../src/middleware/validate.js";
import { updateScoreSchema, editBallSchema } from "../src/validators/scoreValidators.js";
import { updateScore, editBall, revertLastBall } from "../src/controllers/scoreController.js";
import { setOpeners } from "../src/controllers/matchController.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// What an edited ball changes on the balls around it (21 Dec 2026):
//
// * a run more or less puts the other batter on strike, so the balls bowled
//   after it belong to the other batter. They used to stay with the first one;
// * a run-out of the non-striker could be edited to "caught", which only the
//   batter on strike can be. The non-striker was then shown as caught;
// * a maiden stayed a maiden with a four in it, and an over edited down to
//   six dots never became one.
//
// As in editBallAccounting.test.js, the yardstick is the same balls scored
// right the first time.

let mongod;
const ids = {};
const NAMES = { bat1: "Adil Raza", bat2: "Babar Aslam", bat3: "Faheem", bowl1: "Khan Adil Raza", bowl2: "Yasir" };

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);
  const [teamA, teamB] = await Team.create([{ name: "Strike A" }, { name: "Strike B" }]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;
  for (const key of Object.keys(NAMES)) ids[key] = (await Player.create({ name: NAMES[key] }))._id;
});

after(async () => {
  await stopTestDb(mongod);
});

const who = (id) => Object.keys(NAMES).find((key) => String(ids[key]) === String(id?._id || id)) || null;

const inningsDoc = (teamId, overrides = {}) => ({
  team: teamId,
  status: "upcoming",
  oversHistory: [],
  batting: [],
  bowling: [],
  partnerships: [],
  fallOfWickets: [],
  ...overrides,
});

const newMatch = () =>
  Match.create({
    title: `edit-strike-${Date.now()}-${Math.random()}`,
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

const stored = async (matchId) => (await Match.findById(matchId).lean()).innings[0];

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

// The scorer's taps. The server decides who is on strike, as in a real match;
// two bowlers take the overs in turn.
const score = async (matchId, body = {}) => {
  const inn = await stored(matchId);
  const last = inn.oversHistory[inn.oversHistory.length - 1];
  const inOver = last && last.balls.filter((b) => !b.isWide && !b.isNoBall).length < 6;
  const overNo = inOver ? last.overNumber : inn.oversHistory.length;
  const res = await call(updateScoreSchema, updateScore, {
    params: { matchId: String(matchId) },
    body: {
      inningsIndex: 0,
      runs: 0,
      batsmanOnStrikeId: String(ids.bat1),
      batsmanNonStrikeId: String(ids.bat2),
      bowlerId: String(overNo % 2 ? ids.bowl2 : ids.bowl1),
      ...body,
    },
  });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
};

const play = async (balls) => {
  const match = await newMatch();
  for (const ball of balls) await score(match._id, ball);
  return match._id;
};

const edit = async (matchId, overIdx, n, body) => {
  const over = (await stored(matchId)).oversHistory[overIdx];
  return call(editBallSchema, editBall, {
    params: { matchId: String(matchId) },
    body: {
      inningsIndex: 0,
      overNumber: over.overNumber,
      ballNumber: over.balls[n].ballNumber,
      runs: 0,
      ...body,
    },
  });
};

const editOk = async (...args) => {
  const res = await edit(...args);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res;
};

const undo = async (matchId) => {
  const res = mockRes();
  await revertLastBall(mockReq({ params: { matchId: String(matchId) }, body: { inningsIndex: 0 } }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
};

// Everything the strike decides, so two innings can be compared field by field.
const snapshot = async (matchId) => {
  const inn = await stored(matchId);
  const deliveries = await Delivery.find({ matchId }).sort({ createdAt: 1, _id: 1 }).lean();
  return {
    score: [inn.runs, inn.wickets, inn.balls],
    crease: { striker: who(inn.onStrikeBatsman), first: who(inn.currentBatsman1), second: who(inn.currentBatsman2) },
    overs: inn.oversHistory.map((o) => ({
      runs: o.runsScored,
      maiden: o.maidenOver,
      summary: o.summary,
      balls: o.balls.map((b) => [who(b.batsmanOnStrike), who(b.batsmanNonStrike), b.batsmanName, b.runs, b.extraRuns, b.isWicket]),
    })),
    // A batter who has not faced a ball may or may not have a row yet.
    batting: Object.fromEntries(inn.batting.filter((b) => b.balls || b.isOut).map((b) => [who(b.player), {
      runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, dotBalls: b.dotBalls, strikeRate: b.strikeRate,
      out: b.isOut, how: b.dismissalType || "",
      shots: b.shots.map((s) => [s.runs, s.over, s.ball]),
    }])),
    bowling: Object.fromEntries(inn.bowling.map((b) => [who(b.player), [b.balls, b.maidens, b.runs, b.wickets]])),
    stands: inn.partnerships.map((p) => [[who(p.batsman1), who(p.batsman2)].sort().join("+"), p.runs, p.balls]),
    fallOfWickets: inn.fallOfWickets.map((f) => [who(f.player), f.runs, f.overs]),
    deliveries: deliveries.map((d) => [who(d.batsmanId), who(d.nonStrikerId), d.batsmanName, d.runsOffBat, d.extras, d.extraType, d.overNumber, d.ballNumber]),
  };
};

const dots = (n) => Array.from({ length: n }, () => ({ runs: 0 }));

// [name, balls, over, ball, the edit]: editing that ball must give the innings
// that scoring it that way gives.
const CASES = [
  ["a dot into a single", dots(4), 0, 0, { runs: 1 }],
  ["the last ball bowled", [{ runs: 2 }, { runs: 0 }], 0, 1, { runs: 1 }],
  ["a single into a two, with runs after it", [{ runs: 1 }, { runs: 4 }, { runs: 1 }, { runs: 2 }, { runs: 6 }], 0, 0, { runs: 2 }],
  ["a dot into a single, over an over's end", [...dots(6), { runs: 1 }, { runs: 4 }, { runs: 0 }], 0, 2, { runs: 1 }],
  ["a single off an over's last ball into a two", [...dots(5), { runs: 1 }, { runs: 4 }, { runs: 0 }], 0, 5, { runs: 2 }],
  ["a dot into one bye", dots(3), 0, 0, { runs: 1, isBye: true }],
  ["a two into one leg-bye", [{ runs: 2 }, { runs: 1 }, { runs: 4 }], 0, 0, { runs: 1, isLegBye: true }],
  // The batters ran one on a wide: the 1 for the wide itself is not run.
  ["a wide into a wide with a run", [{ isWide: true }, { runs: 4 }, { runs: 0 }], 0, 0, { runs: 1, isWide: true }],
  ["a no-ball into a no-ball with a single", [{ isNoBall: true }, { runs: 4 }, { runs: 0 }], 0, 0, { runs: 1, isNoBall: true }],
  // The over has five legal balls after the edit, so the batters did not
  // change ends for the next one.
  ["a dot into a wide, which reopens the over", [...dots(5), { runs: 4 }], 0, 1, { isWide: true }],
  ["a wide into a dot, which completes a maiden", [{ isWide: true }, ...dots(5)], 0, 0, { runs: 0 }],
  ["a run-out's completed runs", [
    { isWicket: true, wicketType: "runOut", dismissedPlayerId: "bat2", nextBatsmanId: "bat3" }, { runs: 4 }, { runs: 1 }, { runs: 2 },
  ], 0, 0, { runs: 1, isWicket: true, wicketType: "runOut" }],
  ["a run-out's runs when the batters had crossed", [
    { isWicket: true, wicketType: "runOut", dismissedPlayerId: "bat1", nextBatsmanId: "bat3", didCross: true }, { runs: 4 }, { runs: 1 },
  ], 0, 0, { runs: 1, isWicket: true, wicketType: "runOut" }],
];

const withIds = (ball) => ({
  ...ball,
  ...(ball.dismissedPlayerId ? { dismissedPlayerId: String(ids[ball.dismissedPlayerId]) } : {}),
  ...(ball.nextBatsmanId ? { nextBatsmanId: String(ids[ball.nextBatsmanId]) } : {}),
});

for (const [name, balls, overIdx, n, change] of CASES) {
  test(`editing ${name}: the strike and the later balls are as if it was scored that way`, async () => {
    const edited = await play(balls.map(withIds));
    await editOk(edited, overIdx, n, change);

    const at = overIdx * 6 + n;
    const scored = await play(balls.map((b, i) => withIds(i === at
      ? { ...change, dismissedPlayerId: b.dismissedPlayerId, nextBatsmanId: b.nextBatsmanId, didCross: b.didCross }
      : b)));

    assert.deepEqual(await snapshot(edited), await snapshot(scored));
  });
}

test("editing a ball back gives the innings it started from", async () => {
  const matchId = await play([{ runs: 0 }, { runs: 4 }, { runs: 1 }, { runs: 6 }, { runs: 0 }]);
  const start = await snapshot(matchId);
  await editOk(matchId, 0, 0, { runs: 1 });
  assert.notDeepEqual(await snapshot(matchId), start);
  await editOk(matchId, 0, 0, { runs: 0 });
  assert.deepEqual(await snapshot(matchId), start);
});

test("the next ball after an edit goes to the batter now on strike", async () => {
  const matchId = await play(dots(2));
  const res = await editOk(matchId, 0, 1, { runs: 1 });
  assert.equal(res.body.strikeChanged, true);
  assert.match(res.body.message, /strike/i);
  await score(matchId, { runs: 4 });
  const inn = await stored(matchId);
  assert.equal(who(inn.oversHistory[0].balls[2].batsmanOnStrike), "bat2");
  assert.equal(inn.batting.find((b) => who(b.player) === "bat2").runs, 4);
});

test("an edit that keeps the runs odd or even leaves the strike alone", async () => {
  const matchId = await play([{ runs: 0 }, { runs: 1 }, { runs: 0 }]);
  const before = await snapshot(matchId);
  const res = await editOk(matchId, 0, 0, { runs: 4 });
  assert.equal(res.body.strikeChanged, false);
  const now = await snapshot(matchId);
  assert.deepEqual(now.crease, before.crease);
  assert.deepEqual(now.overs[0].balls.map((b) => b[0]), before.overs[0].balls.map((b) => b[0]));
});

// Who was out never changes in an edit (Abid, 17 Dec 2026). From the next
// wicket on, the innings stays as the scorer recorded it.
test("the balls move up to the next wicket, and who was out does not change", async () => {
  const matchId = await play([
    { runs: 0 }, { runs: 4 },
    withIds({ isWicket: true, wicketType: "bowled", nextBatsmanId: "bat3" }),
    { runs: 2 },
  ]);
  await editOk(matchId, 0, 0, { runs: 1 });
  const now = await snapshot(matchId);
  assert.deepEqual(now.overs[0].balls.map((b) => b[0]), ["bat1", "bat2", "bat1", "bat3"]);
  assert.deepEqual(now.fallOfWickets, [["bat1", 5, 0.3]]);
  assert.equal(now.batting.bat1.out, true);
  assert.deepEqual([now.batting.bat1.runs, now.batting.bat1.balls], [1, 2]);
  assert.deepEqual([now.batting.bat2.runs, now.batting.bat2.balls, now.batting.bat2.out], [4, 1, false]);
  assert.equal(now.crease.striker, "bat3");
});

test("batters the scorer set by hand after the ball stay as they were set", async () => {
  const matchId = await play([{ runs: 0 }]);
  const res = mockRes();
  await setOpeners(mockReq({
    params: { matchId: String(matchId) },
    body: { inningsIndex: 0, batsman1Id: String(ids.bat2), batsman2Id: String(ids.bat1) },
  }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  await score(matchId, { runs: 4 });

  // The scorer missed the single, put bat2 on strike, and fixes the ball now.
  const edited = await editOk(matchId, 0, 0, { runs: 1 });
  assert.equal(edited.body.strikeChanged, false);
  const now = await snapshot(matchId);
  assert.deepEqual(now.overs[0].balls.map((b) => b[0]), ["bat1", "bat2"]);
  assert.equal(now.crease.striker, "bat2");
});

test("a moved ball's text names the batter who faced it", async () => {
  const matchId = await play([{ runs: 0 }, { runs: 4 }]);
  const text = (await stored(matchId)).oversHistory[0].balls[1].commentary;
  assert.match(text, /^Khan Adil Raza to Adil Raza,/);
  await editOk(matchId, 0, 0, { runs: 1 });
  const ball = (await stored(matchId)).oversHistory[0].balls[1];
  assert.equal(ball.batsmanName, "Babar Aslam");
  // The bowler's name holds the batter's, and stays.
  assert.equal(ball.commentary, text.replace(/(?<!Khan )Adil Raza/g, "Babar Aslam"));
  assert.match(ball.commentary, /^Khan Adil Raza to Babar Aslam,/);
});

// ─── Who was out ─────────────────────────────────────────────────────────

test("a run-out of the non-striker cannot become a way out only the striker has", async () => {
  const matchId = await play([
    { runs: 0 }, withIds({ isWicket: true, wicketType: "runOut", dismissedPlayerId: "bat2", nextBatsmanId: "bat3" }), { runs: 1 },
  ]);
  const before = await snapshot(matchId);
  for (const wicketType of ["caught", "bowled", "lbw", "stumped", "hitWicket", "hit wicket"]) {
    const res = await edit(matchId, 0, 1, { isWicket: true, wicketType });
    assert.equal(res.statusCode, 409, wicketType);
    assert.equal(res.body.code, "EDIT_WICKET_USE_UNDO");
    assert.match(res.body.message, /non-striker.*undo/is);
  }
  assert.deepEqual(await snapshot(matchId), before);

  // Its runs can still be fixed, and the striker's own run-out can still
  // become caught.
  await editOk(matchId, 0, 1, { runs: 2, isWicket: true, wicketType: "run out" });
  const strikerOut = await play([withIds({ isWicket: true, wicketType: "runOut", dismissedPlayerId: "bat1", nextBatsmanId: "bat3" })]);
  await editOk(strikerOut, 0, 0, { isWicket: true, wicketType: "caught" });
  assert.equal((await snapshot(strikerOut)).batting.bat1.how, "caught");
});

// ─── Maidens ─────────────────────────────────────────────────────────────

test("a maiden is counted again when one of its balls is edited", async () => {
  const matchId = await play([...dots(6), { runs: 0 }]);
  const maidens = async () => {
    const inn = await stored(matchId);
    return [inn.oversHistory[0].maidenOver, inn.bowling.find((b) => who(b.player) === "bowl1").maidens, inn.oversHistory[0].summary];
  };
  assert.deepEqual(await maidens(), [true, 1, "Maiden over! (0 0 0 0 0 0)"]);
  await editOk(matchId, 0, 2, { runs: 4 });
  assert.deepEqual(await maidens(), [false, 0, "4 runs (0 0 4 0 0 0)"]);
  await editOk(matchId, 0, 2, { runs: 2 });
  assert.deepEqual(await maidens(), [false, 0, "2 runs (0 0 2 0 0 0)"]);
  await editOk(matchId, 0, 2, { runs: 0 });
  assert.deepEqual(await maidens(), [true, 1, "Maiden over! (0 0 0 0 0 0)"]);
  // An edit of the text alone keeps the over's line, which may be an AI one.
  await Match.updateOne({ _id: matchId }, { $set: { "innings.0.oversHistory.0.summary": "A tight over." } });
  await editOk(matchId, 0, 2, { runs: 0, commentary: "Beaten outside off." });
  assert.deepEqual(await maidens(), [true, 1, "A tight over."]);
  // Byes are not the bowler's, so the over is still a maiden.
  await editOk(matchId, 0, 2, { runs: 2, isBye: true });
  assert.deepEqual((await maidens()).slice(0, 2), [true, 1]);
});

test("a maiden stays marked after the next ball, and Undo takes it back", async () => {
  const matchId = await play([...dots(6), { runs: 0 }]);
  let inn = await stored(matchId);
  assert.equal(inn.oversHistory[0].maidenOver, true);
  await undo(matchId);
  await undo(matchId);
  inn = await stored(matchId);
  assert.equal(inn.oversHistory[0].maidenOver, false);
  assert.equal(inn.bowling.find((b) => who(b.player) === "bowl1").maidens, 0);
  await score(matchId, { runs: 0 });
  assert.equal((await stored(matchId)).bowling.find((b) => who(b.player) === "bowl1").maidens, 1);
});

// ─── Around the edit ─────────────────────────────────────────────────────

test("an edit and a ball for the same match at once: one of them is told to try again", async () => {
  const matchId = await play(dots(2));
  const { overNumber, balls } = (await stored(matchId)).oversHistory[0];
  const editRes = mockRes();
  const scoreRes = mockRes();
  await Promise.all([
    editBall(mockReq({ params: { matchId: String(matchId) }, body: { inningsIndex: 0, overNumber, ballNumber: balls[0].ballNumber, runs: 1 } }), editRes),
    updateScore(mockReq({ params: { matchId: String(matchId) }, body: { inningsIndex: 0, runs: 4, bowlerId: String(ids.bowl1) } }), scoreRes),
  ]);
  assert.deepEqual([editRes.statusCode, scoreRes.statusCode], [200, 409]);
  assert.equal(scoreRes.body.code, "SCORING_IN_PROGRESS");
  await score(matchId, { runs: 4 });
});

test("scoring, a wicket and Undo write no separate partnership records", async () => {
  const matchId = await play([
    { runs: 1 }, { runs: 4 }, withIds({ isWicket: true, wicketType: "bowled", nextBatsmanId: "bat3" }), { runs: 2 },
  ]);
  await undo(matchId);
  assert.equal(await Partnership.countDocuments({ matchId }), 0);
  assert.deepEqual((await snapshot(matchId)).stands, [["bat1+bat2", 5, 3]]);
});
