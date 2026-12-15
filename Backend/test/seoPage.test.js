import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

process.env.VERCEL = "1";
process.env.MONGO_URL = "";
delete process.env.MONGODB_URI;
delete process.env.MONGO_URI;
delete process.env.PUBLIC_FRONTEND_URL;
delete process.env.PUBLIC_BACKEND_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET || "seo-page-test-secret";
process.env.LOG_REQUESTS = "false";

import { startTestDb, stopTestDb } from "./helpers/testDb.js";
import {
  clearSeoPageCache,
  loadShell,
  matchSeoRoute,
  pageMetaForPath,
  renderShell,
  shorten,
} from "../src/services/seoPageService.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import Team from "../src/models/Team.js";
import Tournament from "../src/models/Tournament.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";

// Server meta for public detail pages (design D5). Link previews (WhatsApp,
// Facebook) do not run JavaScript, so the page HTML itself must name the match,
// team, club, tournament or player. It must also be the same HTML for every
// visitor and must never describe a record its owner hid.

const SITE = "https://cricall.online";

// The parts of the built app.html that the server swaps (Frontend/User/index.html
// after scripts/seoPages.mjs: home texts, no canonical, no og:url).
const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="description" content="Follow live cricket scores on CricAll." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CricAll" />
    <meta property="og:title" content="CricAll | Live Cricket Scores &amp; Local Tournaments" />
    <meta property="og:description" content="Follow live cricket scores on CricAll." />
    <meta property="og:image" content="https://cricall.online/social-share.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="CricAll | Live Cricket Scores &amp; Local Tournaments" />
    <meta name="twitter:description" content="Follow live cricket scores on CricAll." />
    <meta name="twitter:image" content="https://cricall.online/social-share.png" />
    <title>CricAll | Live Cricket Scores &amp; Local Tournaments</title>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <div id="seo-fallback" aria-label="CricAll site links">
      <h2>CricAll - Live cricket scores and local tournaments</h2>
      <p>CricAll is a live scoring platform.</p>
      <p><a href="/about">About</a></p>
    </div>
  </body>
