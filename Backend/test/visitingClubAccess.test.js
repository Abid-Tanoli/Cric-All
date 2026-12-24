import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-not-a-real-one";

import express from "express";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import User from "../src/models/User.js";
import Team from "../src/models/Team.js";
import Player from "../src/models/Player.js";
import Match from "../src/models/Match.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Membership from "../src/models/Membership.js";
import AuditLog from "../src/models/AuditLog.js";
import { createOrganization } from "../src/controllers/organizationController.js";
import { listOrgMatches } from "../src/controllers/orgMatchesController.js";
import { generateToken } from "../src/utils/jwt.js";

// QA, 8 Dec 2026: in a club vs club fixture the visiting club (whose own team
// plays, but which did not file the fixture) could not see it in its Matches
// list, could not set its own Playing XI (404/403) and could not be made the
// scorer. Abid's rule (10 Dec): the visiting club sees the fixture and sets
// its own team; the host runs the match and may choose a scorer from either
// club; a visiting scorer scores only once the host has chosen them.

let mongod;
let server;
let baseUrl;

before(async () => {
  mongod = await startTestDb();
  const { default: matchRoutes } = await import("../src/routes/matchRoutes.js");
  const app = express();
  app.use(express.json());
  app.use("/matches", matchRoutes);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server?.close(resolve));
  await stopTestDb(mongod);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Team.deleteMany({}),
    Player.deleteMany({}),
    Match.deleteMany({}),
    TeamOrganization.deleteMany({}),
    Membership.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
});

