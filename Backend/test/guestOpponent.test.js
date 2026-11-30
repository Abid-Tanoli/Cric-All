// A1: a club schedules a match against an opponent that is not on CricAll.
//
// Before this, a standalone fixture needed two teams the club owns, so a club
// with one team (most local clubs) could not create a match at all. Now the
// owner types the opponent's name; a private guest team (isGuest, isPublic:false)
// with 11 placeholder players is created once and re-used. The guest team never
// appears in the team directory, team pages, player lists or rankings, but the
// match itself is public like any other.
import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-not-a-real-one";

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import validate from "../src/middleware/validate.js";
import User from "../src/models/User.js";
import Team from "../src/models/Team.js";
import Player from "../src/models/Player.js";
import Match from "../src/models/Match.js";
import TeamRanking from "../src/models/TeamRanking.js";
import TeamCategory from "../src/models/TeamCategory.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Membership from "../src/models/Membership.js";
import AuditLog from "../src/models/AuditLog.js";
import {
  createOrganization,
  getOrganization,
  getOrganizationTeams,
  getPublicOrganizationBySlug,
} from "../src/controllers/organizationController.js";
import { getOrgOverview } from "../src/controllers/membershipController.js";
import { createOrgMatch, GUEST_PLACEHOLDER_PLAYERS } from "../src/controllers/orgMatchesController.js";
import { getMatches } from "../src/controllers/matchController.js";
import { getTeam, listTeams } from "../src/controllers/teamsController.js";
import { getPlayers } from "../src/controllers/playerController.js";
import { addOrgTeamPlayers } from "../src/controllers/orgTeamsController.js";
import { createOrgMatchSchema } from "../src/validators/matchValidators.js";
import { runPostMatchPipeline } from "../src/services/postMatch.js";
import { getTeamProfile } from "../src/services/teamService.js";
import { clearSitemapCache, publicSitemapEntries } from "../src/services/sitemapService.js";

let mongod;
before(async () => {
  mongod = await startTestDb();
});
after(async () => {
  await stopTestDb(mongod);
});
beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Team.deleteMany({}),
    Player.deleteMany({}),
    Match.deleteMany({}),
    TeamRanking.deleteMany({}),
    TeamOrganization.deleteMany({}),
    Membership.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
  await TeamCategory.seedDefaults();
});

let counter = 0;
async function makeOwner() {
  counter += 1;
  return User.create({
    name: `Guest Owner ${counter}`,
    email: `guest-owner-${counter}-${Math.random().toString(36).slice(2, 8)}@openctest.dev`,
    password: "password-123",
    accountType: "organization_admin",
    emailVerified: true,
  });
}

/** A club with its automatic first team, like a real local club. */
async function makeClub() {
  const owner = await makeOwner();
  const res = mockRes();
  await createOrganization(mockReq({ user: owner, principalType: "user", body: { name: `Guest Club ${counter}` } }), res);
  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const org = await TeamOrganization.findById(res.body.organization._id);
  const own = await Team.findOne({ organizationRef: org._id });
  assert.ok(own, "the club has its first team");
  return { owner, org, own };
}

async function createMatch(club, body) {
  const req = mockReq({
    user: club.owner,
    principalType: "user",
    org: club.org,
    orgAccess: { via: "membership", roles: ["owner"], permissions: [] },
    params: { id: String(club.org._id) },
    body,
  });
  const res = mockRes();
  let passed = false;
  validate(createOrgMatchSchema)(req, res, () => {
    passed = true;
  });
  if (!passed) return res;
  await createOrgMatch(req, res);
  return res;
}

const anon = (extra = {}) => mockReq({ query: {}, params: {}, ...extra });

// ---------------------------------------------------------------------------

test("a one-team club creates a match against an opponent typed by name", async () => {
  const club = await makeClub();
  const res = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "Mohalla Kings" }, matchType: "8 Overs" });

  assert.equal(res.statusCode, 201, JSON.stringify(res.body));
  const match = await Match.findById(res.body.match._id).lean();
  assert.equal(String(match.teams[0]), String(club.own._id));
  assert.match(match.title, /vs Mohalla Kings$/);

  const guest = await Team.findById(match.teams[1]).lean();
  assert.equal(guest.name, "Mohalla Kings");
  assert.equal(guest.isGuest, true);
  assert.equal(guest.isPublic, false);
  assert.equal(String(guest.organizationRef), String(club.org._id));
  assert.equal(guest.players.length, GUEST_PLACEHOLDER_PLAYERS);
  const names = (await Player.find({ team: guest._id }).lean()).map((p) => p.name).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  assert.equal(names[0], "Player 1");
  assert.equal(names.at(-1), `Player ${GUEST_PLACEHOLDER_PLAYERS}`);
  assert.equal(await Player.countDocuments({ team: guest._id, isGuest: true }), GUEST_PLACEHOLDER_PLAYERS);

  const audit = await AuditLog.findOne({ action: "match.created" }).lean();
  assert.equal(audit.metadata.guestOpponent, "Mohalla Kings");
  assert.equal(audit.metadata.guestCreated, true);
});

