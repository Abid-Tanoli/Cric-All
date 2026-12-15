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
import Tournament from "../src/models/Tournament.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Membership from "../src/models/Membership.js";
import AuditLog from "../src/models/AuditLog.js";
import { createOrganization } from "../src/controllers/organizationController.js";
import { __resetMailerForTests } from "../src/utils/mailer.js";
import { generateToken } from "../src/utils/jwt.js";

// QA, 8 Dec 2026, gap 3: a club tournament needed its full team count (2 for
// a knockout, 3 for a league, 4 for group stage) on the day it was created,
// so a club with one team had to invent a second XI first. Abid's rule (15 Dec
// 2026): a club tournament may start with any number of teams and fill up; the
// minimum applies when fixtures are made (or the tournament goes live). Teams
// stay CricAll teams: the club's own, or another club's by invite.

let mongod;
let server;
let baseUrl;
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
  __resetMailerForTests(() => ({ sendMail: async () => ({ messageId: "fake" }) }));
  const { default: organizationRoutes } = await import("../src/routes/organizationRoutes.js");
  const { default: tournamentRoutes } = await import("../src/routes/tournamentRoutes.js");
  const app = express();
  app.use(express.json());
  app.use("/organizations", organizationRoutes);
  app.use("/tournaments", tournamentRoutes);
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
  await Promise.all([
    User.deleteMany({}),
    Team.deleteMany({}),
    Player.deleteMany({}),
    Match.deleteMany({}),
    Tournament.deleteMany({}),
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
async function makeClub(name) {
  counter += 1;
  const owner = await User.create({
    name: `Club Owner ${counter}`,
    email: `one-team-${counter}-${Math.random().toString(36).slice(2, 8)}@openctest.dev`,
    password: "password-123",
    role: "scorer",
    accountType: "organization_admin",
    emailVerified: true,
  });
  const res = mockRes();
  await createOrganization(mockReq({ user: owner, principalType: "user", body: { name, orgType: "local_club" } }), res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const org = res.body.organization;
  const team = await Team.findOne({ organizationRef: org._id });
  return { owner, org, team, token: generateToken(owner) };
}

const orgPath = (club) => `/organizations/${club.org._id}`;
const idOf = (value) => String(value?._id || value);

const createCup = (club, teams, extra = {}) =>
  call("POST", `${orgPath(club)}/tournaments`, club.token, {
    name: "Lyari Winter Cup",
    type: "league",
    format: "T20",
    startDate: "2027-01-10",
    endDate: "2027-01-20",
    teams: teams.map(idOf),
    ...extra,
  });

// Straight into the database: the club team form needs team categories,
// which this test database does not seed.
const addOwnTeam = (club, name) =>
  Team.create({ name, shortName: name.slice(0, 3).toUpperCase(), organizationRef: club.org._id, organization: club.org.name });

const fixturePath = (club, cupId) => `${orgPath(club)}/tournaments/${cupId}`;

async function assertNoFixtures(club, cupId, have) {
  for (const [method, path, body] of [
    ["POST", "fixtures/preview", {}],
    ["POST", "fixtures/apply", {}],
    ["POST", "matches", { team1: idOf(club.team), team2: idOf(club.team) }],
  ]) {
    const res = await call(method, `${fixturePath(club, cupId)}/${path}`, club.token, body);
    assert.equal(res.status, 422, `${path}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.code, "TOURNAMENT_NEEDS_TEAMS");
    assert.equal(res.body.have, have);
    assert.match(res.body.message, new RegExp(`league needs at least 3 teams before fixtures can be made\\. It has ${have}\\.`));
  }
  assert.equal(await Match.countDocuments({ tournament: cupId }), 0);
}

test("a one-team club starts a tournament with its own team and fills it up before fixtures", async () => {
  const host = await makeClub("Lyari Lions Club");
  const visit = await makeClub("Malir Tigers Club");

  const created = await createCup(host, [host.team]);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const cupId = created.body.tournament._id;
  assert.deepEqual(created.body.tournament.teams.map(idOf), [idOf(host.team)]);

  // Too few teams: no fixtures yet, whichever way they are asked for.
  await assertNoFixtures(host, cupId, 1);

  // An invite still waiting does not play, so it does not count here.
  const invited = await call("POST", `${fixturePath(host, cupId)}/teams`, host.token, { teamIds: [idOf(visit.team)] });
  assert.equal(invited.status, 200, JSON.stringify(invited.body));
  assert.equal(invited.body.invited.length, 1);
  await assertNoFixtures(host, cupId, 1);

  const accepted = await call("POST", `${orgPath(visit)}/tournament-invites/${cupId}/respond`, visit.token, {
    teamId: idOf(visit.team),
    decision: "accept",
  });
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
  await assertNoFixtures(host, cupId, 2);

  const second = await addOwnTeam(host, "Lyari Lions Second XI");
  const added = await call("POST", `${fixturePath(host, cupId)}/teams`, host.token, { teamIds: [idOf(second)] });
  assert.equal(added.status, 200, JSON.stringify(added.body));

  // Three teams: the league can have fixtures now.
  const preview = await call("POST", `${fixturePath(host, cupId)}/fixtures/preview`, host.token, {});
  assert.equal(preview.status, 200, JSON.stringify(preview.body));
  assert.ok(preview.body.preview.matches.length >= 3, "every pair meets at least once");
  const single = await call("POST", `${fixturePath(host, cupId)}/matches`, host.token, {
    team1: idOf(host.team),
    team2: idOf(visit.team),
  });
  assert.equal(single.status, 201, JSON.stringify(single.body));
});

test("a club tournament may start with no team at all, and every type waits for its minimum", async () => {
  const host = await makeClub("Korangi Stars Club");
  for (const [type, min] of [["knockout", 2], ["group-stage", 4], ["mixed", 4]]) {
    const created = await createCup(host, [], { type, name: `Korangi ${type} Cup` });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const preview = await call("POST", `${fixturePath(host, created.body.tournament._id)}/fixtures/preview`, host.token, {});
    assert.equal(preview.status, 422);
    assert.equal(preview.body.min, min);
    assert.equal(preview.body.have, 0);
  }
});

test("before fixtures a team may leave below the minimum; once fixtures exist the minimum holds again", async () => {
  const host = await makeClub("Saddar Kings Club");
  const second = await addOwnTeam(host, "Saddar Kings Second XI");
  const third = await addOwnTeam(host, "Saddar Kings Third XI");

  const cup = await createCup(host, [host.team, second]);
  assert.equal(cup.status, 201, JSON.stringify(cup.body));
  const cupId = cup.body.tournament._id;
  const left = await call("DELETE", `${fixturePath(host, cupId)}/teams/${idOf(second)}`, host.token);
  assert.equal(left.status, 200, JSON.stringify(left.body));
  assert.deepEqual(left.body.tournament.teams.map(idOf), [idOf(host.team)]);

  // An edit that lists fewer teams than the type needs is fine before fixtures too.
  const edited = await call("PUT", fixturePath(host, cupId), host.token, { teams: [idOf(host.team)], type: "group-stage" });
  assert.equal(edited.status, 200, JSON.stringify(edited.body));

  const full = await createCup(host, [host.team, second, third], { name: "Saddar League" });
  assert.equal(full.status, 201, JSON.stringify(full.body));
  const fullId = full.body.tournament._id;
  const applied = await call("POST", `${fixturePath(host, fullId)}/fixtures/apply`, host.token, {});
  assert.ok([200, 201].includes(applied.status), JSON.stringify(applied.body));
  assert.ok((await Match.countDocuments({ tournament: fullId })) > 0);

  const refused = await call("DELETE", `${fixturePath(host, fullId)}/teams/${idOf(third)}`, host.token);
  assert.equal(refused.status, 400, JSON.stringify(refused.body));
  assert.equal(refused.body.message, "This league has fixtures, so it keeps at least 3 teams. This change would leave 2.");
  const stillThree = await Tournament.findById(fullId).lean();
  assert.equal(stillThree.teams.length, 3);
});

test("a tournament goes live only with its minimum of entered teams", async () => {
  const host = await makeClub("Gulshan Eagles Club");
  const cup = await createCup(host, [host.team]);
  const cupId = cup.body.tournament._id;

  const early = await call("PUT", fixturePath(host, cupId), host.token, { status: "live" });
  assert.equal(early.status, 400, JSON.stringify(early.body));
  assert.equal(early.body.code, "TOURNAMENT_NEEDS_TEAMS");
  assert.match(early.body.message, /before it goes live\. It has 1\./);
  assert.equal((await Tournament.findById(cupId).lean()).status, "upcoming");

  const second = await addOwnTeam(host, "Gulshan Eagles Second XI");
  const third = await addOwnTeam(host, "Gulshan Eagles Third XI");
  const live = await call("PUT", fixturePath(host, cupId), host.token, {
    teams: [idOf(host.team), idOf(second), idOf(third)],
    status: "live",
  });
  assert.equal(live.status, 200, JSON.stringify(live.body));
  assert.equal(live.body.tournament.status, "live");
});

test("a club match filed under a tournament short of teams is refused", async () => {
  const host = await makeClub("Clifton Hawks Club");
  const second = await addOwnTeam(host, "Clifton Hawks Second XI");
  const cup = await createCup(host, [host.team, second]);
  const res = await call("POST", `${orgPath(host)}/matches`, host.token, {
    teams: [idOf(host.team), idOf(second)],
    venue: "Clifton Ground",
    startAt: new Date(Date.now() + 2 * 86400000).toISOString(),
    tournamentId: cup.body.tournament._id,
  });
  assert.equal(res.status, 422, JSON.stringify(res.body));
  assert.equal(res.body.code, "TOURNAMENT_NEEDS_TEAMS");
  assert.equal(await Match.countDocuments({}), 0);
});

test("the platform tournament route keeps the minimum at creation", async () => {
  const host = await makeClub("Defence Royals Club");
  const admin = await User.create({
    name: "Platform Admin",
    email: `platform-${Math.random().toString(36).slice(2, 8)}@openctest.dev`,
    password: "password-123",
    role: "admin",
    emailVerified: true,
  });
  const res = await call("POST", "/tournaments", generateToken(admin), {
    name: "Platform Cup",
    type: "league",
    startDate: "2027-01-10",
    endDate: "2027-01-20",
    teams: [idOf(host.team)],
  });
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.match(res.body.message, /at least 3 teams/);
});
