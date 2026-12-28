import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Team from "../src/models/Team.js";
import { endInnings, startNextInnings } from "../src/controllers/inningsController.js";

let mongod;
before(async () => { mongod = await startTestDb(); });
after(async () => { await stopTestDb(mongod); });

const call = async (handler, match, body) => {
  const res = mockRes();
  await handler(mockReq({ params: { matchId: String(match._id) }, body }), res);
  return res;
};

test("ending the first innings again after the second has started changes nothing", async () => {
  const [a, b] = await Team.create([{ name: "Retry Lions" }, { name: "Retry Tigers" }]);
  const match = await Match.create({
    title: "Retry", matchType: "T20", totalOvers: 20, teams: [a._id, b._id], status: "live", currentInnings: 0,
    innings: [{ team: a._id, runs: 20, status: "live" }, { team: b._id, status: "upcoming" }],
  });

  assert.equal((await call(endInnings, match, { inningsIndex: 0 })).body.match.status, "innings_break");
  // Sent twice before the next innings starts: still a break, same target.
  assert.equal((await call(endInnings, match, { inningsIndex: 0 })).body.match.innings[1].target, 21);

  assert.equal((await call(startNextInnings, match, {})).statusCode, 200);
  const startedAgain = await call(startNextInnings, match, {});
  assert.equal(startedAgain.statusCode, 200);
  assert.equal(startedAgain.body.duplicate, true);

  const endedAgain = await call(endInnings, match, { inningsIndex: 0 });
  assert.equal(endedAgain.statusCode, 200);
  assert.equal(endedAgain.body.duplicate, true);

  const saved = await Match.findById(match._id).lean();
  assert.equal(saved.status, "live");
  assert.equal(saved.currentInnings, 1);
  assert.equal(saved.innings[1].status, "live");
});
