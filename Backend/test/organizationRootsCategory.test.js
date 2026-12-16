// GET /api/organizations/roots?category=...
//
// The Admin team form used to ask for `?category=undefined` when a team's main
// organization had no category. The controller passed that string to
// TeamCategory as an _id, Mongoose threw a CastError and the API answered 500.
// A category the server cannot use is the caller's mistake, so it is a 400;
// an unknown category no longer falls back to every root organization.
import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-not-a-real-one";

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import TeamCategory from "../src/models/TeamCategory.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import { getRootOrganizations } from "../src/controllers/organizationController.js";

let mongod;
let school;
let college;

before(async () => {
  mongod = await startTestDb();
});

after(async () => {
  await stopTestDb(mongod);
});

beforeEach(async () => {
  await Promise.all([TeamCategory.deleteMany({}), TeamOrganization.deleteMany({})]);
  school = await TeamCategory.create({ name: "School", slug: "school" });
  college = await TeamCategory.create({ name: "College", slug: "college" });
  await TeamOrganization.create([
    { name: "Beaconhouse", slug: "beaconhouse", category: school._id, isActive: true },
    { name: "City School", slug: "city-school", category: school._id, isActive: true },
    { name: "Govt College", slug: "govt-college", category: college._id, isActive: true },
    { name: "Loose Club", slug: "loose-club", isActive: true },
  ]);
});

async function roots(query) {
  const res = mockRes();
  await getRootOrganizations(mockReq({ query }), res);
  return res;
}

const names = (res) => res.body.map((org) => org.name);

test("a category id, slug or name filters the root organizations", async () => {
  for (const category of [String(school._id), "school", "School"]) {
    const res = await roots({ category });
    assert.equal(res.statusCode, 200, `${category}: ${JSON.stringify(res.body)}`);
    assert.deepEqual(names(res), ["Beaconhouse", "City School"], category);
  }
});

test("no category, or an empty one, lists every root organization", async () => {
  for (const query of [{}, { category: "" }]) {
    const res = await roots(query);
    assert.equal(res.statusCode, 200, JSON.stringify(res.body));
    assert.deepEqual(names(res), ["Beaconhouse", "City School", "Govt College", "Loose Club"]);
  }
});

test("category=undefined is a 400, not a 500", async () => {
  for (const category of ["undefined", "null"]) {
    const res = await roots({ category });
    assert.equal(res.statusCode, 400, `${category}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.code, "UNKNOWN_CATEGORY");
  }
});

test("an unknown category is a 400 and does not list every organization", async () => {
  for (const category of ["cricket-academies", "507f1f77bcf86cd799439011"]) {
    const res = await roots({ category });
    assert.equal(res.statusCode, 400, `${category}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.code, "UNKNOWN_CATEGORY");
    assert.ok(!Array.isArray(res.body), category);
  }
});

test("a repeated or oversized category is a 400", async () => {
  for (const category of [["school", "college"], "x".repeat(101)]) {
    const res = await roots({ category });
    assert.equal(res.statusCode, 400, JSON.stringify(res.body));
    assert.equal(res.body.code, "INVALID_CATEGORY");
  }
});