test("the same opponent name re-uses one guest team, case-insensitively", async () => {
  const club = await makeClub();
  const first = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "Mohalla Kings" } });
  const second = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "  mohalla kings " } });
  assert.equal(first.statusCode, 201);
  assert.equal(second.statusCode, 201, JSON.stringify(second.body));

  assert.equal(await Team.countDocuments({ isGuest: true }), 1);
  assert.equal(await Player.countDocuments({}), GUEST_PLACEHOLDER_PLAYERS, "placeholders are not duplicated");
});

test("an opponent name that is one of the club's own teams is refused", async () => {
  const club = await makeClub();
  const res = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: club.own.name.toUpperCase() } });
  assert.equal(res.statusCode, 409, JSON.stringify(res.body));
  assert.equal(res.body.code, "GUEST_NAME_IS_OWN_TEAM");
  assert.equal(await Team.countDocuments({ isGuest: true }), 0);
});

test("the body must be two teams, or one team plus an opponent name", async () => {
  const club = await makeClub();
  const other = await Team.create({ name: "Second XI", organizationRef: club.org._id });

  const oneTeamOnly = await createMatch(club, { teams: [String(club.own._id)] });
  assert.equal(oneTeamOnly.statusCode, 400);
  const both = await createMatch(club, {
    teams: [String(club.own._id), String(other._id)],
    guestOpponent: { name: "Mohalla Kings" },
  });
  assert.equal(both.statusCode, 400);
  const shortName = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "X" } });
  assert.equal(shortName.statusCode, 400);

  const twoTeams = await createMatch(club, { teams: [String(club.own._id), String(other._id)] });
  assert.equal(twoTeams.statusCode, 201, "the old two-team fixture still works");
});

test("a guest opponent cannot be used for a tournament fixture", async () => {
  const club = await makeClub();
  const res = await createMatch(club, {
    teams: [String(club.own._id)],
    guestOpponent: { name: "Mohalla Kings" },
    tournamentId: "507f1f77bcf86cd799439011",
  });
  assert.equal(res.statusCode, 422, JSON.stringify(res.body));
  assert.equal(res.body.code, "GUEST_NOT_IN_COMPETITION");
});

test("another club's team cannot be passed as 'your team'", async () => {
  const club = await makeClub();
  const stranger = await makeClub();
  const res = await createMatch(club, { teams: [String(stranger.own._id)], guestOpponent: { name: "Mohalla Kings" } });
  assert.equal(res.statusCode, 422, JSON.stringify(res.body));
  assert.equal(await Team.countDocuments({ isGuest: true }), 0);
});

// ---------------------------------------------------------------------------
// Public views
// ---------------------------------------------------------------------------

test("the match is public, but the guest team, its players and its rankings are not", async () => {
  const club = await makeClub();
  const res = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "Mohalla Kings" } });
  const matchId = res.body.match._id;
  const guestId = String((await Match.findById(matchId).lean()).teams[1]);

  // Public match feed lists it.
  const feed = mockRes();
  await getMatches(anon(), feed);
  const listed = (feed.body.matches || feed.body.data || feed.body).map((m) => String(m._id));
  assert.ok(listed.includes(String(matchId)), "the match is in the public feed");

  // Club page and the club team's page list it.
  const page = mockRes();
  await getPublicOrganizationBySlug(anon({ params: { slug: club.org.slug } }), page);
  assert.equal(page.statusCode, 200, JSON.stringify(page.body));
  assert.ok(page.body.upcomingMatches.some((m) => String(m._id) === String(matchId)), "club page shows it");
  assert.ok(!page.body.teams.some((t) => String(t._id) === guestId), "the guest is not one of the club's teams");
  const ownProfile = await getTeamProfile(club.own._id, null);
  assert.ok(ownProfile.upcomingMatches.some((m) => String(m._id) === String(matchId)), "team page shows it");

  // The guest team itself stays private.
  const directory = mockRes();
  await listTeams(anon(), directory);
  const directoryIds = JSON.stringify(directory.body);
  assert.ok(!directoryIds.includes(guestId), "not in the team directory");

  const teamPage = mockRes();
  await getTeam(anon({ params: { id: guestId } }), teamPage);
  assert.equal(teamPage.statusCode, 404, "guest team page is not reachable");

  const players = mockRes();
  await getPlayers(anon(), players);
  assert.ok(!JSON.stringify(players.body).includes("Player 1"), "placeholder players are not listed");
});

