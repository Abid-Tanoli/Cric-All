import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import validate from "../src/middleware/validate.js";
import { updateScoreSchema, editBallSchema, endInningsSchema } from "../src/validators/scoreValidators.js";
import { updateScore, editBall, revertLastBall } from "../src/controllers/scoreController.js";
import { endInnings, reduceOvers } from "../src/controllers/inningsController.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// What an edited ball does to the result (21 Dec 2026):
//
// * an edit that took a chase to its target left the match live, with no
//   winner;
// * the winning ball could be edited to a dot, and the match stayed won.
//
// An edit now ends the innings or the match as scoring the ball would have, and
// is refused when it would change the result of a match that is over (Abid,
// 21 Dec 2026): Undo opens the match again first. The yardstick is the same
// balls scored right the first time.

let mongod;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);
  const [teamA, teamB] = await Team.create([{ name: "Lions" }, { name: "Tigers" }]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;
  for (const key of ["bat1", "bat2", "bowl1", "bowl2"]) ids[key] = (await Player.create({ name: `Result ${key}` }))._id;
});

after(async () => {
  await stopTestDb(mongod);
});

const crease = () => ({
  status: "live",
  currentBatsman1: ids.bat1,
  currentBatsman2: ids.bat2,
  onStrikeBatsman: ids.bat1,
  currentBowler: ids.bowl1,
});

