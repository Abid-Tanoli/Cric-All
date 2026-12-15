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
import Series from "../src/models/Series.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Membership from "../src/models/Membership.js";
import AuditLog from "../src/models/AuditLog.js";
import { createOrganization } from "../src/controllers/organizationController.js";
import { MAX_PENDING_INVITES_PER_CLUB } from "../src/services/tournamentInvites.js";
import { __resetMailerForTests } from "../src/utils/mailer.js";
import { generateToken } from "../src/utils/jwt.js";

// QA, 8 Dec 2026, gap 6: a club could put any team on CricAll into its
// tournament, another club's included, without asking. Abid's rule (11 Dec,
// the same as for match requests): another club's team is invited, and joins
// only when that club's owner or admin accepts. Until then it is not in the
// tournament: no fixture, no points row, not on any public page.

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
  mails.length = 0;
  await Promise.all([
    User.deleteMany({}),
    Team.deleteMany({}),
    Player.deleteMany({}),
    Match.deleteMany({}),
    Tournament.deleteMany({}),
    Series.deleteMany({}),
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
    name: `Invite Person ${counter}`,
    email: `invite-${counter}-${Math.random().toString(36).slice(2, 8)}@openctest.dev`,
    password: "password-123",
    role: "scorer",
    accountType: "organization_admin",
    emailVerified: true,
  });
}

