import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Team from "../src/models/Team.js";
import Player from "../src/models/Player.js";
import Match from "../src/models/Match.js";
import { updateScore, revertLastBall } from "../src/controllers/scoreController.js";
import { __setAiCommentaryEnabledForTests } from "../src/services/aiCommentary.js";

// QA, 8 Dec 2026: with innings 1 still live (11 legal balls of a 2-over
// match), the server accepted balls for innings 2 and then closed the match
// with a result. A ball may only go into an innings once every earlier innings
// is finished, and never into an innings after a later one has begun.

let mongod;
let seq = 0;
const ids = {};

before(async () => {
  mongod = await startTestDb();
  __setAiCommentaryEnabledForTests(false);

  const [teamA, teamB] = await Team.create([
    { name: "OPENCODE_TEST_innings_order_a" },
    { name: "OPENCODE_TEST_innings_order_b" },
  ]);
  ids.teamA = teamA._id;
  ids.teamB = teamB._id;

  const players = await Player.create(
    ["a_bat1", "a_bat2", "a_bowl", "a_bowl2", "b_bat1", "b_bat2", "b_bowl", "b_bowl2"]
      .map((name) => ({ name: `OPENCODE_TEST_${name}` }))
  );
  [ids.aBat1, ids.aBat2, ids.aBowl, ids.aBowl2, ids.bBat1, ids.bBat2, ids.bBowl, ids.bBowl2] = players.map((p) => p._id);
});

after(async () => {
  await stopTestDb(mongod);
});

function legalBalls(count) {
  return Array.from({ length: count }, (_, index) => ({
    ballNumber: index + 1,
    displayBallNumber: index + 1,
    runs: 1,
    isWide: false,
    isNoBall: false,
  }));
}

/** An innings doc; `batting` side `a` bats with team A's players. */
function inningsDoc(side, overrides = {}) {
  const [team, bat1, bat2, bowler] = side === "a"
    ? [ids.teamA, ids.aBat1, ids.aBat2, ids.bBowl]
    : [ids.teamB, ids.bBat1, ids.bBat2, ids.aBowl];
  return {
    team,
    runs: 0,
    wickets: 0,
    balls: 0,
    overs: 0,
    status: "upcoming",
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 },
    currentBatsman1: bat1,
    currentBatsman2: bat2,
    onStrikeBatsman: bat1,
    currentBowler: bowler,
    batting: [
      { player: bat1, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
      { player: bat2, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false },
    ],
    bowling: [],
    oversHistory: [],
    fielding: [],
    partnerships: [],
    fallOfWickets: [],
    ...overrides,
  };
}

/**
 * Innings with `legal` balls already bowled, all singles. Two bowlers take
 * turns by over, so a 2-over match stays inside the 1-over quota.
 */
function played(side, legal, extra = {}) {
  const pair = side === "a" ? [ids.bBowl, ids.bBowl2] : [ids.aBowl, ids.aBowl2];
  const overs = [];
  const figures = new Map();
  for (let done = 0, n = 0; done < legal; n += 1) {
    const bowler = pair[n % 2];
    const inThisOver = Math.min(6, legal - done);
    overs.push({ overNumber: n, bowler, balls: legalBalls(inThisOver), runsScored: inThisOver });
    figures.set(String(bowler), { player: bowler, balls: (figures.get(String(bowler))?.balls || 0) + inThisOver });
    done += inThisOver;
  }
  const lastBowler = overs.length ? overs[overs.length - 1].bowler : pair[0];
  return inningsDoc(side, {
    runs: legal,
    balls: legal,
    overs: Math.floor(legal / 6),
    currentBowler: lastBowler,
    bowling: [...figures.values()].map((f) => ({
      ...f, overs: Math.floor(f.balls / 6), runs: f.balls, wickets: 0,
    })),
    oversHistory: overs,
    ...extra,
  });
}

async function newMatch({ innings, currentInnings, status = "live", totalOvers = 2, matchType = "Custom" }) {
  seq += 1;
  return Match.create({
    title: `OPENCODE_TEST_innings_order_${seq}`,
    matchType,
    teams: [ids.teamA, ids.teamB],
    totalOvers,
    status,
    currentInnings,
    innings,
  });
}

async function scoreBall(match, inningsIndex) {
  const batting = match.innings[inningsIndex];
  const res = mockRes();
  await updateScore(mockReq({
    params: { matchId: String(match._id) },
    body: {
      inningsIndex,
      runs: 1,
      bowlerId: batting.currentBowler,
      batsmanOnStrikeId: batting.onStrikeBatsman,
      batsmanNonStrikeId: batting.currentBatsman2,
    },
  }), res);
  return res;
}

