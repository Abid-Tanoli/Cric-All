import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Event from "../src/models/Event.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import SystemSettings, { setPlatformSettings } from "../src/models/SystemSettings.js";
import Team from "../src/models/Team.js";
import Tournament from "../src/models/Tournament.js";
import {
  getMatchSquads,
  setImpactPlayer,
  setOpeners,
  setPlayingXI,
  setTwelfthMan,
  updateToss,
} from "../src/controllers/matchController.js";
import { setBowler } from "../src/controllers/scoreController.js";
import { buildMatchInnings } from "../src/utils/matchInnings.js";

let mongod;

before(async () => {
  mongod = await startTestDb();
});

after(async () => {
  await stopTestDb(mongod);
});

beforeEach(async () => {
  await Promise.all([
    Event.deleteMany({}),
    Match.deleteMany({}),
    Player.deleteMany({}),
    SystemSettings.deleteMany({}),
    Team.deleteMany({}),
    Tournament.deleteMany({}),
  ]);
});

const invoke = async (handler, matchId, body = {}, extraParams = {}) => {
  const req = mockReq({
    params: { id: String(matchId), matchId: String(matchId), ...extraParams },
    body,
  });
  const res = mockRes();
  await handler(req, res);
  return res;
};

const createSquad = async (prefix, count) =>
  Player.insertMany(Array.from({ length: count }, (_, index) => ({
    name: `${prefix} Player ${index + 1}`,
  })));

const createTeamsWithSmallRosters = async (playersA, playersB) => Team.create([
  { name: "Sky Sports", players: playersA.slice(0, 6).map((player) => player._id) },
  { name: "Young Star", players: playersB.slice(0, 6).map((player) => player._id) },
]);

test("the squads endpoint prefers the event squad and falls back to the full team roster", async () => {
  const squadA = await createSquad("Event A", 19);
  const teamRosterA = await createSquad("Team A", 6);
  const teamRosterB = await createSquad("Team B", 16);
  const [teamA, teamB] = await createTeamsWithSmallRosters(teamRosterA, teamRosterB);
  teamB.players = teamRosterB.map((player) => player._id);
  await teamB.save();
  const event = await Event.create({
    eventType: "tournament",
    name: "Full Squad Event",
    teams: [teamA._id, teamB._id],
    eventSquads: [{ team: teamA._id, players: squadA.map((player) => player._id) }],
  });
  const match = await Match.create({
    title: "Event squad fixture",
    teams: [teamA._id, teamB._id],
    tournament: event._id,
    innings: buildMatchInnings([teamA._id, teamB._id]),
  });

  const res = await invoke(getMatchSquads, match._id);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.teams[0].squad.length, 19);
  assert.equal(res.body.teams[0].squad[0].name, "Event A Player 1");
  assert.equal(res.body.teams[1].squad.length, 16);
  assert.equal(res.body.teams[1].squad[0].name, "Team B Player 1");
});

test("19-player tournament squads support exact XI, reserve selection, toss, and openers", async () => {
  await setPlatformSettings({ enableSuperSub: true });
  const playersA = await createSquad("Sky", 19);
  const playersB = await createSquad("Young", 16);
  const [teamA, teamB] = await createTeamsWithSmallRosters(playersA, playersB);
  const tournament = await Tournament.create({
    name: "Match Setup Cup",
    startDate: new Date("2026-10-31T00:00:00.000Z"),
    endDate: new Date("2026-11-01T00:00:00.000Z"),
    teams: [teamA._id, teamB._id],
    rules: { twelfthManEnabled: true },
    tournamentSquads: [
      { team: teamA._id, players: playersA.map((player) => player._id) },
      { team: teamB._id, players: playersB.map((player) => player._id) },
    ],
  });
  const match = await Match.create({
    title: "Match Setup Final",
    matchType: "T20",
    totalOvers: 20,
    tournament: tournament._id,
    teams: [teamA._id, teamB._id],
    innings: buildMatchInnings([teamA._id, teamB._id]),
  });

  const roster = await invoke(getMatchSquads, match._id);
  assert.equal(roster.statusCode, 200);
  assert.deepEqual(roster.body.teams.map((team) => team.squad.length), [19, 16]);
  assert.equal(roster.body.superSubEnabled, true);

  const xiA = playersA.slice(0, 11).map((player) => player._id);
  const xiB = playersB.slice(0, 11).map((player) => player._id);
  assert.equal((await invoke(setPlayingXI, match._id, { teamId: teamA._id, players: xiA.slice(0, 10) })).statusCode, 400);
  assert.equal((await invoke(setPlayingXI, match._id, { teamId: teamA._id, players: [...xiA.slice(0, 10), xiA[0]] })).statusCode, 400);
  assert.equal((await invoke(setPlayingXI, match._id, { teamId: teamA._id, players: xiA })).statusCode, 200);
  assert.equal((await invoke(setPlayingXI, match._id, { teamId: teamB._id, players: xiB })).statusCode, 200);

  const inXi = await invoke(setTwelfthMan, match._id, { teamId: teamA._id, playerId: xiA[0] });
  assert.equal(inXi.statusCode, 400);
  assert.equal(inXi.body.code, "TWELFTH_MAN_IN_XI");
  const reserve = playersA[11]._id;
  assert.equal((await invoke(setTwelfthMan, match._id, { teamId: teamA._id, playerId: reserve })).statusCode, 200);

  const superSub = await invoke(setImpactPlayer, match._id, {
    teamId: teamA._id,
    playerId: reserve,
    replacesPlayerId: xiA[0],
  });
  assert.equal(superSub.statusCode, 200);

  const toss = await invoke(updateToss, match._id, { tossWinnerId: teamA._id, decision: "bat" });
  assert.equal(toss.statusCode, 200);
  assert.equal(toss.body.match.status, "toss_done");

  const openers = await invoke(setOpeners, match._id, {
    inningsIndex: 0,
    batsman1Id: xiA[1],
    batsman2Id: xiA[2],
  });
  assert.equal(openers.statusCode, 200);
  const bowler = await invoke(setBowler, match._id, {
    inningsIndex: 0,
    bowlerId: xiB[0],
  });
  assert.equal(bowler.statusCode, 200);
  assert.equal(String(bowler.body.match.innings[0].onStrikeBatsman), String(xiA[1]));
  assert.equal(String(bowler.body.match.innings[0].currentBowler), String(xiB[0]));
});