// Plain names on purpose: test-prefixed names are hidden from public reads.
async function makeClub(name) {
  const owner = await makeUser();
  const res = mockRes();
  await createOrganization(mockReq({ user: owner, principalType: "user", body: { name, orgType: "local_club" } }), res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const org = res.body.organization;
  const team = await Team.findOne({ organizationRef: org._id });
  assert.ok(team, "the club form creates the first team");
  return { owner, org, team, token: generateToken(owner) };
}

async function addMember(club, roles) {
  const user = await makeUser();
  await Membership.create({ organization: club.org._id, user: user._id, roles, status: "active" });
  return { user, token: generateToken(user) };
}

const orgPath = (club) => `/organizations/${club.org._id}`;
const ids = (list) => (list || []).map((entry) => String(entry?._id || entry));
let cupNumber = 0;

async function createCup(host, teams, extra = {}) {
  cupNumber += 1;
  return call("POST", `${orgPath(host)}/tournaments`, host.token, {
    name: `Karachi Winter Cup ${cupNumber}`,
    type: "knockout",
    format: "T20",
    startDate: new Date(Date.now() + 3 * 86400000).toISOString(),
    endDate: new Date(Date.now() + 6 * 86400000).toISOString(),
    venue: "Kokan Ground",
    teams: teams.map((team) => String(team._id)),
    ...extra,
  });
}

const stored = (id) => Tournament.findById(id).select("+teamInvites").lean();

const answer = (club, tournamentId, team, decision, token = club.token) =>
  call("POST", `${orgPath(club)}/tournament-invites/${tournamentId}/respond`, token, {
    teamId: String(team._id),
    decision,
  });

const received = async (club, token = club.token) => {
  const res = await call("GET", `${orgPath(club)}/tournament-invites`, token);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.items;
};

test("another club's team is only invited: it waits outside the tournament and only that club's owners and admins are told", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const visitAdmin = await addMember(visit, ["admin"]);
  const visitPlayer = await addMember(visit, ["player"]);
  await addMember(host, ["admin"]);

  const created = await createCup(host, [host.team, visit.team]);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const cupId = created.body.tournament._id;
  assert.deepEqual(ids(created.body.tournament.teams), [String(host.team._id)]);
  assert.deepEqual(created.body.invited.map((entry) => String(entry.team._id)), [String(visit.team._id)]);
  assert.equal(created.body.invited[0].club.name, "Tigers Club");

  const doc = await stored(cupId);
  assert.deepEqual(ids(doc.teams), [String(host.team._id)]);
  assert.deepEqual(doc.pointsTable.map((row) => String(row.team)), [String(host.team._id)]);
  assert.equal(doc.teamInvites.length, 1);
  assert.equal(doc.teamInvites[0].status, "pending");
  assert.equal(String(doc.teamInvites[0].organization), String(visit.org._id));
  assert.equal(String(doc.teamInvites[0].requestedBy), String(host.owner._id));

  await new Promise((resolve) => setTimeout(resolve, 50));
  const told = mails.map((mail) => mail.to).sort();
  assert.deepEqual(told, [visit.owner.email, visitAdmin.user.email].sort());
  assert.match(mails[0].subject, /Tournament invite from Lions Club/);
  assert.match(mails[0].text, /s=matches&sub=tournaments/);

  // Nothing public carries the invite.
  const publicDetail = await call("GET", `/tournaments/${cupId}`);
  assert.equal(publicDetail.status, 200, JSON.stringify(publicDetail.body));
  const publicTournament = publicDetail.body.tournament || publicDetail.body;
  assert.deepEqual(ids(publicTournament.teams), [String(host.team._id)]);
  assert.equal(publicTournament.teamInvites, undefined);
  const publicList = await call("GET", "/tournaments");
  assert.equal(publicList.status, 200);
  const listed = (Array.isArray(publicList.body) ? publicList.body : publicList.body.items || []).find(
    (item) => String(item._id) === String(cupId),
  );
  assert.ok(listed, "the tournament itself is public");
  assert.equal(listed.teamInvites, undefined);
  assert.ok(!JSON.stringify(publicList.body).includes(String(visit.team._id)));

  // The host sees whom it invited; the invited club sees the invite.
  const hostView = await call("GET", `${orgPath(host)}/tournaments/${cupId}/invites`, host.token);
  assert.equal(hostView.status, 200, JSON.stringify(hostView.body));
  assert.deepEqual(
    hostView.body.items.map((item) => [item.team.name, item.club.name, item.status]),
    [["Tigers Club", "Tigers Club", "pending"]],
  );
  const inbox = await received(visit, visitPlayer.token);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].status, "pending");
  assert.equal(inbox[0].host.name, "Lions Club");
  assert.equal(inbox[0].tournament.name, created.body.tournament.name);
  assert.equal(String(inbox[0].team._id), String(visit.team._id));
  assert.deepEqual(await received(host), []);

  // A player of the invited club may read but not answer; the host cannot fix
  // a match against the waiting team (even once it has enough teams of its
  // own for fixtures, QA gap 3).
  const byPlayer = await answer(visit, cupId, visit.team, "accept", visitPlayer.token);
  assert.equal(byPlayer.status, 403);
  const second = await Team.create({ name: "Lions Second XI", organizationRef: host.org._id });
  const entered = await call("POST", `${orgPath(host)}/tournaments/${cupId}/teams`, host.token, { teamIds: [String(second._id)] });
  assert.equal(entered.status, 200, JSON.stringify(entered.body));
  const fixture = await call("POST", `${orgPath(host)}/matches`, host.token, {
    teams: [String(host.team._id), String(visit.team._id)],
    tournamentId: cupId,
  });
  assert.equal(fixture.status, 422);
  assert.equal(fixture.body.code, "TOURNAMENT_TEAM_NOT_REGISTERED");
});

test("the invited club accepts once: its team is entered with a points row and can be scheduled", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const stranger = await makeClub("Hawks Club");
  const created = await createCup(host, [host.team, visit.team]);
  const cupId = created.body.tournament._id;

  assert.equal((await answer(host, cupId, visit.team, "accept")).status, 404, "the host cannot answer for the other club");
  assert.equal((await answer(stranger, cupId, visit.team, "accept")).status, 404);
  assert.equal((await answer(visit, cupId, visit.team, "maybe")).status, 400);
  assert.equal((await answer(visit, cupId, host.team, "accept")).status, 404, "only the invited team can be answered");

  const accepted = await answer(visit, cupId, visit.team, "accept");
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
  assert.equal(accepted.body.invite.status, "accepted");
  const again = await answer(visit, cupId, visit.team, "decline");
  assert.equal(again.status, 409);
  assert.equal(again.body.code, "TOURNAMENT_INVITE_ANSWERED");

  const doc = await stored(cupId);
  assert.deepEqual(ids(doc.teams).sort(), [String(host.team._id), String(visit.team._id)].sort());
  assert.deepEqual(
    doc.pointsTable.map((row) => String(row.team)).sort(),
    [String(host.team._id), String(visit.team._id)].sort(),
  );
  assert.equal(doc.teamInvites[0].status, "accepted");
  assert.equal(String(doc.teamInvites[0].respondedBy), String(visit.owner._id));
  const audit = await AuditLog.findOne({ action: "tournament.invite_accepted" }).lean();
  assert.ok(audit, "the answer is audited");
  assert.equal(String(audit.organization), String(visit.org._id));

  const fixture = await call("POST", `${orgPath(host)}/matches`, host.token, {
    teams: [String(host.team._id), String(visit.team._id)],
    tournamentId: cupId,
  });
  assert.equal(fixture.status, 201, JSON.stringify(fixture.body));

  const inbox = await received(visit);
  assert.deepEqual(inbox.map((item) => item.status), ["accepted"]);
  const publicDetail = await call("GET", `/tournaments/${cupId}`);
  const publicTournament = publicDetail.body.tournament || publicDetail.body;
  assert.ok(ids(publicTournament.teams).includes(String(visit.team._id)));
});

