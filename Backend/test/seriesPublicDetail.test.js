import test, { before, after, describe } from "node:test";
import assert from "node:assert/strict";

process.env.VERCEL = "1";
process.env.MONGO_URL = "";
delete process.env.MONGODB_URI;
delete process.env.MONGO_URI;
process.env.JWT_SECRET = process.env.JWT_SECRET || "series-public-detail-test-secret";
process.env.LOG_REQUESTS = "false";

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import {
  getSeriesById,
  getSeriesMatchesById,
  getSeriesSquadsById,
  getSeriesStatsById,
} from "../src/controllers/seriesController.js";
import Event from "../src/models/Event.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Series from "../src/models/Series.js";
import Team from "../src/models/Team.js";

// /series/:id is the public page of an Event and of an older Series. The detail
// answered 500 for every one of them ("stripHiddenTeamRefs is not defined"), and
// the matches, stats and squads beside it did not drop drafts or hidden teams.

let mongod;
let event;
let series;
const ids = {};

const idOf = (value) => String(value?._id || value);
const call = async (handler, id) => {
  const res = mockRes();
  await handler(mockReq({ params: { id: String(id) } }), res);
  return res;
};
const listed = (body) => [...body.live, ...body.completed, ...body.upcoming].map(idOf).sort();

before(async () => {
  mongod = await startTestDb();
  const team = async (name, extra = {}) => {
    const player = await Player.create({ name: `${name} Opener`, playingRole: "Batsman" });
    return Team.create({ name, players: [player._id], ...extra });
  };
  const alpha = await team("Alpha CC");
  const beta = await team("Beta CC");
  const secret = await team("Private XI", { isPublic: false });
  const guest = await team("Guest Side", { isPublic: false, isGuest: true });
  Object.assign(ids, { alpha: idOf(alpha), beta: idOf(beta), secret: idOf(secret), guest: idOf(guest) });

  event = await Event.create({
    name: "Baldia Cup",
    slug: "baldia-cup",
    eventType: "tri-series",
    teams: [alpha._id, beta._id, secret._id],
    pointsTable: [{ team: alpha._id, points: 2 }, { team: secret._id, points: 0 }],
  });
  series = await Series.create({ name: "Friendship Series", slug: "friendship", teams: [alpha._id, beta._id] });

  const match = async (a, b, extra = {}) => {
    const created = await Match.create({
      title: `${a.name} vs ${b.name}`,
      teams: [a._id, b._id],
      status: "completed",
      startAt: new Date("2026-12-01T09:00:00Z"),
      event: event._id,
      innings: [{ team: a._id, runs: 90, wickets: 3, balls: 60, batting: [{ player: a.players[0], runs: 50, balls: 30, isOut: true }] }],
      ...extra,
    });
    return idOf(created);
  };
  ids.open = await match(alpha, beta);
  ids.withGuest = await match(beta, guest);
  ids.withSecret = await match(secret, alpha);
  ids.draft = await match(alpha, beta, { manualDraft: true });
  ids.request = await match(alpha, beta, { opponentRequest: { status: "pending" } });
});

after(async () => {
  await stopTestDb(mongod);
});

describe("public series and event detail", () => {
  test("an event opens by id and by slug, without its hidden team", async () => {
    for (const key of [event._id, "baldia-cup"]) {
      const res = await call(getSeriesById, key);
      assert.equal(res.statusCode, 200, JSON.stringify(res.body));
      assert.equal(res.body.name, "Baldia Cup");
      assert.deepEqual(res.body.teams.map(idOf).sort(), [ids.alpha, ids.beta].sort());
      assert.deepEqual(res.body.pointsTable.map((row) => idOf(row.team)), [ids.alpha]);
      const matches = res.body.matches.map(idOf);
      assert.ok(matches.includes(ids.open));
      for (const hidden of [ids.withSecret, ids.draft, ids.request]) assert.ok(!matches.includes(hidden));
    }
  });

  test("an older series opens too, and an unknown id is a 404", async () => {
    const res = await call(getSeriesById, "friendship");
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
    assert.equal(res.body.name, "Friendship Series");
    assert.equal((await call(getSeriesById, "no-such-cup")).statusCode, 404);
  });

  test("an event whose only match is a draft does not show it through its own match list", async () => {
    const draftOnly = await Event.create({ name: "Draft Cup", eventType: "single-match", matches: [ids.draft] });
    const res = await call(getSeriesById, draftOnly._id);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.matches, []);
  });

  test("the match list keeps a match against a guest side and drops the rest", async () => {
    const res = await call(getSeriesMatchesById, event._id);
    assert.deepEqual(listed(res.body), [ids.open, ids.withGuest].sort());
  });

  test("the stats count only those matches", async () => {
    const res = await call(getSeriesStatsById, event._id);
    const names = res.body.topRunScorers.map((row) => row.name).sort();
    assert.deepEqual(names, ["Alpha CC Opener", "Beta CC Opener"]);
    assert.deepEqual(res.body.topRunScorers.map((row) => row.matches), [1, 1]);
  });

  test("the squads never list a private side's players, a guest side included", async () => {
    const res = await call(getSeriesSquadsById, event._id);
    assert.deepEqual(res.body.teams.map((entry) => idOf(entry.team)).sort(), [ids.alpha, ids.beta].sort());
    assert.ok(!JSON.stringify(res.body).includes("Private XI Opener"));
    assert.ok(!JSON.stringify(res.body).includes("Guest Side Opener"));
  });
});
