import test, { before, after } from "node:test";
import assert from "node:assert/strict";

process.env.VERCEL = "1";
process.env.MONGO_URL = "";
delete process.env.MONGODB_URI;
delete process.env.MONGO_URI;
delete process.env.PUBLIC_FRONTEND_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET || "seo-sitemap-test-secret";
process.env.LOG_REQUESTS = "false";

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import { getPublicSitemap } from "../src/controllers/sitemapController.js";
import { clearSitemapCache, publicSitemapEntries, renderSitemapXml } from "../src/services/sitemapService.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Team from "../src/models/Team.js";
import Tournament from "../src/models/Tournament.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";

// The dynamic sitemap (GET /api/seo/sitemap.xml) may only name pages a guest
// can already reach from the public lists: detail-by-id URLs stay reachable on
// purpose because their ids are unguessable, so listing a hidden record here
// would publish an id the public views withhold.

const SITE = "https://cricall.online";
let mongod;
let server;
let base;
const doc = {};

const sendableRes = () => {
  const res = mockRes();
  res.send = function send(body) {
    this.body = body;
    return this;
  };
  return res;
};

const club = (overrides) =>
  TeamOrganization.create({ orgType: "local_club", isActive: true, ...overrides });

const match = (overrides) =>
  Match.create({
    source: "manual",
    startAt: new Date("2026-11-20T09:00:00.000Z"),
    tournament: doc.openCup._id,
    teams: [doc.teamA._id, doc.teamB._id],
    ...overrides,
  });

