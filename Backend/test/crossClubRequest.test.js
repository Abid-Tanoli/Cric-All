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
import { MAX_PENDING_REQUESTS_PER_CLUB } from "../src/controllers/orgMatchesController.js";
import { __resetMailerForTests } from "../src/utils/mailer.js";
import { generateToken } from "../src/utils/jwt.js";

// QA, 8 Dec 2026, gap 2: a club could not file a standalone match against
// another CricAll club's real team (MATCH_TEAM_NOT_IN_ORG); typing the name
// made a private guest copy instead. Abid's rule (11 Dec): the fixture is a
// request. The asked club's owner or admin accepts or declines it. Until it
// is accepted it is private to the two clubs and cannot be set up or scored;
// declining calls it off.

let mongod;
let server;
let baseUrl;
const mails = [];
const MAIL_KEYS = ["MAIL_DRIVER", "MAIL_HOST", "MAIL_PORT", "MAIL_SECURE", "MAIL_USER", "MAIL_PASS", "MAIL_FROM"];
const savedMailEnv = {};

before(async () => {
  mongod = await startTestDb();
  for (const key of MAIL_KEYS) savedMailEnv[key] = process.env[key];
  Object.assign(process.env, {
    MAIL_DRIVER: "smtp",
    MAIL_HOST: "smtp.example.com",
    MAIL_PORT: "587",
    MAIL_SECURE: "false",
    MAIL_USER: "mail-user",
    MAIL_PASS: "not-a-real-pass",
    MAIL_FROM: "CricAll <no-reply@example.com>",
  });
  __resetMailerForTests(() => ({
    sendMail: async (message) => {
      mails.push(message);
      return { messageId: "fake" };
    },
  }));
  const { default: organizationRoutes } = await import("../src/routes/organizationRoutes.js");
  const { default: matchRoutes } = await import("../src/routes/matchRoutes.js");
  const app = express();
  app.use(express.json());
  app.use("/organizations", organizationRoutes);
  app.use("/matches", matchRoutes);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server?.close(resolve));
  __resetMailerForTests();
  for (const key of MAIL_KEYS) {
    if (savedMailEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedMailEnv[key];
  }
  await stopTestDb(mongod);
});

beforeEach(async () => {
  mails.length = 0;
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
      path: `${url.pathname}${url.search}`,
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
    name: `Request Person ${counter}`,
    email: `request-${counter}-${Math.random().toString(36).slice(2, 8)}@openctest.dev`,
    password: "password-123",
    role: "scorer",
    accountType: "organization_admin",
    emailVerified: true,
  });
}

// Plain names on purpose: test-prefixed names are hidden from every public
// read, the opponent search included.
async function makeClub(name) {
  const owner = await makeUser();
  const res = mockRes();
  await createOrganization(mockReq({ user: owner, principalType: "user", body: { name, orgType: "local_club" } }), res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const org = res.body.organization;
  const team = await Team.findOne({ organizationRef: org._id });
  assert.ok(team, "the club form creates the first team");
  const players = await Player.insertMany(
    Array.from({ length: 11 }, (_, i) => ({ name: `${name} Player ${i + 1}`, team: team._id }))
  );
  team.players = players.map((p) => p._id);
  await team.save();
  return { owner, org, team, players, token: generateToken(owner) };
}

async function addMember(club, roles) {
  const user = await makeUser();
  await Membership.create({ organization: club.org._id, user: user._id, roles, status: "active" });
  return { user, token: generateToken(user) };
}

const orgPath = (club) => `/organizations/${club.org._id}`;

async function requestMatch(host, visit, extra = {}) {
  const res = await call("POST", `${orgPath(host)}/matches`, host.token, {
    teams: [String(host.team._id), String(visit.team._id)],
    venue: "Lyari Ground",
    startAt: new Date(Date.now() + 2 * 86400000).toISOString(),
    ...extra,
  });
  return res;
}

const listOf = async (club, token = club.token) => {
  const res = await call("GET", `${orgPath(club)}/matches`, token);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.items;
};

test("a club finds another club's team by team or club name, never its own team, a guest copy or a hidden team", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  await Team.create({ name: "Tigers Hidden XI", organizationRef: visit.org._id, isPublic: false });
  await Team.create({ name: "Tigers Copy", organizationRef: host.org._id, isGuest: true, isPublic: false });
  const closed = await makeClub("Hawks Club");
  await TeamOrganization.updateOne({ _id: closed.org._id }, { isActive: false });

  const byClub = await call("GET", `${orgPath(host)}/opponent-teams?search=tigers`, host.token);
  assert.equal(byClub.status, 200, JSON.stringify(byClub.body));
  assert.deepEqual(byClub.body.items.map((t) => t.name), [visit.team.name]);
  assert.equal(byClub.body.items[0].club.name, "Tigers Club");
  assert.equal("players" in byClub.body.items[0], false, "the picker gets no roster");

  const own = await call("GET", `${orgPath(host)}/opponent-teams?search=lions`, host.token);
  assert.deepEqual(own.body.items, [], "a club's own team is not an opponent here");
  const inactive = await call("GET", `${orgPath(host)}/opponent-teams?search=hawks`, host.token);
  assert.deepEqual(inactive.body.items, [], "an inactive club cannot be asked");
  const tooShort = await call("GET", `${orgPath(host)}/opponent-teams?search=t`, host.token);
  assert.deepEqual(tooShort.body.items, []);

  const player = await addMember(host, ["player"]);
  const denied = await call("GET", `${orgPath(host)}/opponent-teams?search=tigers`, player.token);
  assert.equal(denied.status, 403);
});

