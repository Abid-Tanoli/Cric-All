import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";

// Same in-process setup as oct11HttpRoutes.test.js: VERCEL=1 builds the app
// without binding PORT, and the empty MONGO_URL keeps dotenv from pointing the
// app at the developer's real database. startTestDb() owns the connection.
process.env.VERCEL = "1";
process.env.MONGO_URL = "";
delete process.env.MONGODB_URI;
delete process.env.MONGO_URI;
process.env.JWT_SECRET = process.env.JWT_SECRET || "org-create-account-types-secret";
process.env.LOG_REQUESTS = "false";
// The verified-email rule must stay in force for this route.
process.env.REQUIRE_VERIFIED_ACCOUNT = "true";

import { startTestDb, stopTestDb } from "./helpers/testDb.js";
import Admin from "../src/models/Admin.js";
import User from "../src/models/User.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Membership from "../src/models/Membership.js";
import AuditLog from "../src/models/AuditLog.js";

// POST /api/organizations through the real middleware stack, once per account
// type. Before this fix only `organization_admin` accounts (and platform
// admins) got past requireOrgAdminType; a person who picked "Player" at sign-up,
// or joined with Google (`viewer`), hit 403 ORG_ADMIN_REQUIRED with no way on.

let mongod;
let server;
let base;
let counter = 0;

async function makeUser(overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `Create Club ${counter}`,
    email: `create-club-${counter}-${Date.now()}@example.com`,
    role: "viewer",
    accountType: "player",
    emailVerified: true,
    tokenVersion: 0,
    ...overrides,
  });
  const token = jwt.sign({ id: String(user._id), tv: 0 }, process.env.JWT_SECRET);
  return { user, token };
}

async function makePlatformAdminToken() {
  counter += 1;
  const admin = await Admin.create({
    name: `Platform Admin ${counter}`,
    email: `platform-admin-${counter}-${Date.now()}@example.com`,
    password: "a-password-hash-that-is-never-compared",
    role: "superadmin",
  });
  return jwt.sign({ id: String(admin._id) }, process.env.JWT_SECRET);
}

async function createClub(token, body = {}) {
  counter += 1;
  const res = await fetch(`${base}/api/organizations`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      name: `Korangi Club ${counter}`,
      orgType: "local_club",
      createDefaultTeam: false,
      ...body,
    }),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    // status is what matters when there is no JSON body
  }
  return { status: res.status, body: json };
}

async function assertOwner(orgId, userId) {
  const org = await TeamOrganization.findById(orgId).lean();
  assert.ok(org, "organization was created");
  assert.equal(String(org.owner), String(userId), "creator is the owner");
  const membership = await Membership.findOne({ organization: orgId, user: userId }).lean();
  assert.ok(membership, "owner Membership row exists");
  assert.deepEqual(membership.roles, ["owner"]);
  assert.equal(membership.status, "active");
}

before(async () => {
  mongod = await startTestDb();
  const { default: app } = await import("../src/index.js");
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => {
    server?.closeAllConnections?.();
    server?.close(resolve);
  });
  await stopTestDb(mongod);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Admin.deleteMany({}),
    TeamOrganization.deleteMany({}),
    Membership.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
});

test("organization_admin: creates a club and keeps its account type", async () => {
  const { user, token } = await makeUser({ accountType: "organization_admin", role: "scorer" });

  const res = await createClub(token);

  assert.equal(res.status, 201, JSON.stringify(res.body));
  await assertOwner(res.body.organization._id, user._id);
  assert.equal(res.body.accountType, "organization_admin");
  const fresh = await User.findById(user._id).lean();
  assert.equal(fresh.accountType, "organization_admin");
  assert.equal(fresh.role, "scorer");
  assert.equal(await AuditLog.countDocuments({ action: "user.account_type_changed" }), 0);
});

for (const accountType of ["player", "viewer", "handler"]) {
  test(`${accountType}: a verified account creates its first club and becomes organization_admin`, async () => {
    const role = accountType === "handler" ? "scorer" : "viewer";
    const { user, token } = await makeUser({ accountType, role });

    const res = await createClub(token);

    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.notEqual(res.body.code, "ORG_ADMIN_REQUIRED");
    await assertOwner(res.body.organization._id, user._id);
    assert.equal(res.body.accountType, "organization_admin", "response tells the app the new type");

    const fresh = await User.findById(user._id).lean();
    assert.equal(fresh.accountType, "organization_admin");
    // Only the account type moves. The platform role decides Admin-app sign-in,
    // so it must never be raised by a self-service action.
    assert.equal(fresh.role, role);

    const audit = await AuditLog.findOne({ action: "user.account_type_changed" }).lean();
    assert.ok(audit, "the change is audited");
    assert.equal(String(audit.organization), String(res.body.organization._id));
    assert.equal(audit.targetId, String(user._id));
    assert.deepEqual(
      { from: audit.metadata.from, to: audit.metadata.to },
      { from: accountType, to: "organization_admin" },
    );
  });
}

test("player: a second club needs no further change", async () => {
  const { user, token } = await makeUser({ accountType: "player" });

  const first = await createClub(token);
  const second = await createClub(token);

  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(second.status, 201, JSON.stringify(second.body));
  await assertOwner(second.body.organization._id, user._id);
  assert.equal(await AuditLog.countDocuments({ action: "user.account_type_changed" }), 1);
});

test("player: an unverified email is still refused and nothing changes", async () => {
  const { user, token } = await makeUser({ accountType: "player", emailVerified: false });

  const res = await createClub(token);

  assert.equal(res.status, 403);
  assert.equal(res.body.code, "EMAIL_NOT_VERIFIED");
  assert.equal(await TeamOrganization.countDocuments({}), 0);
  assert.equal((await User.findById(user._id).lean()).accountType, "player");
});

test("player: a suspended account is refused and nothing changes", async () => {
  const { user, token } = await makeUser({ accountType: "player", status: "suspended" });

  const res = await createClub(token);

  assert.equal(res.status, 403);
  assert.equal(res.body.code, "ACCOUNT_SUSPENDED");
  assert.equal(await TeamOrganization.countDocuments({}), 0);
  assert.equal((await User.findById(user._id).lean()).accountType, "player");
});

test("player: a rejected form does not change the account type", async () => {
  const { user, token } = await makeUser({ accountType: "player" });

  const res = await createClub(token, { name: "" });

  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(await TeamOrganization.countDocuments({}), 0);
  assert.equal((await User.findById(user._id).lean()).accountType, "player");
});

test("anonymous: still 401", async () => {
  const res = await createClub(null);
  assert.equal(res.status, 401);
  assert.equal(await TeamOrganization.countDocuments({}), 0);
});

test("platform admin (Admin account): creates a club as before", async () => {
  const token = await makePlatformAdminToken();

  const res = await createClub(token);

  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(await AuditLog.countDocuments({ action: "user.account_type_changed" }), 0);
});

test("platform admin (User with role admin): creates a club and keeps its account type", async () => {
  const { user, token } = await makeUser({ role: "admin", accountType: "viewer" });

  const res = await createClub(token);

  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal((await User.findById(user._id).lean()).accountType, "viewer");
  assert.equal(await AuditLog.countDocuments({ action: "user.account_type_changed" }), 0);
});