test("a real name added to the guest side is a guest player and stays private", async () => {
  const club = await makeClub();
  const res = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "Mohalla Kings" } });
  const guestId = String((await Match.findById(res.body.match._id).lean()).teams[1]);

  const add = mockRes();
  await addOrgTeamPlayers(
    mockReq({
      user: club.owner,
      principalType: "user",
      org: club.org,
      orgAccess: { via: "membership", roles: ["owner"], permissions: [] },
      params: { id: String(club.org._id), teamId: guestId },
      body: { newPlayer: { name: "Zahid Afridi" } },
    }),
    add,
  );
  assert.equal(add.statusCode, 200, JSON.stringify(add.body));
  const added = await Player.findOne({ name: "Zahid Afridi" }).lean();
  assert.equal(added.isGuest, true);
  assert.equal(String(added.team), guestId);

  // A player added to the club's own team is not a guest.
  const own = mockRes();
  await addOrgTeamPlayers(
    mockReq({
      user: club.owner,
      principalType: "user",
      org: club.org,
      orgAccess: { via: "membership", roles: ["owner"], permissions: [] },
      params: { id: String(club.org._id), teamId: String(club.own._id) },
      body: { newPlayer: { name: "Own Player" } },
    }),
    own,
  );
  assert.equal(own.statusCode, 200, JSON.stringify(own.body));
  assert.equal((await Player.findOne({ name: "Own Player" }).lean()).isGuest, false);

  const players = mockRes();
  await getPlayers(anon(), players);
  const listed = JSON.stringify(players.body);
  assert.ok(!listed.includes("Zahid Afridi"), "the guest player is not listed");
  assert.ok(listed.includes("Own Player"), "the club's own player is");
});

test("the owner's own screens never count a guest side as one of the club's teams", async () => {
  const club = await makeClub();
  const res = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "Mohalla Kings" } });
  assert.equal(res.statusCode, 201);
  const guestId = String((await Match.findById(res.body.match._id).lean()).teams[1]);
  const asOwner = (extra) => mockReq({ user: club.owner, principalType: "user", params: { id: String(club.org._id) }, ...extra });

  const overview = mockRes();
  await getOrgOverview(asOwner({ org: club.org, orgAccess: { via: "membership", roles: ["owner"], permissions: [] } }), overview);
  assert.equal(overview.statusCode, 200, JSON.stringify(overview.body));
  assert.equal(overview.body.teamCount, 1, "dashboard counts only the club's own team");

  const profile = mockRes();
  await getOrganization(asOwner(), profile);
  assert.equal(profile.statusCode, 200, JSON.stringify(profile.body));
  assert.deepEqual(profile.body.branches.map((t) => String(t._id)), [String(club.own._id)]);

  const teamsTab = mockRes();
  await getOrganizationTeams(asOwner(), teamsTab);
  assert.equal(teamsTab.statusCode, 200, JSON.stringify(teamsTab.body));
  assert.ok(!JSON.stringify(teamsTab.body).includes(guestId), "profile Teams tab leaves the guest out");
});

test("completing the match ranks the club's team but never the guest", async () => {
  const club = await makeClub();
  const res = await createMatch(club, { teams: [String(club.own._id)], guestOpponent: { name: "Mohalla Kings" } });
  const match = await Match.findById(res.body.match._id);
  const guestId = match.teams[1];
  match.status = "completed";
  match.result = { winner: club.own._id, resultType: "normal" };
  match.innings = [
    { team: club.own._id, runs: 90, wickets: 4, balls: 48 },
    { team: guestId, runs: 70, wickets: 9, balls: 48 },
  ];
  await match.save();

  const outcome = await runPostMatchPipeline(match._id, { reason: "test" });
  assert.equal(outcome.ok, true, outcome.errors.join("; "));
  assert.ok(await TeamRanking.findOne({ team: club.own._id }), "the club's team is ranked");
  assert.equal(await TeamRanking.countDocuments({ team: guestId }), 0, "the guest is never ranked");

  // The scored match is in the sitemap; the guest team's page is not.
  clearSitemapCache();
  const urls = (await publicSitemapEntries()).map((entry) => entry.loc).join("\n");
  assert.ok(urls.includes(`/match/${match._id}`), "the match is listed");
  assert.ok(!urls.includes(String(guestId)), "the guest team is not");
});