function call(method, path, token, body) {
  return new Promise((resolve) => {
    const url = new URL(path, `${baseUrl}/`);
    const r = http.request({
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString();
        let data = null;
        try { data = JSON.parse(text); } catch { data = text; }
        resolve({ status: res.statusCode, body: data });
      });
    });
    r.on("error", (err) => resolve({ status: 0, body: { message: err.message } }));
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

let counter = 0;
async function makeUser() {
  counter += 1;
  return User.create({
    name: `OPENCODE_TEST_Visit ${counter}`,
    email: `visit-${counter}-${Math.random().toString(36).slice(2, 8)}@openctest.dev`,
    password: "password-123",
    role: "scorer",
    accountType: "organization_admin",
    emailVerified: true,
  });
}

async function makeClub(name) {
  const owner = await makeUser();
  const res = mockRes();
  await createOrganization(mockReq({ user: owner, principalType: "user", body: { name, orgType: "local_club" } }), res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const org = res.body.organization;
  const team = await Team.findOne({ organizationRef: org._id });
  assert.ok(team, "the club form creates the first team");
  const players = await Player.insertMany(
    Array.from({ length: 11 }, (_, i) => ({ name: `OPENCODE_TEST_${name} P${i + 1}`, team: team._id }))
  );
  team.players = players.map((p) => p._id);
  await team.save();
  return { owner, org, team, players };
}

async function addMember(club, roles) {
  const user = await makeUser();
  await Membership.create({ organization: club.org._id, user: user._id, roles, status: "active" });
  return user;
}

/** Host files a fixture against the visiting club's real team. */
async function setup() {
  const host = await makeClub("OPENCODE_TEST_Host Lions");
  const visit = await makeClub("OPENCODE_TEST_Visit Tigers");
  const match = await Match.create({
    title: "OPENCODE_TEST_Lions v Tigers",
    matchType: "T20",
    totalOvers: 20,
    startAt: new Date(Date.now() + 86400000),
    teams: [host.team._id, visit.team._id],
    organizationRef: host.org._id,
    organization: host.org.name,
    status: "upcoming",
    innings: [
      { team: host.team._id, status: "upcoming" },
      { team: visit.team._id, status: "upcoming" },
    ],
  });
  return { host, visit, match, matchId: String(match._id) };
}

async function listFor(club, user) {
  const res = mockRes();
  await listOrgMatches(mockReq({ org: club.org, user, query: {} }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res.body.items;
}

test("the visiting club sees the fixture in its Matches list, marked away with the host's name", async () => {
  const { host, visit, matchId } = await setup();
  const stranger = await makeClub("OPENCODE_TEST_Stranger Hawks");

  const away = (await listFor(visit, visit.owner)).find((m) => String(m._id) === matchId);
  assert.ok(away, "the away fixture is listed");
  assert.equal(away.isAway, true);
  assert.equal(away.host.name, "OPENCODE_TEST_Host Lions");
  assert.deepEqual(away.ownTeamIds, [String(visit.team._id)]);
  assert.equal(away.assignedToMe, false);

  const home = (await listFor(host, host.owner)).find((m) => String(m._id) === matchId);
  assert.equal(home.isAway, false);
  assert.equal(home.host, null);

  const other = await listFor(stranger, stranger.owner);
  assert.ok(!other.some((m) => String(m._id) === matchId), "a club with no team in it does not see it");
});

test("the visiting owner sets their own team's Playing XI and roles, never the host's team", async () => {
  const { host, visit, matchId } = await setup();
  const token = generateToken(visit.owner);

  const ownXi = await call("PUT", `/matches/${matchId}/playing-xi`, token, {
    teamId: String(visit.team._id), players: visit.players.map((p) => String(p._id)),
  });
  assert.equal(ownXi.status, 200, JSON.stringify(ownXi.body));

  const roles = await call("PUT", `/matches/${matchId}/team-roles`, token, {
    teamId: String(visit.team._id), captain: String(visit.players[0]._id),
  });
  assert.notEqual(roles.status, 403, JSON.stringify(roles.body));

  const hostXi = await call("PUT", `/matches/${matchId}/playing-xi`, token, {
    teamId: String(host.team._id), players: host.players.map((p) => String(p._id)),
  });
  assert.equal(hostXi.status, 403, JSON.stringify(hostXi.body));
  assert.equal(hostXi.body.code, "MATCH_TEAM_NOT_YOURS");

  const twelfth = await call("PUT", `/matches/${matchId}/twelfth-man`, token, {
    teamId: String(host.team._id), playerId: null,
  });
  assert.equal(twelfth.status, 403, JSON.stringify(twelfth.body));
});

test("the visiting club cannot choose scorers, score or run the toss on its own", async () => {
  const { visit, matchId } = await setup();
  const token = generateToken(visit.owner);

  const scorers = await call("PUT", `/matches/${matchId}/scorers`, token, { scorerIds: [String(visit.owner._id)] });
  assert.equal(scorers.status, 403, JSON.stringify(scorers.body));
  assert.equal(scorers.body.code, "MATCH_HOST_ONLY");

  const toss = await call("PUT", `/matches/${matchId}/toss`, token, { toss: {} });
  assert.equal(toss.status, 403, JSON.stringify(toss.body));
  assert.equal(toss.body.code, "MATCH_SCORER_NOT_ASSIGNED");
  assert.match(toss.body.message, /host club runs the scoring/i);
});

test("a visiting member without squad rights is refused for their own team too", async () => {
  const { visit, matchId } = await setup();
  const player = await addMember(visit, ["player"]);
  const res = await call("PUT", `/matches/${matchId}/playing-xi`, generateToken(player), {
    teamId: String(visit.team._id), players: visit.players.map((p) => String(p._id)),
  });
  assert.equal(res.status, 403, JSON.stringify(res.body));
  assert.equal(res.body.code, "ORG_PERMISSION_DENIED");
});

test("the host lists scorers from both clubs and may choose the visiting club's scorer, who can then score", async () => {
  const { host, visit, matchId } = await setup();
  const hostHandler = await addMember(host, ["score_handler"]);
  const visitHandler = await addMember(visit, ["score_handler"]);
  await addMember(visit, ["player"]);
  const hostToken = generateToken(host.owner);

  const candidates = await call("GET", `/matches/${matchId}/scorer-candidates`, hostToken);
  assert.equal(candidates.status, 200, JSON.stringify(candidates.body));
  const byId = new Map(candidates.body.candidates.map((c) => [c._id, c]));
  assert.ok(byId.has(String(hostHandler._id)));
  assert.ok(byId.has(String(visitHandler._id)));
  assert.equal(byId.size, 4, "both owners and both handlers; the player is not a scorer");
  assert.equal(byId.get(String(hostHandler._id)).club.isHost, true);
  assert.ok(byId.get(String(hostHandler._id)).email, "a host member's email is shown to the host");
  assert.equal(byId.get(String(visitHandler._id)).club.name, "OPENCODE_TEST_Visit Tigers");
  assert.equal(byId.get(String(visitHandler._id)).email, undefined, "a visiting member's email stays private");

  const visitorToken = generateToken(visitHandler);
  const before = await call("PUT", `/matches/${matchId}/toss`, visitorToken, { toss: {} });
  assert.equal(before.status, 403, JSON.stringify(before.body));

  const assign = await call("PUT", `/matches/${matchId}/scorers`, hostToken, { scorerIds: [String(visitHandler._id)] });
  assert.equal(assign.status, 200, JSON.stringify(assign.body));

  const after = await call("PUT", `/matches/${matchId}/toss`, visitorToken, { toss: {} });
  assert.notEqual(after.status, 403, JSON.stringify(after.body));

  const listed = (await listFor(visit, visitHandler)).find((m) => String(m._id) === matchId);
  assert.equal(listed.assignedToMe, true);

  // The visiting club's own owner is not the chosen scorer.
  const owner = await call("PUT", `/matches/${matchId}/toss`, generateToken(visit.owner), { toss: {} });
  assert.equal(owner.status, 403, JSON.stringify(owner.body));
});

test("the visiting scorer the host chose sets the batters, and nothing about the squads", async () => {
  const { visit, match, matchId } = await setup();
  const visitHandler = await addMember(visit, ["score_handler"]);
  const token = generateToken(visitHandler);
  const [first, second] = visit.players.map((p) => String(p._id));
  const openers = { inningsIndex: 1, batsman1Id: first, batsman2Id: second };

  const before = await call("PUT", `/matches/${matchId}/openers`, token, openers);
  assert.equal(before.status, 403, JSON.stringify(before.body));
  assert.equal(before.body.code, "MATCH_SCORER_NOT_ASSIGNED");

  await Match.updateOne({ _id: match._id }, { $set: { assignedScorers: [visitHandler._id] } });
  const after = await call("PUT", `/matches/${matchId}/openers`, token, openers);
  assert.equal(after.status, 200, JSON.stringify(after.body));

  const squadBody = { teamId: String(visit.team._id), players: visit.players.map((p) => String(p._id)) };
  for (const path of ["playing-xi", "squad15", "bowling-xi", "team-roles", "twelfth-man", "super-sub"]) {
    const res = await call("PUT", `/matches/${matchId}/${path}`, token, squadBody);
    assert.equal(res.status, 403, `${path}: ${JSON.stringify(res.body)}`);
  }
});

test("a scorer from a club with no team in the fixture cannot be chosen", async () => {
  const { host, matchId } = await setup();
  const stranger = await makeClub("OPENCODE_TEST_Stranger Hawks");
  const outsider = await addMember(stranger, ["score_handler"]);

  const res = await call("PUT", `/matches/${matchId}/scorers`, generateToken(host.owner), { scorerIds: [String(outsider._id)] });
  assert.equal(res.status, 422, JSON.stringify(res.body));
  assert.equal(res.body.code, "MATCH_SCORER_NOT_MEMBER");
});

test("a guest copy of an opponent is the host's own team, so it makes no visiting club", async () => {
  const host = await makeClub("OPENCODE_TEST_Host Lions");
  const guest = await Team.create({
    name: "OPENCODE_TEST_Guest Side", organizationRef: host.org._id, isGuest: true, isPublic: false,
  });
  const match = await Match.create({
    title: "OPENCODE_TEST_guest fixture",
    matchType: "T20",
    teams: [host.team._id, guest._id],
    organizationRef: host.org._id,
    status: "upcoming",
    innings: [{ team: host.team._id, status: "upcoming" }, { team: guest._id, status: "upcoming" }],
  });
  const candidates = await call("GET", `/matches/${match._id}/scorer-candidates`, generateToken(host.owner));
  assert.equal(candidates.status, 200, JSON.stringify(candidates.body));
  assert.ok(candidates.body.candidates.every((c) => c.club.isHost));
});