test("declining leaves the tournament as it was, the host sees it, and the team can be asked again", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const second = await Team.create({ name: "Lions Second XI", organizationRef: host.org._id });
  const created = await createCup(host, [host.team, second, visit.team]);
  const cupId = created.body.tournament._id;

  const declined = await answer(visit, cupId, visit.team, "decline");
  assert.equal(declined.status, 200, JSON.stringify(declined.body));
  const doc = await stored(cupId);
  assert.deepEqual(ids(doc.teams).sort(), [String(host.team._id), String(second._id)].sort());
  assert.equal(doc.pointsTable.length, 2);
  assert.equal(doc.teamInvites[0].status, "declined");
  assert.ok(await AuditLog.findOne({ action: "tournament.invite_declined" }).lean());

  const hostView = await call("GET", `${orgPath(host)}/tournaments/${cupId}/invites`, host.token);
  assert.deepEqual(hostView.body.items.map((item) => item.status), ["declined"]);
  assert.deepEqual(await received(visit), [], "a declined invite leaves the club's list");

  const askAgain = await call("POST", `${orgPath(host)}/tournaments/${cupId}/teams`, host.token, {
    teamIds: [String(visit.team._id)],
  });
  assert.equal(askAgain.status, 200, JSON.stringify(askAgain.body));
  assert.equal(askAgain.body.invited.length, 1);
  const after = await stored(cupId);
  assert.equal(after.teamInvites.length, 1, "one team never has two invite rows");
  assert.equal(after.teamInvites[0].status, "pending");
  assert.equal((await received(visit)).length, 1);
});

test("the host can withdraw a waiting invite, and taking an entered team out closes its invite", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const second = await Team.create({ name: "Lions Second XI", organizationRef: host.org._id });
  const created = await createCup(host, [host.team, second, visit.team]);
  const cupId = created.body.tournament._id;

  const withdrawn = await call("DELETE", `${orgPath(host)}/tournaments/${cupId}/teams/${visit.team._id}`, host.token);
  assert.equal(withdrawn.status, 200, JSON.stringify(withdrawn.body));
  assert.equal(withdrawn.body.withdrawn, true);
  assert.deepEqual(await received(visit), []);
  const late = await answer(visit, cupId, visit.team, "accept");
  assert.equal(late.status, 409);
  assert.equal(late.body.code, "TOURNAMENT_INVITE_WITHDRAWN");
  const hostView = await call("GET", `${orgPath(host)}/tournaments/${cupId}/invites`, host.token);
  assert.deepEqual(hostView.body.items, []);

  // Invited again and accepted, then taken out by the host.
  await call("POST", `${orgPath(host)}/tournaments/${cupId}/teams`, host.token, { teamIds: [String(visit.team._id)] });
  assert.equal((await answer(visit, cupId, visit.team, "accept")).status, 200);
  const removed = await call("DELETE", `${orgPath(host)}/tournaments/${cupId}/teams/${visit.team._id}`, host.token);
  assert.equal(removed.status, 200, JSON.stringify(removed.body));
  const doc = await stored(cupId);
  assert.ok(!ids(doc.teams).includes(String(visit.team._id)));
  assert.equal(doc.teamInvites[0].status, "withdrawn");
  assert.deepEqual(await received(visit), [], "the club no longer lists a tournament it was taken out of");

  // Editing the team list works the same way.
  await call("POST", `${orgPath(host)}/tournaments/${cupId}/teams`, host.token, { teamIds: [String(visit.team._id)] });
  assert.equal((await answer(visit, cupId, visit.team, "accept")).status, 200);
  const edited = await call("PUT", `${orgPath(host)}/tournaments/${cupId}`, host.token, {
    teams: [String(host.team._id), String(second._id)],
  });
  assert.equal(edited.status, 200, JSON.stringify(edited.body));
  assert.equal((await stored(cupId)).teamInvites[0].status, "withdrawn");

  // A pending invite is not dropped by an edit that does not list it, and it
  // counts toward the minimum.
  await call("POST", `${orgPath(host)}/tournaments/${cupId}/teams`, host.token, { teamIds: [String(visit.team._id)] });
  const toLeague = await call("PUT", `${orgPath(host)}/tournaments/${cupId}`, host.token, {
    type: "league",
    teams: [String(host.team._id), String(second._id)],
  });
  assert.equal(toLeague.status, 200, JSON.stringify(toLeague.body));
  assert.equal((await stored(cupId)).teamInvites[0].status, "pending");
});