</html>
`;

let mongod;
let app;
let server;
let base;
let shellServer;
let shellUp = true;
let shellBody = SHELL;
const doc = {};

const titleOf = (html) => html.match(/<title>([^<]*)<\/title>/)?.[1];
const metaOf = (html, attr, name) => html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];
const canonicalOf = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
const jsonLdOf = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([^<]*)<\/script>/g)].map(([, body]) => JSON.parse(body));

const page = async (path, headers = {}) => {
  const res = await fetch(`${base}/api/seo/page?path=${encodeURIComponent(path)}`, { headers });
  return { res, html: await res.text() };
};

before(async () => {
  mongod = await startTestDb();

  shellServer = http.createServer((req, res) => {
    if (!shellUp) {
      res.writeHead(502).end("down");
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(shellBody);
  });
  await new Promise((resolve) => shellServer.listen(0, "127.0.0.1", resolve));
  process.env.SEO_SHELL_URL = `http://127.0.0.1:${shellServer.address().port}/app.html`;

  doc.club = await TeamOrganization.create({
    name: "Crescent Club",
    slug: "crescent-club",
    orgType: "local_club",
    isActive: true,
    location: { city: "Karachi" },
    description: "A community cricket club in Baldia Town, Karachi, playing weekend T20 cricket since 2015.",
    logoUrl: "/uploads/orgs/crescent.png",
  });
  doc.privateClub = await TeamOrganization.create({
    name: "Quiet Club",
    slug: "quiet-club",
    orgType: "local_club",
    isActive: true,
    isPublic: false,
  });

  doc.teamA = await Team.create({
    name: "Baldia Zalmi",
    organizationRef: doc.club._id,
    logo: "/uploads/teams/zalmi.png",
    address: { city: "Karachi" },
  });
  doc.teamB = await Team.create({ name: "Orangi Warriors" });
  doc.hiddenTeam = await Team.create({ name: "Private XI", isPublic: false });
  doc.guestTeam = await Team.create({ name: "Visitors XI", isPublic: false, isGuest: true });
  doc.trickyTeam = await Team.create({ name: 'Tricky "</script><b>" XI' });

  doc.cup = await Tournament.create({
    name: "Karachi Club Cup",
    type: "league",
    format: "T20",
    status: "live",
    venue: "Tahirabad Ground",
    startDate: new Date("2026-11-01T00:00:00.000Z"),
    endDate: new Date("2026-12-15T00:00:00.000Z"),
    teams: [doc.teamA._id, doc.teamB._id, doc.hiddenTeam._id],
  });
  doc.hiddenCup = await Tournament.create({
    name: "Private Cup",
    type: "league",
    format: "T20",
    startDate: new Date("2026-11-01T00:00:00.000Z"),
    endDate: new Date("2026-12-15T00:00:00.000Z"),
    teams: [doc.hiddenTeam._id],
  });

  const match = (overrides) =>
    Match.create({
      source: "manual",
      title: "Zalmi v Warriors",
      venue: "Tahirabad Ground",
      startAt: new Date("2026-11-01T09:00:00.000Z"),
      tournament: doc.cup._id,
      teams: [doc.teamA._id, doc.teamB._id],
      ...overrides,
    });
  doc.completed = await match({
    status: "completed",
    resultText: "Orangi Warriors won by 9 wickets",
    result: { winner: doc.teamB._id, margin: "9 wickets" },
  });
  doc.live = await match({
    status: "live",
    innings: [
      // An imported innings keeps only `overs`; a scored one keeps whole
      // overs plus every legal ball, so 10 balls is 1.4 overs, not "1 ov".
      { team: doc.teamA._id, runs: 142, wickets: 6, overs: 17.3 },
      { team: doc.teamB._id, runs: 12, wickets: 1, overs: 1, balls: 10 },
    ],
  });
  doc.upcoming = await match({ status: "upcoming", tournament: undefined, matchType: "T20" });
  doc.guestMatch = await match({ status: "completed", teams: [doc.teamA._id, doc.guestTeam._id] });
  doc.hiddenMatch = await match({ status: "completed", teams: [doc.teamA._id, doc.hiddenTeam._id] });
  doc.draft = await match({ status: "completed", manualDraft: true });
  doc.request = await match({ status: "upcoming", opponentRequest: { status: "pending" } });
  doc.fixtureMatch = await match({ title: "E2E_match", status: "completed" });

  doc.player = await Player.create({ name: "Ali Raza", role: "Batsman", team: doc.teamA._id, imageUrl: "/uploads/players/ali.png" });
  doc.hiddenTeamPlayer = await Player.create({ name: "Bilal Khan", team: doc.hiddenTeam._id });

  ({ default: app } = await import("../src/index.js"));
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => {
    server?.closeAllConnections?.();
    server?.close(resolve);
  });
  await new Promise((resolve) => shellServer.close(resolve));
  delete process.env.SEO_SHELL_URL;
  await stopTestDb(mongod);
});

beforeEach(() => {
  shellUp = true;
  clearSeoPageCache();
});