test("a ball for innings 2 is refused while innings 1 is still live, and nothing changes", async () => {
  const match = await newMatch({
    currentInnings: 0,
    innings: [played("a", 11, { status: "live" }), inningsDoc("b")],
  });

  const res = await scoreBall(match, 1);

  assert.equal(res.statusCode, 409, JSON.stringify(res.body));
  assert.equal(res.body.code, "INNINGS_NOT_STARTED");
  assert.match(res.body.message, /innings 1/i);

  const stored = await Match.findById(match._id).lean();
  assert.equal(stored.currentInnings, 0);
  assert.equal(stored.status, "live");
  assert.equal(stored.innings[0].status, "live");
  assert.equal(stored.innings[0].balls, 11);
  assert.equal(stored.innings[1].balls, 0);
  assert.equal(stored.innings[1].status, "upcoming");
  assert.ok(!stored.result?.description, "no result is written");
});

test("the live innings 1 still takes its last ball, which ends it with an innings break", async () => {
  const match = await newMatch({
    currentInnings: 0,
    innings: [played("a", 11, { status: "live" }), inningsDoc("b")],
  });

  const res = await scoreBall(match, 0);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[0].balls, 12);
  assert.equal(stored.innings[0].status, "completed");
  assert.equal(stored.currentInnings, 1);
  assert.ok(["innings_break", "innings-break"].includes(stored.status));
});

test("after the innings break, innings 2 takes balls as before", async () => {
  const match = await newMatch({
    currentInnings: 1,
    status: "innings_break",
    innings: [played("a", 12, { status: "completed" }), inningsDoc("b", { target: 13 })],
  });

  const res = await scoreBall(match, 1);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[1].balls, 1);
  assert.equal(stored.status, "live");
});

test("an earlier innings cannot take balls once a later innings has begun", async () => {
  // The state the old bug left behind: innings 1 never finished, innings 2 scored.
  const match = await newMatch({
    currentInnings: 1,
    innings: [played("a", 11, { status: "live" }), played("b", 3, { status: "live" })],
  });

  const res = await scoreBall(match, 0);

  assert.equal(res.statusCode, 409, JSON.stringify(res.body));
  assert.equal(res.body.code, "LATER_INNINGS_STARTED");
  const stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[0].balls, 11);
  assert.equal(stored.innings[1].balls, 3);
});

test("a declared Test innings lets the next innings start even when currentInnings was not moved on", async () => {
  // declareInnings only advances currentInnings after innings 1, so after a
  // declaration in innings 2 the match can still say currentInnings 1.
  const match = await newMatch({
    matchType: "Test",
    totalOvers: 0,
    currentInnings: 1,
    innings: [
      played("a", 12, { status: "completed" }),
      played("b", 12, { status: "completed", isDeclared: true }),
      inningsDoc("a"),
      inningsDoc("b"),
    ],
  });

  const res = await scoreBall(match, 2);

  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  const stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[2].balls, 1);
  assert.equal(stored.currentInnings, 2);
});

async function undoBall(match, inningsIndex) {
  const res = mockRes();
  await revertLastBall(mockReq({
    params: { matchId: String(match._id) },
    body: { inningsIndex },
  }), res);
  return res;
}

test("undo will not reopen innings 1 while innings 2 has balls, but undoes innings 2 first", async () => {
  const match = await newMatch({
    currentInnings: 1,
    innings: [played("a", 12, { status: "completed" }), played("b", 1, { status: "live", target: 13 })],
  });

  const blocked = await undoBall(match, 0);
  assert.equal(blocked.statusCode, 409, JSON.stringify(blocked.body));
  assert.equal(blocked.body.code, "LATER_INNINGS_STARTED");
  assert.match(blocked.body.message, /undo the balls of innings 2 first/i);
  let stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[0].balls, 12);
  assert.equal(stored.innings[0].status, "completed");

  const second = await undoBall(match, 1);
  assert.equal(second.statusCode, 200, JSON.stringify(second.body));
  stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[1].balls, 0);

  // Innings 2 is empty again, so innings 1's last ball can come off.
  const first = await undoBall(match, 0);
  assert.equal(first.statusCode, 200, JSON.stringify(first.body));
  stored = await Match.findById(match._id).lean();
  assert.equal(stored.innings[0].balls, 11);
  assert.equal(stored.innings[0].status, "live");
  assert.equal(stored.currentInnings, 0);
});
