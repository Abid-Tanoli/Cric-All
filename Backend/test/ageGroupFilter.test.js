import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-not-a-real-one";
process.env.FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

import Team from "../src/models/Team.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Match from "../src/models/Match.js";
import Tournament from "../src/models/Tournament.js";
import Event from "../src/models/Event.js";
import { getMatches } from "../src/controllers/matchController.js";
import { listTeams } from "../src/controllers/teamsController.js";
import { getTournaments } from "../src/controllers/TournamentController.js";
import { getEvents } from "../src/controllers/eventController.js";
import { InvalidAgeGroupFilterError, parseAgeGroupFilter } from "../src/services/ageGroupFilterService.js";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";

// T8.3 / docs/product/10-LOCAL-BROWSE.md §2: the public match list filters by
// age group, from the match itself or from its teams.

let mongod;

before(async () => {
  mongod = await startTestDb();
  await Promise.all([Team.init(), TeamOrganization.init()]);
});

after(async () => {
  await stopTestDb(mongod);
});

beforeEach(async () => {
  await Promise.all([Team.deleteMany({}), TeamOrganization.deleteMany({}), Match.deleteMany({}), Tournament.deleteMany({})]);
});

const titles = async (query) => {
  const res = mockRes();
  await getMatches(mockReq({ query }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return res.body.map((match) => match.title).sort();
};

async function fixtures() {
  const school = await TeamOrganization.create({ name: "Age School", orgType: "school", type: "school" });
  const club = await TeamOrganization.create({ name: "Age Club", orgType: "local_club", type: "club" });
  const [u15a, u15b, u19, openA, openB] = await Team.create([
    { name: "School U15 A", ageGroup: "U-15", organizationRef: school._id },
    { name: "School U15 B", ageGroup: "U-15", organizationRef: school._id },
    { name: "Club U19", ageGroup: "U-19", organizationRef: club._id },
    { name: "Club First XI", organizationRef: club._id },
    { name: "Club Second XI", organizationRef: club._id },
  ]);
  const day = new Date();
  await Match.create([
    // The match keeps the default "Open"; its teams say U-15.
    { title: "U15 by teams", startAt: day, teams: [u15a._id, u15b._id] },
    // The match says U-19 although one team was left Open.
    { title: "U19 by match", startAt: day, ageGroup: "U-19", teams: [u19._id, openA._id] },
    { title: "Open match", startAt: day, teams: [openA._id, openB._id] },
    // One youth team is enough to leave "Open".
    { title: "Mixed U19 v Open", startAt: day, teams: [u19._id, openB._id] },
  ]);
}

test("ageGroup parsing accepts the stored values, a comma list and loose spellings", () => {
  assert.deepEqual(parseAgeGroupFilter(undefined), []);
  assert.deepEqual(parseAgeGroupFilter(""), []);
  assert.deepEqual(parseAgeGroupFilter("all"), []);
  assert.deepEqual(parseAgeGroupFilter("U-15"), ["U-15"]);
  assert.deepEqual(parseAgeGroupFilter("u15, U-19,open"), ["U-15", "U-19", "Open"]);
  assert.deepEqual(parseAgeGroupFilter("U-15,u-15"), ["U-15"]);
  assert.throws(() => parseAgeGroupFilter("U-21"), InvalidAgeGroupFilterError);
  assert.throws(() => parseAgeGroupFilter("U-15,"), InvalidAgeGroupFilterError);
  assert.throws(() => parseAgeGroupFilter("senior"), InvalidAgeGroupFilterError);
  // Express turns ?ageGroup[$ne]=x and repeated keys into objects and arrays.
  assert.throws(() => parseAgeGroupFilter({ $ne: "Open" }), InvalidAgeGroupFilterError);
  assert.throws(() => parseAgeGroupFilter(["U-15", "U-19"]), InvalidAgeGroupFilterError);
});

test("a youth age group matches the match's own age group or one of its teams'", async () => {
  await fixtures();
  assert.deepEqual(await titles({ ageGroup: "U-15" }), ["U15 by teams"]);
  assert.deepEqual(await titles({ ageGroup: "U-19" }), ["Mixed U19 v Open", "U19 by match"]);
  assert.deepEqual(await titles({ ageGroup: "U-15,U-19" }), ["Mixed U19 v Open", "U15 by teams", "U19 by match"]);
  assert.deepEqual(await titles({ ageGroup: "U-10" }), []);
});

test("Open leaves out every match with a youth age group or a youth team", async () => {
  await fixtures();
  assert.deepEqual(await titles({ ageGroup: "Open" }), ["Open match"]);
  assert.deepEqual(await titles({ ageGroup: "Open,U-15" }), ["Open match", "U15 by teams"]);
});

test("no ageGroup (or all) lists every match, and it combines with orgType", async () => {
  await fixtures();
  const every = ["Mixed U19 v Open", "Open match", "U15 by teams", "U19 by match"];
  assert.deepEqual(await titles({}), every);
  assert.deepEqual(await titles({ ageGroup: "all" }), every);
  assert.deepEqual(await titles({ ageGroup: "U-19", orgType: "local_club" }), ["Mixed U19 v Open", "U19 by match"]);
  assert.deepEqual(await titles({ ageGroup: "U-15", orgType: "local_club" }), []);
});

test("an unknown age group is a 400 with its own code", async () => {
  const res = mockRes();
  await getMatches(mockReq({ query: { ageGroup: "U-21" } }), res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.code, "AGE_GROUP_FILTER_INVALID");
});

test("the public list carries the match number for the Matches page", async () => {
  await Match.create({ title: "Numbered", startAt: new Date(), matchNumber: 7 });
  const res = mockRes();
  await getMatches(mockReq({ query: {} }), res);
  assert.equal(res.body[0].matchNumber, 7);
});

// Teams and events filter on their own age group; a tournament is in an age
// group when one of its teams or matches is.

const listNames = async (controller, query, pick = (body) => body) => {
  const res = mockRes();
  await controller(mockReq({ query }), res);
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  return pick(res.body).map((row) => row.name).sort();
};

test("teams filter by their own age group; Open includes teams saved without one", async () => {
  await fixtures();
  await Team.collection.insertOne({ name: "Old Team", organizationRef: (await TeamOrganization.findOne({ name: "Age Club" }))._id, isActive: true });
  const names = (query) => listNames(listTeams, { scope: "organization", ...query });
  assert.deepEqual(await names({ ageGroup: "U-15" }), ["School U15 A", "School U15 B"]);
  assert.deepEqual(await names({ ageGroup: "U-19,U-15" }), ["Club U19", "School U15 A", "School U15 B"]);
  assert.deepEqual(await names({ ageGroup: "Open" }), ["Club First XI", "Club Second XI", "Old Team"]);
  assert.deepEqual(await names({ ageGroup: "U-19", orgType: "school" }), []);
  assert.equal((await names({})).length, 6);
  const bad = mockRes();
  await listTeams(mockReq({ query: { ageGroup: "U-21" } }), bad);
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.body.code, "AGE_GROUP_FILTER_INVALID");
});

test("tournaments are in an age group through their teams or their matches", async () => {
  await fixtures();
  const team = (name) => Team.findOne({ name }).then((doc) => doc._id);
  const [u15a, u15b, openA, openB] = await Promise.all(["School U15 A", "School U15 B", "Club First XI", "Club Second XI"].map(team));
  const day = new Date();
  const [, matchCup] = await Tournament.create([
    { name: "U15 League", startDate: day, endDate: day, teams: [u15a, u15b] },
    { name: "Cup with a U17 match", startDate: day, endDate: day, teams: [openA, openB] },
    { name: "Open Cup", startDate: day, endDate: day, teams: [openA, openB] },
    { name: "Empty Cup", startDate: day, endDate: day },
  ]);
  await Match.create({ title: "Labelled U17", startAt: day, ageGroup: "U-17", tournament: matchCup._id, teams: [openA, openB] });

  const names = (query) => listNames(getTournaments, query);
  assert.deepEqual(await names({ ageGroup: "U-15" }), ["U15 League"]);
  assert.deepEqual(await names({ ageGroup: "U-17" }), ["Cup with a U17 match"]);
  assert.deepEqual(await names({ ageGroup: "Open" }), ["Empty Cup", "Open Cup"]);
  assert.deepEqual(await names({ ageGroup: "Open,U-15" }), ["Empty Cup", "Open Cup", "U15 League"]);
  assert.equal((await names({})).length, 4);
  const bad = mockRes();
  await getTournaments(mockReq({ query: { ageGroup: "senior" } }), bad);
  assert.equal(bad.statusCode, 400);
});

test("events filter by their own age group with the same parsing", async () => {
  const day = new Date();
  await Event.deleteMany({});
  await Event.create([
    { name: "U19 Event", eventType: "series", ageGroup: "U-19", startDate: day, endDate: day },
    { name: "Open Event", eventType: "series", startDate: day, endDate: day },
  ]);
  const names = (query) => listNames(getEvents, query);
  assert.deepEqual(await names({ ageGroup: "u19" }), ["U19 Event"]);
  assert.deepEqual(await names({ ageGroup: "Open" }), ["Open Event"]);
  assert.deepEqual(await names({}), ["Open Event", "U19 Event"]);
  const bad = mockRes();
  await getEvents(mockReq({ query: { ageGroup: { $ne: "Open" } } }), bad);
  assert.equal(bad.statusCode, 400);
});