test("only public teams of active clubs can be invited, at most a few at a time, and a series stays between own teams", async () => {
  const host = await makeClub("Lions Club");
  const visit = await makeClub("Tigers Club");
  const closed = await makeClub("Hawks Club");
  await TeamOrganization.updateOne({ _id: closed.org._id }, { isActive: false });
  const hidden = await Team.create({ name: "Tigers Hidden XI", organizationRef: visit.org._id, isPublic: false });
  const guest = await Team.create({ name: "Tigers Guest Copy", organizationRef: visit.org._id, isGuest: true, isPublic: false });
  const clubless = await Team.create({ name: "Mohalla Kings" });
  // Abid, 15 Dec 2026: a tournament takes CricAll teams only, so not even the
  // host's own guest side (an opponent typed by name) is entered.
  const ownGuest = await Team.create({ name: "Lyari Mohalla XI", organizationRef: host.org._id, isGuest: true, isPublic: false });

  for (const team of [hidden, guest, clubless, closed.team, ownGuest]) {
    const res = await createCup(host, [host.team, team]);
    assert.equal(res.status, 422, `${team.name}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.code, "TOURNAMENT_TEAM_NOT_AVAILABLE");
  }
  const missing = await createCup(host, [host.team, { _id: "6b1beb06cb3449c1c08b2999" }]);
  assert.equal(missing.status, 400);
  const twice = await createCup(host, [host.team, host.team]);
  assert.equal(twice.status, 400);

  assert.equal(await Tournament.countDocuments({}), 0, "a refused tournament is not saved");
  assert.equal(mails.length, 0, "nobody is told about a refused tournament");

  for (let i = 0; i < MAX_PENDING_INVITES_PER_CLUB; i += 1) {
    assert.equal((await createCup(host, [host.team, visit.team])).status, 201);
  }
  const tooMany = await createCup(host, [host.team, visit.team]);
  assert.equal(tooMany.status, 429);
  assert.equal(tooMany.body.code, "TOURNAMENT_INVITE_LIMIT");

  // Series: own teams only. Another club is asked through a match request.
  const second = await Team.create({ name: "Lions Second XI", organizationRef: host.org._id });
  const mixed = await call("POST", `${orgPath(host)}/series`, host.token, {
    name: "Lyari Derby",
    teams: [String(host.team._id), String(visit.team._id)],
  });
  assert.equal(mixed.status, 422, JSON.stringify(mixed.body));
  assert.equal(mixed.body.code, "SERIES_TEAM_NOT_IN_ORG");
  const own = await call("POST", `${orgPath(host)}/series`, host.token, {
    name: "Lions Trial Series",
    teams: [String(host.team._id), String(second._id)],
  });
  assert.equal(own.status, 201, JSON.stringify(own.body));
  const sneak = await call("PUT", `${orgPath(host)}/series/${own.body._id}`, host.token, {
    teams: [String(host.team._id), String(visit.team._id)],
  });
  assert.equal(sneak.status, 422);
  assert.equal(sneak.body.code, "SERIES_TEAM_NOT_IN_ORG");
});
