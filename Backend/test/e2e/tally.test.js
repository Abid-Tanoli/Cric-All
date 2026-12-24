import test from "node:test";
import assert from "node:assert/strict";
import { createTally, compareTally } from "./lib/tally.js";
import { buildInningsScript, createInningsDriver } from "./lib/innings.js";
import { processDeliveryWithEngine } from "../../src/services/scoring/controllerAdapter.js";

for (const [label, extra] of [["bye", { isBye: true }], ["leg-bye", { isLegBye: true }]]) {
  test(`an odd ${label} run changes ends but is not credited to the batter`, () => {
    const tally = createTally();
    tally.setBatters("striker", "non-striker");

    tally.feed({
      runs: 1,
      ...extra,
      batsmanOnStrikeId: "striker",
      batsmanNonStrikeId: "non-striker",
      bowlerId: "bowler",
    });

    assert.equal(tally.state.onStrike, "non-striker");
    assert.equal(tally.snapshot().batting.find((row) => row.playerId === "striker").runs, 0);
    assert.equal(tally.snapshot().runs, 1);
  });
}

test("a no-ball is a ball faced but not one of the over; a wide is neither", () => {
  const tally = createTally();
  tally.setBatters("striker", "non-striker");
  const ball = { runs: 0, batsmanOnStrikeId: "striker", batsmanNonStrikeId: "non-striker", bowlerId: "bowler" };

  tally.feed({ ...ball, isWide: true });
  tally.feed({ ...ball, isNoBall: true, runs: 4 });
  tally.feed(ball);

  const snap = tally.snapshot();
  assert.equal(snap.batting[0].balls, 2);
  assert.equal(snap.batting[0].runs, 4);
  assert.equal(snap.bowling[0].balls, 1);
  assert.equal(snap.balls, 1);
});

// The runner itself needs a live server and is not in CI, so its scorecard rules
// went out of date unnoticed (24 Dec 2026). This sends scenario 1's own balls
// through the same engine call the score route makes, in memory.
test("scenario 1: the tally and the scoring engine agree on both innings", async () => {
  const xi = (side) => Array.from({ length: 11 }, (_, i) => `${side}${i + 1}`);
  const sides = { a: xi("a"), b: xi("b") };
  const innings = (team, status) =>
    ({ team, status, runs: 0, wickets: 0, balls: 0, overs: 0, batting: [], bowling: [], oversHistory: [] });
  const match = {
    matchType: "T20",
    teams: ["A", "B"],
    totalOvers: 20,
    status: "live",
    currentInnings: 0,
    playingXI: [{ team: "A", players: sides.a }, { team: "B", players: sides.b }],
    innings: [innings("A", "live"), innings("B", "upcoming")],
    markModified() {},
  };

  const api = {
    get: async () => ({ body: { match } }),
    post: async (_path, payload) => {
      const { ball, innings, strikerAfterId } = processDeliveryWithEngine(match, payload);
      return { status: 200, body: { ball, innings, strikerAfterId } };
    },
  };
  const play = async (inningsIndex, batting, bowling, script, target = null) => {
    const driver = createInningsDriver({
      api, matchId: "replay", inningsIndex, target,
      batterPool: batting, bowlerIds: bowling.slice(5, 10), fielderPool: bowling.slice(0, 5),
    });
    for (const step of script) {
      if (driver.tally.state.ended) break;
      await driver.send(step);
    }
    assert.deepEqual(driver.observations.strikeMismatches, []);
    assert.deepEqual([...compareTally(driver.snapshot(), match.innings[inningsIndex])], []);
    return driver.snapshot();
  };

  const first = await play(0, sides.a, sides.b, buildInningsScript({ legalBalls: 120, wickets: 8, seed: 20261001 }));
  assert.equal(first.endReason, "oversComplete");
  assert.equal(match.status, "innings_break");

  const target = match.innings[1].target;
  assert.equal(target, first.runs + 1);
  const chase = Array.from({ length: Math.ceil(target / 6) * 2 }, (_, i) => ({ runs: i % 2 ? 0 : 6 }));
  const second = await play(1, sides.b, sides.a, chase, target);
  assert.equal(second.endReason, "targetChased");

  // The winning ball settles the match; end-innings is not needed for a result.
  assert.equal(match.status, "completed");
  assert.equal(match.result.resultType, "normal");
  assert.match(match.result.margin, /^10 wickets/);
});