before(async () => {
  mongod = await startTestDb();

  doc.club = await club({ name: "Crescent Club", slug: "crescent-club" });
  doc.privateClub = await club({ name: "Quiet Club", slug: "quiet-club", isPublic: false });
  doc.closedClub = await club({ name: "Closed Club", slug: "closed-club", isActive: false });
  doc.fixtureClub = await club({ name: "E2E_Club", slug: "e2e-club" });

  doc.teamA = await Team.create({ name: "Baldia Zalmi" });
  doc.teamB = await Team.create({ name: "Orangi Warriors" });
  doc.hiddenTeam = await Team.create({ name: "Private XI", isPublic: false });
  doc.fixtureTeam = await Team.create({ name: "E2E_Team" });
  doc.inactiveTeam = await Team.create({ name: "Old Stars", isActive: false });

  const cup = (name, teams) =>
    Tournament.create({
      name,
      type: "league",
      format: "T20",
      status: "live",
      startDate: new Date("2026-11-01T00:00:00.000Z"),
      endDate: new Date("2026-12-15T00:00:00.000Z"),
      teams,
    });
  doc.openCup = await cup("Karachi Club Cup", [doc.teamA._id, doc.teamB._id, doc.hiddenTeam._id]);
  doc.newCup = await cup("New Season Cup", []);
  doc.hiddenCup = await cup("Private Cup", [doc.hiddenTeam._id]);
  doc.fixtureCup = await cup("E2E_Cup", [doc.teamA._id, doc.teamB._id]);

  doc.completed = await match({ title: "Zalmi v Warriors", status: "completed" });
  doc.live = await match({ title: "Zalmi v Warriors 2", status: "live" });
  doc.upcoming = await match({ title: "Zalmi v Warriors 3", status: "upcoming" });
  doc.withHidden = await match({ title: "Zalmi v Private", status: "completed", teams: [doc.teamA._id, doc.hiddenTeam._id] });
  doc.draft = await match({ title: "Zalmi v Warriors draft", status: "completed", manualDraft: true });
  doc.fixtureMatch = await match({ title: "E2E_match", status: "completed" });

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

test("GET /api/seo/sitemap.xml is public: no sign-in, served as XML by the real app", async () => {
  clearSitemapCache();
  const res = await fetch(`${base}/api/seo/sitemap.xml`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") || "", /^application\/xml/);
  const body = await res.text();
  assert.ok(body.includes(`<loc>${SITE}/match/${doc.completed._id}</loc>`));
  assert.ok(!body.includes(String(doc.withHidden._id)));
});

test("lists the club, team, tournament and match pages a guest can already open", async () => {
  clearSitemapCache();
  const locs = (await publicSitemapEntries()).map((entry) => entry.loc).sort();
  assert.deepEqual(
    locs,
    [
      `${SITE}/club/crescent-club`,
      `${SITE}/match/${doc.completed._id}`,
      `${SITE}/match/${doc.live._id}`,
      `${SITE}/series/${doc.newCup._id}`,
      `${SITE}/series/${doc.openCup._id}`,
      `${SITE}/teams/${doc.teamA._id}`,
      `${SITE}/teams/${doc.teamB._id}`,
    ].sort(),
  );
});

test("names no player: a school-age player whose age group nobody set reads as Open", async () => {
  const player = await Player.create({ name: "Hamza Ali", role: "Batsman", team: doc.teamA._id });
  assert.equal(player.ageGroup, "Open");
  clearSitemapCache();
  const xml = renderSitemapXml(await publicSitemapEntries());
  assert.ok(!xml.includes(String(player._id)));
  assert.ok(!xml.includes("/players"));
});

test("leaves out private, closed, hidden-team, draft, fixture-named and upcoming records", async () => {
  clearSitemapCache();
  const xml = renderSitemapXml(await publicSitemapEntries());
  const withheld = {
    "private club": "quiet-club",
    "inactive club": "closed-club",
    "fixture club": "e2e-club",
    "private team": doc.hiddenTeam._id,
    "fixture team": doc.fixtureTeam._id,
    "inactive team": doc.inactiveTeam._id,
    "tournament of hidden teams only": doc.hiddenCup._id,
    "fixture tournament": doc.fixtureCup._id,
    "upcoming match": doc.upcoming._id,
    "match with a hidden team": doc.withHidden._id,
    "unpublished manual scorecard": doc.draft._id,
    "fixture match": doc.fixtureMatch._id,
  };
  for (const [what, id] of Object.entries(withheld)) {
    assert.ok(!xml.includes(String(id)), `${what} must not be in the sitemap`);
  }
});

test("renders sitemap XML with escaped URLs and W3C dates", () => {
  const xml = renderSitemapXml([
    { loc: `${SITE}/club/a&b`, lastmod: new Date("2026-11-28T22:15:00.000Z") },
    { loc: `${SITE}/teams/1` },
  ]);
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.ok(xml.includes(`<url><loc>${SITE}/club/a&amp;b</loc><lastmod>2026-11-28</lastmod></url>`));
  assert.ok(xml.includes(`<url><loc>${SITE}/teams/1</loc></url>`));
  assert.ok(xml.trimEnd().endsWith("</urlset>"));
});

test("serves the sitemap as XML with a one-hour cache", async () => {
  clearSitemapCache();
  const res = sendableRes();
  await getPublicSitemap(mockReq(), res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["Content-Type"], "application/xml; charset=utf-8");
  assert.equal(res.headers["Cache-Control"], "public, max-age=3600");
  assert.ok(res.body.includes(`<loc>${SITE}/club/crescent-club</loc>`));
});

test("answers from its cache for an hour, so crawlers do not query the database each time", async () => {
  clearSitemapCache();
  await publicSitemapEntries();
  const late = await club({ name: "Late Club", slug: "late-club" });
  const cached = (await publicSitemapEntries()).map((entry) => entry.loc);
  assert.ok(!cached.includes(`${SITE}/club/late-club`));
  clearSitemapCache();
  const fresh = (await publicSitemapEntries()).map((entry) => entry.loc);
  assert.ok(fresh.includes(`${SITE}/club/late-club`));
  await TeamOrganization.deleteOne({ _id: late._id });
});

test("builds page URLs on PUBLIC_FRONTEND_URL when it is set", async () => {
  process.env.PUBLIC_FRONTEND_URL = "https://staging.example.test/";
  try {
    clearSitemapCache();
    const locs = (await publicSitemapEntries()).map((entry) => entry.loc);
    assert.ok(locs.includes("https://staging.example.test/club/crescent-club"));
  } finally {
    delete process.env.PUBLIC_FRONTEND_URL;
    clearSitemapCache();
  }
});
