import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import Tournament from "../src/models/Tournament.js";
import { setPlayingXI } from "../src/controllers/matchController.js";
import { createOrgMatch, updateOrgMatch } from "../src/controllers/orgMatchesController.js";
import { createTournamentMatch } from "../src/controllers/TournamentController.js";
import { chargedBalls } from "../src/services/netRunRate.js";
import { computeShouldEndInnings } from "../src/services/scoring/controllerAdapter.js";
import { resultFigures } from "../src/services/scoring/editResult.js";
import { ScoringEngine } from "../src/services/scoring/ScoringEngine.js";
import { createOrgMatchSchema, updateOrgMatchSchema } from "../src/validators/matchValidators.js";

const match = (extra = {}) => ({
  matchType: "Custom", totalOvers: 5, status: "live", currentInnings: 0,
  innings: [{ team: "A", status: "live", runs: 20, wickets: 0, balls: 12 }, { team: "B", status: "upcoming", runs: 0, wickets: 0, balls: 0 }],
  ...extra,
});

test("six a side is all out at five wickets; eleven a side at ten", () => {
  for (const [side, wickets, over] of [[6, 4, false], [6, 5, true], [undefined, 9, false], [undefined, 10, true]]) {
    const m = match({ playersPerSide: side });
    m.innings[0].wickets = wickets;
    assert.equal(new ScoringEngine(m).isInningsOver(0), over, `engine ${side}/${wickets}`);
    assert.equal(computeShouldEndInnings({ wickets, overs: 2 }, m, 0), over, `adapter ${side}/${wickets}`);
  }
});

test("run rate charges the full overs to a six-a-side team bowled out", () => {
  assert.equal(chargedBalls({ wickets: 5, balls: 12 }, { totalOvers: 5, playersPerSide: 6 }), 30);
  assert.equal(chargedBalls({ wickets: 5, balls: 12 }, { totalOvers: 5 }), 12);
});

test("a ball edit still knows the side size", () => {
  assert.equal(resultFigures(match({ playersPerSide: 6 })).playersPerSide, 6);
});

test("the fixture form accepts 2 to 11 and nothing else", () => {
  const teams = ["a".repeat(24), "b".repeat(24)];
  for (const [size, ok] of [[2, true], [6, true], [11, true], [1, false], [12, false], [6.5, false]]) {
    assert.equal(createOrgMatchSchema.safeParse({ teams, playersPerSide: size }).success, ok, String(size));
  }
});

let mongod;
before(async () => { mongod = await startTestDb(); });
after(async () => { await stopTestDb(mongod); });

test("a six-a-side XI is six players, no more", async () => {
  const [a, b] = await Team.create([{ name: "Side Lions" }, { name: "Side Tigers" }]);
  const players = await Player.insertMany(Array.from({ length: 7 }, (_, i) => ({ name: `Side ${i}`, team: a._id })));
  a.players = players.map((player) => player._id);
  await a.save();
  const fixture = await Match.create({ title: "Six", matchType: "Custom", totalOvers: 5, playersPerSide: 6, teams: [a._id, b._id] });
  const save = async (count) => {
    const res = mockRes();
    const body = { teamId: String(a._id), players: players.slice(0, count).map((player) => String(player._id)) };
    await setPlayingXI(mockReq({ params: { matchId: String(fixture._id) }, body }), res);
    return res.statusCode;
  };
  assert.equal(await save(7), 400);
  assert.equal(await save(6), 200);
});

test("playersPerSide is saved on create and refused once the match has a score", async () => {
  const orgId = new mongoose.Types.ObjectId();
  const owner = { _id: new mongoose.Types.ObjectId(), name: "Side Owner" };
  const [a, b] = await Team.create([
    { name: "Side Fixture A", organizationRef: orgId },
    { name: "Side Fixture B", organizationRef: orgId },
  ]);
  const reqFor = (body, params = {}) => mockReq({
    user: owner,
    principalType: "user",
    org: { _id: orgId, name: "Side Org" },
    orgAccess: { via: "membership", roles: ["manager"], permissions: [] },
    body,
    params,
  });

  const made = mockRes();
  await createOrgMatch(
    reqFor(createOrgMatchSchema.parse({
      teams: [String(a._id), String(b._id)],
      matchType: "Custom",
      totalOvers: 5,
      playersPerSide: 6,
    })),
    made,
  );
  assert.equal(made.statusCode, 201, JSON.stringify(made.body));
  assert.equal(made.body.match.playersPerSide, 6);
  const matchId = made.body.match._id;

  const edit = mockRes();
  await updateOrgMatch(
    reqFor(updateOrgMatchSchema.parse({ playersPerSide: 8 }), { matchId }),
    edit,
  );
  assert.equal(edit.statusCode, 200, JSON.stringify(edit.body));
  assert.equal((await Match.findById(matchId)).playersPerSide, 8);

  await Match.updateOne({ _id: matchId }, { $set: { "innings.0.balls": 6, "innings.0.runs": 8 } });
  const blocked = mockRes();
  await updateOrgMatch(
    reqFor(updateOrgMatchSchema.parse({ playersPerSide: 6 }), { matchId }),
    blocked,
  );
  assert.equal(blocked.statusCode, 409);
  assert.equal(blocked.body.code, "MATCH_ALREADY_SCORED");
  assert.equal((await Match.findById(matchId)).playersPerSide, 8);
});

test("a tournament fixture accepts and saves playersPerSide", async () => {
  const [a, b] = await Team.create([{ name: "Side Tour A" }, { name: "Side Tour B" }]);
  const tournament = await Tournament.create({
    name: `Side Cup ${Date.now()}`,
    type: "knockout",
    startDate: new Date("2026-10-01"),
    endDate: new Date("2026-10-31"),
    teams: [a._id, b._id],
  });
  const req = (size) => mockReq({
    params: { tournamentId: String(tournament._id) },
    body: { team1: String(a._id), team2: String(b._id), ...(size !== undefined ? { playersPerSide: size } : {}) },
    user: { _id: new mongoose.Types.ObjectId(), name: "Side Admin" },
  });

  const bad = mockRes();
  await createTournamentMatch(req(12), bad);
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.body.reason, "INVALID_PLAYERS_PER_SIDE");

  const res = mockRes();
  await createTournamentMatch(req(6), res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  assert.equal(res.body.match.playersPerSide, 6);
  const stored = await Match.findById(res.body.match._id);
  assert.equal(stored.playersPerSide, 6);
});