test("a request is private and cannot be set up or scored until the other club accepts", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const visitAdmin = await addMember(visit, ["admin"]);
  await addMember(visit, ["player"]);
  const stranger = await makeClub("Hawks Club");

  const created = await requestMatch(host, visit);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const matchId = String(created.body.match._id);
  assert.equal(created.body.match.request.status, "pending");
  assert.equal(created.body.match.request.club.name, "Tigers Club");

  // The asked club's owner and admin get a notice; nobody else does.
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.deepEqual(mails.map((m) => m.to).sort(), [visit.owner.email, visitAdmin.user.email].sort());
  assert.match(mails[0].subject, /Match request from Lions Club/);
  assert.match(mails[0].text, /accept or decline/);

  // Both clubs see it, marked as a request; the public does not.
  const hostItem = (await listOf(host)).find((m) => String(m._id) === matchId);
  assert.equal(hostItem.isAway, false);
  assert.equal(hostItem.request.status, "pending");
  const awayItem = (await listOf(visit)).find((m) => String(m._id) === matchId);
  assert.equal(awayItem.isAway, true);
  assert.equal(awayItem.host.name, "Lions Club");
  assert.equal(awayItem.request.status, "pending");
  assert.equal((await listOf(stranger)).length, 0);

  const publicList = await call("GET", "/matches");
  assert.equal(JSON.stringify(publicList.body).includes(matchId), false, "not on the public lists");
  const publicDetail = await call("GET", `/matches/${matchId}`);
  assert.equal(publicDetail.status, 404, "the public match page does not exist yet");

  // Nobody sets it up or scores it yet; a stranger still gets the plain refusal.
  const toss = await call("PUT", `/matches/${matchId}/toss`, host.token, { tossWinnerId: String(host.team._id), decision: "bat" });
  assert.equal(toss.status, 409, JSON.stringify(toss.body));
  assert.equal(toss.body.code, "MATCH_REQUEST_PENDING");
  const xi = await call("PUT", `/matches/${matchId}/playing-xi`, visit.token, {
    teamId: String(visit.team._id),
    players: visit.players.map((p) => String(p._id)),
  });
  assert.equal(xi.status, 409);
  assert.equal(xi.body.code, "MATCH_REQUEST_PENDING");
  const strangerToss = await call("PUT", `/matches/${matchId}/toss`, stranger.token, { tossWinnerId: String(host.team._id), decision: "bat" });
  assert.equal(strangerToss.status, 403);
});

