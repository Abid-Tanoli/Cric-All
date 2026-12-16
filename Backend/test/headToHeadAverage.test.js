import test, { after, before } from "node:test";
import assert from "node:assert/strict";

process.env.MONGO_URL = "";
delete process.env.MONGODB_URI;
delete process.env.MONGO_URI;

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import { getHeadToHead } from "../src/controllers/playerController.js";

// GET /api/players/head-to-head/:batsmanId/:bowlerId gives a batter's record
// against one bowler. With no dismissals there is no average, and the API
// sends an em dash in its place. That em dash was once saved through the wrong
// encoding and went out as three garbled characters (U+00E2 U+20AC U+201D).

let mongod;

before(async () => {
  mongod = await startTestDb();
});

after(async () => {
  await stopTestDb(mongod);
});

async function headToHead(batsman, bowler) {
  const req = mockReq({ params: { batsmanId: String(batsman._id), bowlerId: String(bowler._id) } });
  const res = mockRes();
  await getHeadToHead(req, res);
  return res;
}

function ball(ballNumber, batsman, bowler, extra = {}) {
  return { ballNumber, batsmanOnStrike: batsman._id, bowler: bowler._id, ...extra };
}

test("a batter never out to the bowler gets an em dash as the average", async () => {
  const batsman = await Player.create({ name: "H2H Not Out Batter" });
  const bowler = await Player.create({ name: "H2H Not Out Bowler" });
  await Match.create({
    title: "H2H no dismissal",
    innings: [{
      oversHistory: [{
        overNumber: 1,
        bowler: bowler._id,
        balls: [
          ball(1, batsman, bowler, { runs: 4 }),
          ball(2, batsman, bowler, { runs: 1 }),
          ball(3, batsman, bowler, { runs: 6 }),
        ],
      }],
    }],
  });

  const res = await headToHead(batsman, bowler);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ballsFaced, 3);
  assert.equal(res.body.runsScored, 11);
  assert.equal(res.body.dismissals, 0);
  assert.equal(res.body.average, "\u2014", "no dismissals: the average is a real em dash");
  assert.ok(!/[\u00c2\u00e2]/.test(res.body.average), `no mis-encoded bytes in "${res.body.average}"`);
});

test("a batter out to the bowler still gets runs per dismissal", async () => {
  const batsman = await Player.create({ name: "H2H Out Batter" });
  const bowler = await Player.create({ name: "H2H Out Bowler" });
  await Match.create({
    title: "H2H one dismissal",
    innings: [{
      oversHistory: [{
        overNumber: 1,
        bowler: bowler._id,
        balls: [
          ball(1, batsman, bowler, { runs: 4 }),
          ball(2, batsman, bowler, { runs: 3 }),
          ball(3, batsman, bowler, { isWicket: true, wicketType: "bowled" }),
        ],
      }],
    }],
  });

  const res = await headToHead(batsman, bowler);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.dismissals, 1);
  assert.equal(res.body.average, "7.00");
});