/** A two-over match. With `first`, that innings is over and the chase is on. */
const newMatch = ({ first, ...rest } = {}) =>
  Match.create({
    title: `edit-result-${Date.now()}-${Math.random()}`,
    matchType: "Custom",
    teams: [ids.teamA, ids.teamB],
    totalOvers: 2,
    status: "live",
    currentInnings: first === undefined ? 0 : 1,
    innings: first === undefined
      ? [{ team: ids.teamA, ...crease() }, { team: ids.teamB, status: "upcoming" }]
      : [
        { team: ids.teamA, status: "completed", runs: first, balls: 12, overs: 2, target: first + 1 },
        { team: ids.teamB, target: first + 1, ...crease() },
      ],
    ...rest,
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

const score = async (matchId, inningsIndex, balls) => {
  for (const ball of balls) {
    const inn = (await read(matchId)).innings[inningsIndex];
    const last = inn.oversHistory[inn.oversHistory.length - 1];
    const inOver = last && last.balls.filter((b) => !b.isWide && !b.isNoBall).length < 6;
    const overNo = inOver ? last.overNumber : inn.oversHistory.length;
    const res = await call(updateScoreSchema, updateScore, {
      params: { matchId: String(matchId) },
      body: {
        inningsIndex,
        runs: 0,
        batsmanOnStrikeId: String(ids.bat1),
        batsmanNonStrikeId: String(ids.bat2),
        bowlerId: String(overNo % 2 ? ids.bowl2 : ids.bowl1),
        ...ball,
      },
    });
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  }
};

const edit = async (matchId, inningsIndex, overIdx, n, body) => {
  const over = (await read(matchId)).innings[inningsIndex].oversHistory[overIdx];
  return call(editBallSchema, editBall, {
    params: { matchId: String(matchId) },
    body: { inningsIndex, overNumber: over.overNumber, ballNumber: over.balls[n].ballNumber, runs: 0, ...body },
  });
};

const undo = async (matchId, inningsIndex) => {
  const res = mockRes();
  await revertLastBall(mockReq({ params: { matchId: String(matchId) }, body: { inningsIndex } }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
};

const end = async (matchId, inningsIndex) => {
  const res = await call(endInningsSchema, endInnings, { params: { matchId: String(matchId) }, body: { inningsIndex } });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
};

const outcome = (match) => ({
  status: match.status,
  currentInnings: match.currentInnings,
  winner: String(match.result?.winner || ""),
  margin: match.result?.margin || "",
  description: match.result?.description || "",
  resultType: match.result?.resultType || "",
  innings: match.innings.map((i) => ({
    status: i.status, runs: i.runs, balls: i.balls, target: i.target || 0, requiredRunRate: Number(i.requiredRunRate || 0),
  })),
});

const dot = { runs: 0 };
const runs = (n) => ({ runs: n });
const wide = { runs: 0, isWide: true };
const dots = (n) => Array.from({ length: n }, () => dot);

/** Plays a chase of `first + 1`, edits one ball, and plays it right for the yardstick. */
async function editChase({ first, balls, at, to }) {
  const edited = await newMatch({ first });
  await score(edited._id, 1, balls);
  const res = await edit(edited._id, 1, Math.floor(at / 6), at % 6, to);
  const right = await newMatch({ first });
  await score(right._id, 1, balls.map((b, i) => (i === at ? to : b)));
  return { res, matchId: edited._id, got: outcome(await read(edited._id)), want: outcome(await read(right._id)) };
}

const refuses = async (matchId, res) => {
  assert.equal(res.statusCode, 409, JSON.stringify(res.body?.message));
  assert.equal(res.body.code, "EDIT_RESULT_USE_UNDO");
  assert.match(res.body.message, /undo/i);
};

// ── An edit that finishes the innings ────────────────────────────────────

test("an edit that reaches the target ends the match, as scoring it would have", async () => {
  const { res, got, want } = await editChase({ first: 10, balls: [runs(4), runs(4), dot], at: 2, to: runs(4) });
  assert.equal(res.statusCode, 200);
  assert.equal(want.status, "completed");
  assert.equal(want.winner, String(ids.teamB));
  assert.deepEqual(got, want);
  assert.equal(res.body.inningsEnded, true);
  assert.match(res.body.message, /Tigers won by 10 wickets/);
  assert.ok(res.body.postMatch, "rankings, career figures and the points table are rebuilt");
});

test("so does an edit of an earlier ball", async () => {
  const edited = await newMatch({ first: 10 });
  await score(edited._id, 1, [dot, runs(4), runs(4), dot]);
  const res = await edit(edited._id, 1, 0, 0, runs(6));
  assert.equal(res.statusCode, 200);
  const match = await read(edited._id);
  assert.equal(match.status, "completed");
  assert.equal(match.innings[1].status, "completed");
  assert.equal(String(match.result.winner), String(ids.teamB));
  assert.equal(match.result.description, "Tigers won by 10 wickets (8 balls remaining)");
});

test("an edit short of the target leaves the chase on, with the right required rate", async () => {
  const { res, got, want } = await editChase({ first: 10, balls: [runs(4), dot, dot], at: 1, to: runs(4) });
  assert.equal(want.status, "live");
  assert.equal(want.innings[1].requiredRunRate, 2);
  assert.deepEqual(got, want);
  assert.equal(res.body.inningsEnded, false);
});

test("an edit that makes the last ball of the chase a legal one ends the match", async () => {
  const { got, want } = await editChase({ first: 10, balls: [...dots(11), wide], at: 11, to: dot });
  assert.equal(want.status, "completed");
  assert.equal(want.winner, String(ids.teamA));
  assert.deepEqual(got, want);
});

test("the same in the first innings brings the innings break and the target", async () => {
  const balls = [runs(4), ...dots(10), wide];
  const edited = await newMatch();
  await score(edited._id, 0, balls);
  const res = await edit(edited._id, 0, 1, 5, dot);
  const right = await newMatch();
  await score(right._id, 0, [...balls.slice(0, 11), dot]);
  const want = outcome(await read(right._id));
  assert.equal(want.status, "innings_break");
  assert.equal(want.innings[1].target, 5);
  assert.deepEqual(outcome(await read(edited._id)), want);
  assert.equal(res.body.inningsEnded, true);
  assert.equal(res.body.postMatch, null);
});

test("an abandoned match stays abandoned", async () => {
  const match = await newMatch({ first: 10 });
  await score(match._id, 1, [runs(4), runs(4), dot]);
  await Match.updateOne({ _id: match._id }, { $set: { status: "abandoned" } });
  const res = await edit(match._id, 1, 0, 2, runs(4));
  assert.equal(res.statusCode, 200);
  assert.equal((await read(match._id)).status, "abandoned");
});

// ── An edit of a match that is over ──────────────────────────────────────

test("the winning ball cannot be edited away; undo and score it again", async () => {
  const match = await newMatch({ first: 10 });
  await score(match._id, 1, [runs(4), runs(4), runs(4)]);
  const was = await read(match._id);
  assert.equal(was.status, "completed");
  await refuses(match._id, await edit(match._id, 1, 0, 2, dot));
  assert.deepEqual(await read(match._id), was, "a refused edit changes nothing");

  await undo(match._id, 1);
  await score(match._id, 1, [dot]);
  const now = await read(match._id);
  assert.equal(now.status, "live");
  assert.equal(now.innings[1].runs, 8);
});

test("nor can an earlier ball the win needed", async () => {
  const match = await newMatch({ first: 10 });
  await score(match._id, 1, [runs(4), runs(4), runs(4)]);
  await refuses(match._id, await edit(match._id, 1, 0, 0, dot));
  // As the message says: the last ball off, the edit, the last ball again.
  await undo(match._id, 1);
  assert.equal((await edit(match._id, 1, 0, 0, dot)).statusCode, 200);
  await score(match._id, 1, [runs(4)]);
  const now = await read(match._id);
  assert.equal(now.status, "live");
  assert.equal(now.innings[1].runs, 8);
});

test("a won chase takes an edit that leaves it won", async () => {
  const { res, got, want } = await editChase({ first: 10, balls: [runs(4), runs(4), runs(4)], at: 2, to: runs(6) });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(got, want);
});

test("a chase that fell short: the margin follows the edit, the winner cannot change", async () => {
  const lost = { first: 10, balls: [runs(4), ...dots(11)], at: 5 };
  const closer = await editChase({ ...lost, to: runs(4) });
  assert.equal(closer.res.statusCode, 200);
  assert.equal(closer.want.description, "Lions won by 2 runs");
  assert.deepEqual(closer.got, closer.want);

  for (const [start, to] of [[[runs(4), runs(4), ...dots(10)], runs(6)], [[runs(4), runs(4), ...dots(10)], runs(2)]]) {
    const match = await newMatch({ first: 10 });
    await score(match._id, 1, start);
    await refuses(match._id, await edit(match._id, 1, 1, 0, to));
    assert.equal((await read(match._id)).result.description, "Lions won by 2 runs");
  }
});

test("an edit cannot leave a finished innings a ball short or a ball long", async () => {
  const match = await newMatch({ first: 10 });
  await score(match._id, 1, [wide, ...dots(12)]);
  assert.equal((await read(match._id)).status, "completed");
  await refuses(match._id, await edit(match._id, 1, 1, 0, wide));
  await refuses(match._id, await edit(match._id, 1, 0, 0, dot));
});

test("a tie stays a tie: only an edit that keeps the runs level is taken", async () => {
  const match = await newMatch({ first: 5 });
  await score(match._id, 1, [runs(4), runs(1), ...dots(10)]);
  await end(match._id, 1);
  assert.equal((await read(match._id)).status, "pending_tie_resolution");
  await refuses(match._id, await edit(match._id, 1, 0, 1, runs(2)));
  assert.equal((await edit(match._id, 1, 0, 1, { runs: 1, isLegBye: true })).statusCode, 200);
  const now = await read(match._id);
  assert.equal(now.status, "pending_tie_resolution");
  assert.equal(now.result.resultType, "tie");
});

test("a finished match still takes a new commentary line", async () => {
  const match = await newMatch({ first: 10 });
  await score(match._id, 1, [runs(4), runs(4), runs(4)]);
  const was = outcome(await read(match._id));
  const res = await edit(match._id, 1, 0, 2, { runs: 4, commentary: "Over the bowler's head." });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(outcome(await read(match._id)), was);
});

test("an innings the scorer ended early: the result follows the edit in the same way", async () => {
  const match = await newMatch({ first: 8 });
  await score(match._id, 1, [runs(4), dot]);
  await end(match._id, 1);
  assert.equal((await read(match._id)).result.description, "Lions won by 4 runs");
  assert.equal((await edit(match._id, 1, 0, 1, runs(2))).statusCode, 200);
  assert.equal((await read(match._id)).result.description, "Lions won by 2 runs");
  await refuses(match._id, await edit(match._id, 1, 0, 1, runs(6)));
});

test("a result a person wrote is left as it is", async () => {
  const match = await newMatch({ first: 10 });
  await score(match._id, 1, [runs(4), ...dots(11)]);
  const byHand = { "result.margin": "by forfeit", "result.description": "Lions won by forfeit" };
  await Match.updateOne({ _id: match._id }, { $set: byHand });
  assert.equal((await edit(match._id, 1, 0, 1, runs(1))).statusCode, 200);
  assert.equal((await read(match._id)).result.description, "Lions won by forfeit");
});

// ── The first innings, edited once the chase is on ───────────────────────

const chaseAfter = async (firstBalls, chaseBalls) => {
  const match = await newMatch();
  await score(match._id, 0, firstBalls);
  await Match.updateOne({ _id: match._id }, {
    $set: { status: "live", ...Object.fromEntries(Object.entries(crease()).map(([k, v]) => [`innings.1.${k}`, v])) },
  });
  await score(match._id, 1, chaseBalls);
  return match._id;
};

test("the target follows an edit of the first innings", async () => {
  const matchId = await chaseAfter([runs(4), runs(4), ...dots(10)], [runs(4), dot]);
  assert.equal((await edit(matchId, 0, 0, 0, runs(6))).statusCode, 200);
  let match = await read(matchId);
  assert.equal(match.innings[1].target, 11);
  assert.equal(Number(match.innings[1].requiredRunRate), 4.2);
  assert.equal(match.status, "live");

  // Now it goes down to 4, which the chase already has.
  assert.equal((await edit(matchId, 0, 0, 0, dot)).statusCode, 200);
  assert.equal((await edit(matchId, 0, 0, 1, runs(3))).statusCode, 200);
  match = await read(matchId);
  assert.equal(match.innings[1].target, 4);
  assert.equal(match.status, "completed");
  assert.equal(match.result.description, "Tigers won by 10 wickets (10 balls remaining)");
});

test("a target revised for a shorter match is not worked out again", async () => {
  const matchId = await chaseAfter([runs(4), runs(4), ...dots(10)], [dot]);
  await Match.updateOne({ _id: matchId }, { $set: { "innings.1.target": 5 } });
  assert.equal((await edit(matchId, 0, 0, 0, runs(6))).statusCode, 200);
  assert.equal((await read(matchId)).innings[1].target, 5);
});

// ── A match cut short ────────────────────────────────────────────────────

test("a match cut short is won by its revised target, scored or edited", async () => {
  const shortened = async (balls) => {
    const match = await newMatch({ first: 20, totalOvers: 4 });
    const res = mockRes();
    await reduceOvers(mockReq({ params: { matchId: String(match._id) }, body: { newTotalOvers: 2 } }), res);
    assert.equal(res.statusCode, 200);
    assert.equal((await read(match._id)).innings[1].target, 11);
    await score(match._id, 1, balls);
    return match._id;
  };
  const won = "Tigers won by 10 wickets (9 balls remaining)";
  const scored = await read(await shortened([runs(4), runs(4), runs(4)]));
  assert.equal(scored.result.description, won);
  assert.equal(String(scored.result.winner), String(ids.teamB));

  const editedId = await shortened([runs(4), runs(4), dot]);
  await edit(editedId, 1, 0, 2, runs(4));
  assert.deepEqual(outcome(await read(editedId)), outcome(scored));

  assert.equal((await read(await shortened([runs(4), ...dots(11)]))).result.description, "Lions won by 6 runs");
  assert.equal((await read(await shortened([runs(4), runs(6), ...dots(10)]))).result.resultType, "tie");
});

// ── Super over ───────────────────────────────────────────────────────────

/** Level after two overs each; the Lions need 4 in the super over. */
const superOver = async () => {
  const match = await newMatch({ first: 5 });
  await score(match._id, 1, [runs(4), runs(1), ...dots(10)]);
  await Match.updateOne({ _id: match._id }, {
    $set: { status: "live", currentInnings: 3, totalOvers: 1, "result.resultType": "super_over" },
    $push: { innings: { $each: [
      { team: ids.teamB, status: "completed", runs: 3, balls: 6, overs: 1 },
      { team: ids.teamA, target: 4, ...crease() },
    ] }, superOvers: { superOverNumber: 1, battingFirst: ids.teamB, battingSecond: ids.teamA } },
  });
  return match;
};

test("undoing the ball that ended a super over keeps it a super over", async () => {
  const match = await superOver();
  await score(match._id, 3, [runs(4)]);
  await end(match._id, 3);
  await undo(match._id, 3);
  let now = await read(match._id);
  assert.equal(now.status, "live");
  assert.equal(now.result.resultType, "super_over");
  assert.equal(now.superOvers[0].result?.winner, undefined);

  await score(match._id, 3, [dot, runs(6)]);
  await end(match._id, 3);
  now = await read(match._id);
  assert.equal(now.status, "completed");
  assert.equal(String(now.result.winner), String(ids.teamA));
  assert.equal(String(now.superOvers[0].result.winner), String(ids.teamA));
});

test("a super over that decided the match cannot be edited to another score", async () => {
  const match = await superOver();
  await score(match._id, 3, [runs(4)]);
  await end(match._id, 3);
  const was = await read(match._id);
  assert.equal(was.status, "completed");
  assert.match(was.result.description, /Lions won the Super Over/);
  await refuses(match._id, await edit(match._id, 3, 0, 0, dot));
  await refuses(match._id, await edit(match._id, 1, 0, 0, runs(6)));
  assert.deepEqual(await read(match._id), was);
});