test("only the asked club's owner or admin answers, once; accepting opens the match", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const visitPlayer = await addMember(visit, ["player"]);
  const stranger = await makeClub("Hawks Club");
  const created = await requestMatch(host, visit);
  const matchId = String(created.body.match._id);

  const byPlayer = await call("POST", `${orgPath(visit)}/matches/${matchId}/respond`, visitPlayer.token, { decision: "accept" });
  assert.equal(byPlayer.status, 403);
  const byStranger = await call("POST", `${orgPath(stranger)}/matches/${matchId}/respond`, stranger.token, { decision: "accept" });
  assert.equal(byStranger.status, 404, "another club's request does not exist for a stranger");
  const byHost = await call("POST", `${orgPath(host)}/matches/${matchId}/respond`, host.token, { decision: "accept" });
  assert.equal(byHost.status, 404, "the asking club cannot accept for the other club");
  const bad = await call("POST", `${orgPath(visit)}/matches/${matchId}/respond`, visit.token, { decision: "maybe" });
  assert.equal(bad.status, 400);

  const accepted = await call("POST", `${orgPath(visit)}/matches/${matchId}/respond`, visit.token, { decision: "accept" });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
  assert.equal(accepted.body.match.request.status, "accepted");
  assert.equal(accepted.body.match.status, "upcoming");
  const again = await call("POST", `${orgPath(visit)}/matches/${matchId}/respond`, visit.token, { decision: "decline" });
  assert.equal(again.status, 409);
  assert.equal(again.body.code, "MATCH_REQUEST_ANSWERED");

  const audit = await AuditLog.findOne({ action: "match.request_accepted" }).lean();
  assert.ok(audit, "the answer is audited");
  assert.equal(String(audit.organization), String(visit.org._id));

  // Now it is an ordinary club vs club fixture (#148 rules apply).
  const publicDetail = await call("GET", `/matches/${matchId}`);
  assert.equal(publicDetail.status, 200);
  const xi = await call("PUT", `/matches/${matchId}/playing-xi`, visit.token, {
    teamId: String(visit.team._id),
    players: visit.players.map((p) => String(p._id)),
  });
  assert.equal(xi.status, 200, JSON.stringify(xi.body));
  const toss = await call("PUT", `/matches/${matchId}/toss`, host.token, { tossWinnerId: String(host.team._id), decision: "bat" });
  assert.notEqual(toss.status, 409, JSON.stringify(toss.body));
  assert.notEqual(toss.status, 403, JSON.stringify(toss.body));
});

test("declining calls the match off and keeps it private", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const created = await requestMatch(host, visit);
  const matchId = String(created.body.match._id);

  const declined = await call("POST", `${orgPath(visit)}/matches/${matchId}/respond`, visit.token, { decision: "decline" });
  assert.equal(declined.status, 200, JSON.stringify(declined.body));
  assert.equal(declined.body.match.request.status, "declined");
  assert.equal(declined.body.match.status, "abandoned");

  assert.equal((await listOf(visit)).length, 0, "a declined request leaves the asked club's list");
  const hostItem = (await listOf(host)).find((m) => String(m._id) === matchId);
  assert.equal(hostItem.request.status, "declined", "the host sees the answer");
  assert.equal((await call("GET", `/matches/${matchId}`)).status, 404);
  const toss = await call("PUT", `/matches/${matchId}/toss`, host.token, { tossWinnerId: String(host.team._id), decision: "bat" });
  assert.equal(toss.status, 409);
  assert.equal(toss.body.code, "MATCH_REQUEST_DECLINED");
});

test("requests are limited, standalone only, and a called-off request cannot be answered", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");

  const ids = [];
  for (let i = 0; i < MAX_PENDING_REQUESTS_PER_CLUB; i += 1) {
    const res = await requestMatch(host, visit);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    ids.push(String(res.body.match._id));
  }
  const tooMany = await requestMatch(host, visit);
  assert.equal(tooMany.status, 429);
  assert.equal(tooMany.body.code, "MATCH_REQUEST_LIMIT");

  // The host calls one off before it is answered: it leaves the asked club's
  // list, cannot be answered, and frees a place.
  const calledOff = await call("PATCH", `${orgPath(host)}/matches/${ids[0]}`, host.token, { status: "abandoned" });
  assert.equal(calledOff.status, 200, JSON.stringify(calledOff.body));
  assert.equal((await listOf(visit)).some((m) => String(m._id) === ids[0]), false);
  const answer = await call("POST", `${orgPath(visit)}/matches/${ids[0]}/respond`, visit.token, { decision: "accept" });
  assert.equal(answer.status, 409);
  assert.equal(answer.body.code, "MATCH_REQUEST_CALLED_OFF");
  assert.equal((await requestMatch(host, visit)).status, 201);

  // A guest copy and a hidden team are never asked; a private team is refused.
  const hidden = await Team.create({ name: "Tigers Hidden XI", organizationRef: visit.org._id, isPublic: false });
  const refused = await call("POST", `${orgPath(host)}/matches`, host.token, {
    teams: [String(host.team._id), String(hidden._id)],
  });
  assert.equal(refused.status, 422);
  assert.equal(refused.body.code, "MATCH_OPPONENT_NOT_AVAILABLE");

  // Two teams of other clubs is not a fixture of this club.
  const third = await makeClub("Hawks Club");
  const notMine = await call("POST", `${orgPath(host)}/matches`, host.token, {
    teams: [String(third.team._id), String(visit.team._id)],
  });
  assert.equal(notMine.status, 422);
  assert.equal(notMine.body.code, "MATCH_TEAM_NOT_IN_ORG");
});