test("a finished match page names both teams, the tournament, the result, venue and date", async () => {
  const { res, html } = await page(`/match/${doc.completed._id}`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") || "", /^text\/html/);
  // 71 characters with the tournament, so it is dropped (titles stay at 70 or less).
  assert.equal(titleOf(html), "Baldia Zalmi vs Orangi Warriors – Scorecard | CricAll");
  const description = metaOf(html, "name", "description");
  assert.equal(description, "Orangi Warriors won by 9 wickets at Tahirabad Ground, 1 Nov 2026. Full scorecard on CricAll.");
  assert.equal(metaOf(html, "property", "og:title"), titleOf(html));
  assert.equal(metaOf(html, "property", "og:description"), description);
  assert.equal(metaOf(html, "name", "twitter:title"), titleOf(html));
  assert.equal(canonicalOf(html), `${SITE}/match/${doc.completed._id}`);
  assert.equal(metaOf(html, "property", "og:url"), `${SITE}/match/${doc.completed._id}`);
  // The crawler fallback names the match instead of the site (an h2: the
  // page's own heading is its one h1).
  assert.match(html, /<div id="seo-fallback"[^>]*>\s*<h2>Baldia Zalmi vs Orangi Warriors<\/h2>/);
  // The JSON-LD blocks name the page they describe, for the app.
  assert.match(html, new RegExp(`<script type="application/ld\\+json" data-page-meta="/match/${doc.completed._id}">`));
  // The app still boots from the same shell.
  assert.ok(html.includes('<div id="root"></div>'));
  assert.ok(html.includes('src="/assets/index-abc.js"'));
});

test("a match page carries SportsEvent and BreadcrumbList JSON-LD", async () => {
  const { html } = await page(`/match/${doc.completed._id}`);
  const [event, crumbs] = jsonLdOf(html);
  assert.equal(event["@type"], "SportsEvent");
  assert.equal(event.name, "Baldia Zalmi vs Orangi Warriors");
  assert.equal(event.sport, "Cricket");
  assert.equal(event.startDate, "2026-11-01T09:00:00.000Z");
  assert.deepEqual(event.competitor.map((team) => team.name), ["Baldia Zalmi", "Orangi Warriors"]);
  assert.equal(event.location.name, "Tahirabad Ground");
  assert.equal(event.superEvent.url, `${SITE}/series/${doc.cup._id}`);
  assert.equal(crumbs["@type"], "BreadcrumbList");
  assert.deepEqual(crumbs.itemListElement.map((item) => item.name), ["Home", "Karachi Club Cup", "Baldia Zalmi vs Orangi Warriors"]);
});

test("a live match shows the score so far; an upcoming one says when and where", async () => {
  const live = await pageMetaForPath(`/match/${doc.live._id}`);
  assert.equal(live.title, "Baldia Zalmi vs Orangi Warriors – Live score | CricAll");
  assert.equal(
    live.description,
    "Live: Baldia Zalmi vs Orangi Warriors at Tahirabad Ground. Baldia Zalmi 142/6 (17.3 ov), Orangi Warriors 12/1 (1.4 ov). Follow it ball by ball on CricAll.",
  );

  const upcoming = await pageMetaForPath(`/match/${doc.upcoming._id}`);
  assert.equal(upcoming.title, "Baldia Zalmi vs Orangi Warriors – Preview | CricAll");
  assert.equal(upcoming.description, "Baldia Zalmi vs Orangi Warriors, T20 at Tahirabad Ground on 1 Nov 2026. Live score and scorecard on CricAll.");
});

test("the tournament name is in the title when it fits: 'A vs B, Cup – Scorecard | CricAll'", async () => {
  const sky = await Team.create({ name: "Sky Sports" });
  const star = await Team.create({ name: "Young Star" });
  const short = await Match.create({
    source: "manual",
    title: "Sky v Star",
    status: "completed",
    tournament: doc.cup._id,
    teams: [sky._id, star._id],
  });
  const meta = await pageMetaForPath(`/match/${short._id}`);
  assert.equal(meta.title, "Sky Sports vs Young Star, Karachi Club Cup – Scorecard | CricAll");
  await Match.deleteOne({ _id: short._id });
  await Team.deleteMany({ _id: { $in: [sky._id, star._id] } });
});

test("old /matches/<id> links name /match/<id> as canonical, like the app does", async () => {
  const { html } = await page(`/matches/${doc.completed._id}`);
  assert.equal(canonicalOf(html), `${SITE}/match/${doc.completed._id}`);
});

test("a match against a guest side (an opponent not on CricAll) is public", async () => {
  const meta = await pageMetaForPath(`/match/${doc.guestMatch._id}`);
  assert.ok(meta);
  assert.match(meta.title, /^Baldia Zalmi vs Visitors XI/);
});

test("withheld matches get the plain shell: hidden team, draft, unaccepted request, fixture name", async () => {
  for (const [what, id] of [
    ["match with a private team", doc.hiddenMatch._id],
    ["unpublished manual scorecard", doc.draft._id],
    ["match request not accepted", doc.request._id],
    ["fixture match", doc.fixtureMatch._id],
  ]) {
    const { res, html } = await page(`/match/${id}`);
    assert.equal(res.status, 200, what);
    assert.equal(html, SHELL, `${what} must get the plain shell`);
  }
});

test("a team page names the team and its club, with its logo and SportsTeam JSON-LD", async () => {
  const { html } = await page(`/teams/${doc.teamA._id}`);
  assert.equal(titleOf(html), "Baldia Zalmi – Cricket Team | CricAll");
  assert.equal(
    metaOf(html, "name", "description"),
    "Baldia Zalmi, a team of Crescent Club from Karachi: squad, fixtures, results and player stats on CricAll.",
  );
  assert.equal(metaOf(html, "property", "og:image"), "https://api.cricall.online/uploads/teams/zalmi.png");
  assert.equal(metaOf(html, "name", "twitter:image"), "https://api.cricall.online/uploads/teams/zalmi.png");
  const [team, crumbs] = jsonLdOf(html);
  assert.equal(team["@type"], "SportsTeam");
  assert.equal(team.memberOf.url, `${SITE}/club/crescent-club`);
  assert.deepEqual(crumbs.itemListElement.map((item) => item.name), ["Home", "Teams", "Baldia Zalmi"]);
});

test("private, guest and fixture-only teams get the plain shell", async () => {
  for (const id of [doc.hiddenTeam._id, doc.guestTeam._id]) {
    const { html } = await page(`/teams/${id}`);
    assert.equal(html, SHELL);
  }
});

test("a club page uses its own description and a SportsOrganization block; a private club does not", async () => {
  const { html } = await page("/club/Crescent-Club");
  assert.equal(titleOf(html), "Crescent Club – Teams and Matches | CricAll");
  assert.equal(
    metaOf(html, "name", "description"),
    "A community cricket club in Baldia Town, Karachi, playing weekend T20 cricket since 2015.",
  );
  // The club's own slug, whatever case the link used.
  assert.equal(canonicalOf(html), `${SITE}/club/crescent-club`);
  const [club] = jsonLdOf(html);
  assert.equal(club["@type"], "SportsOrganization");
  assert.equal(club.logo, "https://api.cricall.online/uploads/orgs/crescent.png");
  assert.equal(club.address.addressLocality, "Karachi");

  const hidden = await page("/club/quiet-club");
  assert.equal(hidden.html, SHELL);
});

test("a tournament page (and its tabs) names the event; one of hidden teams only does not", async () => {
  const { html } = await page(`/series/${doc.cup._id}`);
  assert.equal(titleOf(html), "Karachi Club Cup – Fixtures, Results &amp; Points Table | CricAll");
  assert.equal(
    metaOf(html, "name", "description"),
    "Karachi Club Cup at Tahirabad Ground, 1 Nov 2026 to 15 Dec 2026: 2 teams, fixtures, results, points table and top performers on CricAll.",
  );
  const [event] = jsonLdOf(html);
  assert.equal(event["@type"], "SportsEvent");
  assert.equal(event.endDate, "2026-12-15T00:00:00.000Z");

  const tab = await page(`/series/${doc.cup._id}/table`);
  assert.equal(titleOf(tab.html), titleOf(html));
  assert.equal(canonicalOf(tab.html), `${SITE}/series/${doc.cup._id}/table`);

  const hidden = await page(`/series/${doc.hiddenCup._id}`);
  assert.equal(hidden.html, SHELL);
});

test("a tournament opened by its slug names the id link as canonical", async () => {
  await Tournament.updateOne({ _id: doc.cup._id }, { $set: { slug: "karachi-club-cup" } });
  const { html } = await page("/series/karachi-club-cup/fixtures");
  assert.equal(titleOf(html), "Karachi Club Cup – Fixtures, Results &amp; Points Table | CricAll");
  assert.equal(canonicalOf(html), `${SITE}/series/${doc.cup._id}/fixtures`);
});

test("GET /api/seo/meta gives the app the same meta as JSON, or null", async () => {
  const res = await fetch(`${base}/api/seo/meta?path=${encodeURIComponent(`/teams/${doc.teamA._id}`)}`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "public, max-age=60");
  const { meta } = await res.json();
  assert.equal(meta.title, "Baldia Zalmi – Cricket Team | CricAll");
  assert.equal(meta.path, `/teams/${doc.teamA._id}`);
  assert.equal(meta.url, `${SITE}/teams/${doc.teamA._id}`);
  assert.equal(meta.jsonLd[0]["@type"], "SportsTeam");

  for (const path of [`/teams/${doc.hiddenTeam._id}`, "/about", "/match/<x>"]) {
    const other = await fetch(`${base}/api/seo/meta?path=${encodeURIComponent(path)}`);
    assert.deepEqual(await other.json(), { meta: null }, path);
  }
});

test("a player page names only the player and a public team: no photo, no Person block", async () => {
  const { html } = await page(`/players/${doc.player._id}`);
  assert.equal(titleOf(html), "Ali Raza (Baldia Zalmi) – Player Profile | CricAll");
  assert.equal(metaOf(html, "property", "og:image"), `${SITE}/social-share.png`);
  const blocks = jsonLdOf(html);
  assert.deepEqual(blocks.map((block) => block["@type"]), ["BreadcrumbList"]);

  const other = await pageMetaForPath(`/players/${doc.hiddenTeamPlayer._id}`);
  assert.equal(other.title, "Bilal Khan – Player Profile | CricAll");
  assert.ok(!other.description.includes("Private XI"));
});

test("names are escaped in the tags and cannot close the JSON-LD script", async () => {
  const { html } = await page(`/teams/${doc.trickyTeam._id}`);
  assert.equal(titleOf(html), "Tricky &quot;&lt;/script&gt;&lt;b&gt;&quot; XI – Cricket Team | CricAll");
  assert.ok(!html.includes('"</script><b>"'));
  const [team] = jsonLdOf(html);
  assert.equal(team.name, 'Tricky "</script><b>" XI');
});

test("other paths, unknown ids and odd input get the plain shell", async () => {
  for (const path of [
    "/teams/leagues",
    "/teams/aaaaaaaaaaaaaaaaaaaaaaaa",
    "/club/no-such-club",
    "/match/not-an-id",
    "/../etc/passwd",
    "/match/<script>",
    "",
  ]) {
    const { res, html } = await page(path);
    assert.equal(res.status, 200, path);
    assert.equal(html, SHELL, path);
  }
  const twice = await fetch(`${base}/api/seo/page?path=/teams/x&path=/teams/y`);
  assert.equal(await twice.text(), SHELL);
});

test("every visitor gets the same HTML, crawler or browser (no cloaking)", async () => {
  const path = `/match/${doc.completed._id}`;
  const bot = await page(path, { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
  const whatsapp = await page(path, { "User-Agent": "WhatsApp/2.23.20.0" });
  const phone = await page(path, { "User-Agent": "Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36" });
  assert.equal(bot.html, phone.html);
  assert.equal(whatsapp.html, phone.html);
});

test("the page drops the API-only security headers that would block the app", async () => {
  const { res } = await page(`/match/${doc.completed._id}`);
  assert.equal(res.headers.get("content-security-policy"), null);
  assert.equal(res.headers.get("cross-origin-opener-policy"), null);
  assert.equal(res.headers.get("cross-origin-resource-policy"), null);
  assert.equal(res.headers.get("x-frame-options"), null);
  assert.equal(res.headers.get("cache-control"), "no-cache");
  // The JSON API itself keeps helmet's headers.
  const api = await fetch(`${base}/api/seo/sitemap.xml`);
  assert.ok(api.headers.get("content-security-policy"));
});

test("with no shell at all the page answers 503 so nginx serves the app directly; the last shell covers an outage", async () => {
  shellUp = false;
  const down = await page(`/match/${doc.completed._id}`);
  assert.equal(down.res.status, 503);

  shellUp = true;
  await loadShell();
  shellUp = false;
  const stillUp = await page(`/match/${doc.completed._id}`);
  assert.equal(stillUp.res.status, 200);
  assert.match(titleOf(stillUp.html), /Scorecard/);
});

test("a new frontend build is used at once: the shell is read fresh, not cached", async () => {
  await loadShell();
  shellBody = SHELL.replace("/assets/index-abc.js", "/assets/index-new.js");
  try {
    const { html } = await page(`/match/${doc.completed._id}`);
    assert.ok(html.includes('src="/assets/index-new.js"'));
    assert.ok(!html.includes("index-abc.js"));
  } finally {
    shellBody = SHELL;
  }
});

test("meta is cached per path for a minute, so crawlers do not hit the database each time", async () => {
  const before = await pageMetaForPath(`/teams/${doc.teamB._id}`);
  await Team.updateOne({ _id: doc.teamB._id }, { $set: { name: "Orangi Kings" } });
  const cached = await pageMetaForPath(`/teams/${doc.teamB._id}`);
  assert.equal(cached.title, before.title);
  clearSeoPageCache();
  const fresh = await pageMetaForPath(`/teams/${doc.teamB._id}`);
  assert.equal(fresh.title, "Orangi Kings – Cricket Team | CricAll");
  await Team.updateOne({ _id: doc.teamB._id }, { $set: { name: "Orangi Warriors" } });
});

test("route matching, long titles and descriptions", () => {
  assert.deepEqual(matchSeoRoute("/summary/0123456789abcdef01234567/"), {
    kind: "match",
    key: "0123456789abcdef01234567",
    path: "/summary/0123456789abcdef01234567",
  });
  assert.equal(matchSeoRoute("/series/0123456789abcdef01234567/articles/preview"), null);
  assert.equal(matchSeoRoute("/teams"), null);
  const long = shorten("word ".repeat(80));
  assert.ok(long.length <= 200);
  assert.ok(long.endsWith("…"));
  assert.ok(!/\s…$/.test(long));
});

test("renderShell leaves a shell without the expected tags as it is, never inventing tags", () => {
  const bare = "<html><head><title>x</title></head><body><div id=\"root\"></div></body></html>";
  const out = renderShell(bare, {
    title: "A",
    description: "B",
    url: `${SITE}/teams/1`,
    image: `${SITE}/social-share.png`,
    heading: "A",
    summary: "B",
    jsonLd: [],
  });
  assert.equal(out, bare.replace("<title>x</title>", "<title>A</title>"));
});
