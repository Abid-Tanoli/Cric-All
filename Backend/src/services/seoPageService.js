import Match from "../models/Match.js";
import Team from "../models/Team.js";
import TeamOrganization from "../models/TeamOrganization.js";
import Tournament from "../models/Tournament.js";
import Player from "../models/Player.js";
import {
  isDraftMatchDoc,
  isReservedTestName,
  isUnconfirmedRequest,
  publicTeamClause,
} from "../utils/publicProjection.js";
import { siteUrl } from "./sitemapService.js";

// Server meta for public detail pages (design D5, decision 5 in
// docs/brand/07-DESIGN-ARCHITECTURE.md). WhatsApp, Facebook and other link
// previews do not run JavaScript, so a match, team, club, tournament or player
// link used to show the home page's title and picture. nginx sends these paths
// to GET /api/seo/page, which takes the User app's own shell (app.html) and
// swaps in the page's title, description, picture, canonical link and JSON-LD.
//
// Every visitor gets the same HTML (no bot detection: Google treats a page that
// differs for crawlers as cloaking), and the React app then runs as usual.
// A record a guest may not see (private team or club, draft scorecard, an
// unaccepted match request, a fixture name) gets the plain shell, so the tags
// never confirm something its owner hid. The rules mirror the public reads
// and the sitemap (services/sitemapService.js).

const ID = "([a-f0-9]{24})";
const SUFFIX = " | CricAll";
const MAX_TITLE = 70;
const MAX_DESCRIPTION = 200;
const META_TTL_MS = 60 * 1000;
const META_CACHE_MAX = 500;
const LIVE_STATUSES = new Set(["toss_done", "live", "innings-break", "innings_break", "super_over"]);
const DONE_STATUSES = new Set(["completed", "abandoned", "pending_tie_resolution"]);

const ROUTES = [
  { kind: "match", pattern: new RegExp(`^/(?:match|matches|summary)/${ID}$`, "i") },
  { kind: "team", pattern: new RegExp(`^/teams/${ID}$`, "i") },
  { kind: "club", pattern: /^\/club\/([a-z0-9][a-z0-9-]{0,99})$/i },
  // A tournament opens by id or by slug, like GET /api/tournaments/:id; the
  // optional last part is a hub tab (/series/<id>/table).
  { kind: "tournament", pattern: /^\/series\/([a-z0-9][a-z0-9-]{0,99})(?:\/[a-z-]{1,30})?$/i },
  { kind: "player", pattern: new RegExp(`^/players/${ID}$`, "i") },
];

// Same aliases as the User app's canonicalUrl (src/seo/pageMeta.js), so the
// server and the browser name the same canonical page.
const CANONICAL_ALIASES = [[/^\/matches\/([^/]+)$/, "/match/$1"]];

let lastShell = null;
const metaCache = new Map();

export function clearSeoPageCache() {
  lastShell = null;
  metaCache.clear();
}

/** Where the backend reads the User app's shell: the user-frontend container. */
export function shellUrl() {
  return process.env.SEO_SHELL_URL || "http://user-frontend:3000/app.html";
}

/** The public API origin, for logos stored under /uploads. */
function apiOrigin() {
  return String(process.env.PUBLIC_BACKEND_URL || "https://api.cricall.online").replace(/\/+$/, "");
}

/**
 * A request path reduced to what the app routes on: one leading slash, no
 * query, no trailing slash, only the characters page URLs use. Anything else is
 * null and gets the plain shell.
 */
export function normalisePagePath(raw) {
  if (typeof raw !== "string") return null;
  const path = raw.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (path.length > 200 || !path.startsWith("/") || path.includes("..")) return null;
  if (!/^[A-Za-z0-9/_-]+$/.test(path)) return null;
  return path;
}

/** Which detail page a path is, or null: { kind, key, path }. */
export function matchSeoRoute(raw) {
  const path = normalisePagePath(raw);
  if (!path) return null;
  for (const route of ROUTES) {
    const found = path.match(route.pattern);
    if (found) return { kind: route.kind, key: found[1].toLowerCase(), path };
  }
  return null;
}

export function canonicalFor(path) {
  let out = path;
  for (const [pattern, target] of CANONICAL_ALIASES) {
    if (pattern.test(out)) {
      out = out.replace(pattern, target);
      break;
    }
  }
  return `${siteUrl()}${out}`;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** "1 Nov 2026", in Pakistan time; "" for a missing or bad date. */
export function displayDate(value) {
  const date = value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
}

function isoDate(value) {
  const date = value instanceof Date ? value : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined;
}

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const noFullStop = (value) => clean(value).replace(/[.\s]+$/, "");

/** Cut at a word boundary so a description never ends mid-word. */
export function shorten(value, max = MAX_DESCRIPTION) {
  const text = clean(value);
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–-]+$/, "")}…`;
}

/** The name plus an optional middle part, dropped when the title gets too long. */
function composeTitle(name, optional, tail) {
  const full = `${name}${optional || ""}${tail}${SUFFIX}`;
  if (!optional || full.length <= MAX_TITLE) return full;
  return `${name}${tail}${SUFFIX}`;
}

/** An absolute picture URL, or the site's share picture. */
function pictureUrl(source) {
  const value = clean(source);
  if (/^https:\/\//i.test(value)) return value;
  if (value.startsWith("/uploads/")) return `${apiOrigin()}${value}`;
  return `${siteUrl()}/social-share.png`;
}

function hasOwnPicture(source) {
  const value = clean(source);
  return /^https:\/\//i.test(value) || value.startsWith("/uploads/");
}

function breadcrumbs(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function place(name, locality) {
  if (!name && !locality) return undefined;
  return {
    "@type": "Place",
    ...(name ? { name } : { name: locality }),
    ...(locality
      ? { address: { "@type": "PostalAddress", addressLocality: locality, addressCountry: "PK" } }
      : {}),
  };
}

/** Drops undefined keys so the JSON-LD stays tidy. */
const compact = (value) => JSON.parse(JSON.stringify(value));

// A team is withheld from a public view when it is private or a fixture; a
// guest side (an opponent not on CricAll) is private as a team, yet its match
// is public, the same rule as matchHiddenTeamIds.
const hidesMatch = (team) =>
  !team || isReservedTestName(team.name) || (team.isPublic === false && team.isGuest !== true);

function matchLabel(status) {
  if (LIVE_STATUSES.has(status)) return "Live score";
  if (DONE_STATUSES.has(status)) return "Scorecard";
  return "Preview";
}

function eventStatus(status) {
  if (status === "postponed") return "https://schema.org/EventPostponed";
  if (status === "abandoned") return "https://schema.org/EventCancelled";
  return "https://schema.org/EventScheduled";
}

function resultSentence(match, teamName) {
  const written = noFullStop(match.resultText) || noFullStop(match.result?.description);
  if (written) return written;
  const winner = match.result?.winner ? teamName(match.result.winner) : "";
  if (!winner) return "";
  const margin = noFullStop(match.result?.margin);
  return `${winner} won${margin ? ` by ${margin}` : ""}`;
}

// A scored innings keeps whole overs in `overs` and every legal ball in
// `balls`, so 1.4 overs must come from the balls, or it reads "1 ov" (QA
// 8 Dec 2026). An imported innings may have only `overs` (17.3).
function oversText(inn) {
  const balls = Number(inn?.balls);
  if (Number.isInteger(balls) && balls > 0) return ` (${Math.floor(balls / 6)}.${balls % 6} ov)`;
  const value = Number(inn?.overs);
  return Number.isFinite(value) && value > 0 ? ` (${Number.isInteger(value) ? value : value.toFixed(1)} ov)` : "";
}

async function matchMeta(id, path) {
  const match = await Match.findById(id)
    .select(
      "title status startAt venue matchType teams innings.team innings.runs innings.wickets innings.overs innings.balls result resultText tournament manualDraft isDraft opponentRequest address",
    )
    .populate("teams", "name isPublic isGuest")
    .populate("tournament", "name")
    .lean();
  if (!match || isDraftMatchDoc(match) || isUnconfirmedRequest(match) || isReservedTestName(match.title)) return null;
  const teams = match.teams || [];
  if (teams.some(hidesMatch)) return null;

  const names = new Map(teams.map((team) => [String(team._id), clean(team.name)]));
  const teamName = (ref) => names.get(String(ref?._id || ref)) || "";
  const [a, b] = teams.map((team) => clean(team.name));
  const name = a && b ? `${a} vs ${b}` : clean(match.title);
  const tournament = match.tournament && !isReservedTestName(match.tournament.name) ? match.tournament : null;
  const venue = clean(match.venue);
  const city = clean(match.address?.city);
  const where = venue || city;
  const date = displayDate(match.startAt);
  const url = canonicalFor(path);

  let summary;
  if (LIVE_STATUSES.has(match.status)) {
    const scores = (match.innings || [])
      .filter((inn) => inn && ((inn.runs || 0) > 0 || (inn.wickets || 0) > 0 || Number(inn.overs) > 0 || Number(inn.balls) > 0))
      .map((inn) => `${teamName(inn.team) || "Batting side"} ${inn.runs || 0}/${inn.wickets || 0}${oversText(inn)}`);
    summary = `Live: ${name}${where ? ` at ${where}` : ""}.${scores.length ? ` ${scores.join(", ")}.` : ""} Follow it ball by ball on CricAll.`;
  } else if (DONE_STATUSES.has(match.status)) {
    const result = resultSentence(match, teamName);
    summary = result
      ? `${result}${where ? ` at ${where}` : ""}${date ? `, ${date}` : ""}. Full scorecard on CricAll.`
      : `${name}${where ? ` at ${where}` : ""}${date ? `, ${date}` : ""}: full scorecard on CricAll.`;
  } else {
    summary = `${name}${match.matchType ? `, ${match.matchType}` : ""}${where ? ` at ${where}` : ""}${date ? ` on ${date}` : ""}. Live score and scorecard on CricAll.`;
  }

  const jsonLd = [
    compact({
      "@context": "https://schema.org",
      "@type": "SportsEvent",
      name,
      sport: "Cricket",
      url,
      description: shorten(summary),
      startDate: isoDate(match.startAt),
      eventStatus: eventStatus(match.status),
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: place(venue, city),
      competitor: teams.map((team) => ({ "@type": "SportsTeam", name: clean(team.name) })),
      superEvent: tournament
        ? { "@type": "SportsEvent", name: clean(tournament.name), url: `${siteUrl()}/series/${tournament._id}` }
        : undefined,
    }),
    breadcrumbs([
      { name: "Home", url: `${siteUrl()}/` },
      tournament
        ? { name: clean(tournament.name), url: `${siteUrl()}/series/${tournament._id}` }
        : { name: "Live scores", url: `${siteUrl()}/live` },
      { name, url },
    ]),
  ];

  return {
    title: composeTitle(name, tournament ? `, ${clean(tournament.name)}` : "", ` – ${matchLabel(match.status)}`),
    description: shorten(summary),
    heading: name,
    summary: shorten(summary),
    url,
    image: pictureUrl(""),
    ogType: "website",
    jsonLd,
  };
}

async function teamMeta(id, path) {
  const team = await Team.findById(id)
    .select("name logo isPublic isActive isGuest organizationRef address privacy")
    .populate("organizationRef", "name slug isPublic isActive")
    .lean();
  if (!team || team.isActive === false || team.isGuest === true || team.isPublic === false) return null;
  if (isReservedTestName(team.name)) return null;

  const org = team.organizationRef;
  const club =
    org && org.isPublic !== false && org.isActive !== false && !isReservedTestName(org.name) ? org : null;
  const name = clean(team.name);
  const clubName = club ? clean(club.name) : "";
  const city = team.privacy?.location === "hidden" ? "" : clean(team.address?.city);
  const url = canonicalFor(path);
  const summary = `${name}${clubName && clubName !== name ? `, a team of ${clubName}` : ""}${city ? ` from ${city}` : ""}: squad, fixtures, results and player stats on CricAll.`;

  return {
    title: composeTitle(name, "", " – Cricket Team"),
    description: shorten(summary),
    heading: name,
    summary: shorten(summary),
    url,
    image: pictureUrl(team.logo),
    ogType: "profile",
    jsonLd: [
      compact({
        "@context": "https://schema.org",
        "@type": "SportsTeam",
        name,
        sport: "Cricket",
        url,
        logo: hasOwnPicture(team.logo) ? pictureUrl(team.logo) : undefined,
        location: city ? place("", city) : undefined,
        memberOf:
          club && club.slug
            ? { "@type": "SportsOrganization", name: clubName, url: `${siteUrl()}/club/${club.slug}` }
            : undefined,
      }),
      breadcrumbs([
        { name: "Home", url: `${siteUrl()}/` },
        { name: "Teams", url: `${siteUrl()}/teams` },
        { name, url },
      ]),
    ],
  };
}

async function clubMeta(slug, path) {
  const club = await TeamOrganization.findOne({ slug, isActive: true, isPublic: { $ne: false } })
    .select("name slug logoUrl coverUrl description location privacy")
    .lean();
  if (!club || isReservedTestName(club.name)) return null;

  const name = clean(club.name);
  const city = club.privacy?.location === "hidden" ? "" : clean(club.location?.city);
  const url = `${siteUrl()}/club/${club.slug}`;
  const own = clean(club.description);
  const summary = own || `${name}${city ? `, ${city}` : ""}: teams, squads, fixtures and results on CricAll.`;
  const picture = club.coverUrl || club.logoUrl;

  return {
    title: composeTitle(name, "", " – Teams and Matches"),
    description: shorten(summary),
    heading: name,
    summary: shorten(summary),
    url,
    image: pictureUrl(picture),
    ogType: "profile",
    jsonLd: [
      compact({
        "@context": "https://schema.org",
        "@type": "SportsOrganization",
        name,
        sport: "Cricket",
        url,
        description: own ? shorten(own) : undefined,
        logo: hasOwnPicture(club.logoUrl) ? pictureUrl(club.logoUrl) : undefined,
        address: city ? { "@type": "PostalAddress", addressLocality: city, addressCountry: "PK" } : undefined,
      }),
      breadcrumbs([
        { name: "Home", url: `${siteUrl()}/` },
        { name, url },
      ]),
    ],
  };
}

async function tournamentMeta(id, path) {
  const byId = /^[a-f0-9]{24}$/.test(id);
  const lookup = byId ? { _id: id } : { slug: id };
  // Only tournaments: the hub (/series/:id) loads GET /api/tournaments/:id and
  // shows "not found" for anything else, so nothing else gets a description.
  const doc = await Tournament.findOne(lookup).select("name startDate endDate venue teams status logo content.bannerImage content.shortDescription content.city")
    .lean();
  if (!doc || isReservedTestName(doc.name)) return null;

  // Same rule as the sitemap and the public list: a tournament whose every
  // team is hidden is not public.
  const teamIds = doc.teams || [];
  const visibleTeams = teamIds.length
    ? await Team.countDocuments({ _id: { $in: teamIds }, ...publicTeamClause() })
    : 0;
  if (teamIds.length && visibleTeams === 0) return null;

  const name = clean(doc.name);
  const venue = clean(doc.venue);
  const city = clean(doc.content?.city);
  const start = displayDate(doc.startDate);
  const end = displayDate(doc.endDate);
  const dates = start && end && start !== end ? `, ${start} to ${end}` : start ? `, from ${start}` : "";
  // A slug link and an id link are the same page: the canonical names the id,
  // as the sitemap does, and keeps the hub tab.
  const url = canonicalFor(path.replace(/^\/series\/[^/]+/, `/series/${doc._id}`));
  const teamsText = visibleTeams ? `${visibleTeams} teams, ` : "";
  // The organiser's own short description, when the hub has one.
  const own = clean(doc.content?.shortDescription);
  const picture = doc.content?.bannerImage || doc.logo;
  const summary = `${name}${venue ? ` at ${venue}` : ""}${dates}: ${teamsText}fixtures, results, points table and top performers on CricAll.`;

  const long = `${name} – Fixtures, Results & Points Table${SUFFIX}`;
  return {
    title: long.length <= MAX_TITLE ? long : `${name} – Points Table${SUFFIX}`,
    description: shorten(own || summary),
    heading: name,
    summary: shorten(summary),
    url,
    image: pictureUrl(picture),
    ogType: "website",
    jsonLd: [
      compact({
        "@context": "https://schema.org",
        "@type": "SportsEvent",
        name,
        sport: "Cricket",
        url,
        description: shorten(own || summary),
        startDate: isoDate(doc.startDate),
        endDate: isoDate(doc.endDate),
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: place(venue, city),
        image: hasOwnPicture(picture) ? pictureUrl(picture) : undefined,
      }),
      breadcrumbs([
        { name: "Home", url: `${siteUrl()}/` },
        { name: "Tournaments", url: `${siteUrl()}/tournaments` },
        { name, url },
      ]),
    ],
  };
}

// Player pages are about individual people, some of them school-age (the same
// reason the sitemap leaves them out). The preview names the player and a
// public team, uses the site picture instead of the photo, and has no Person
// JSON-LD: only what the page itself already shows a guest.
async function playerMeta(id, path) {
  const player = await Player.findById(id).select("name role playingRole team").populate("team", "name isPublic").lean();
  if (!player || isReservedTestName(player.name)) return null;

  const name = clean(player.name);
  const team = player.team && player.team.isPublic !== false && !isReservedTestName(player.team.name) ? player.team : null;
  const teamName = team ? clean(team.name) : "";
  const role = clean(player.playingRole || player.role);
  const url = canonicalFor(path);
  const summary = `${name}${role ? `, ${role}` : ""}${teamName ? ` for ${teamName}` : ""}: batting and bowling figures from matches scored on CricAll.`;

  return {
    title: composeTitle(name, teamName ? ` (${teamName})` : "", " – Player Profile"),
    description: shorten(summary),
    heading: name,
    summary: shorten(summary),
    url,
    image: pictureUrl(""),
    ogType: "profile",
    jsonLd: [
      breadcrumbs([
        { name: "Home", url: `${siteUrl()}/` },
        { name: "Players", url: `${siteUrl()}/players` },
        { name, url },
      ]),
    ],
  };
}

const LOADERS = { match: matchMeta, team: teamMeta, club: clubMeta, tournament: tournamentMeta, player: playerMeta };

/**
 * The meta of a public detail page, or null (not a detail page, unknown, or a
 * record a guest may not see). Cached for a minute per path, so a burst of
 * crawlers does not query the database for every hit. `path` is the page the
 * meta belongs to: the User app reads it from the JSON-LD blocks
 * (data-page-meta) to tell whether the document already describes this page.
 */
export async function pageMetaForPath(raw) {
  const route = matchSeoRoute(raw);
  if (!route) return null;
  const cached = metaCache.get(route.path);
  if (cached && cached.expires > Date.now()) return cached.meta;

  const found = await LOADERS[route.kind](route.key, route.path);
  const meta = found ? { ...found, path: route.path } : null;
  if (metaCache.size >= META_CACHE_MAX) metaCache.delete(metaCache.keys().next().value);
  metaCache.set(route.path, { meta, expires: Date.now() + META_TTL_MS });
  return meta;
}

const metaTag = (attr, name) => new RegExp(`<meta ${attr}="${name}" content="[^"]*"\\s*/?>`);

function swap(html, pattern, replacement) {
  // A function, so "$&" in a team name stays literal.
  return pattern.test(html) ? html.replace(pattern, () => replacement) : html;
}

/** JSON for a <script> block: "<" escaped so a name cannot close the tag. */
export function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

/**
 * The app shell with one page's title, description, picture, canonical link,
 * og:url, JSON-LD and crawler fallback text. A tag the shell lacks is skipped,
 * never invented, so a changed index.html degrades to the plain shell.
 */
export function renderShell(shell, meta) {
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  const u = escapeHtml(meta.url);
  const img = escapeHtml(meta.image);
  const nl = shell.includes("\r\n") ? "\r\n    " : "\n    ";

  let html = shell
    .replace(/\s*<link\b[^>]*rel="canonical"[^>]*>/gi, "")
    .replace(/\s*<meta\b[^>]*property="og:url"[^>]*>/gi, "");
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${t}</title>`);
  html = swap(html, metaTag("name", "description"), `<meta name="description" content="${d}" />${nl}<link rel="canonical" href="${u}" />`);
  html = swap(html, metaTag("property", "og:type"), `<meta property="og:type" content="${escapeHtml(meta.ogType || "website")}" />`);
  html = swap(html, metaTag("property", "og:title"), `<meta property="og:title" content="${t}" />`);
  html = swap(html, metaTag("property", "og:description"), `<meta property="og:description" content="${d}" />${nl}<meta property="og:url" content="${u}" />`);
  html = swap(html, metaTag("property", "og:image"), `<meta property="og:image" content="${img}" />`);
  html = swap(html, metaTag("name", "twitter:title"), `<meta name="twitter:title" content="${t}" />`);
  html = swap(html, metaTag("name", "twitter:description"), `<meta name="twitter:description" content="${d}" />`);
  html = swap(html, metaTag("name", "twitter:image"), `<meta name="twitter:image" content="${img}" />`);

  if (meta.jsonLd?.length && html.includes("</head>")) {
    const owner = escapeHtml(meta.path || "");
    const blocks = meta.jsonLd
      .map((block) => `<script type="application/ld+json" data-page-meta="${owner}">${jsonForScript(block)}</script>`)
      .join(nl);
    html = html.replace("</head>", () => `  ${blocks}${nl.slice(0, -2)}</head>`);
  }

  // The hidden crawler text (#seo-fallback) names this page instead of the
  // site; the app hides it on mount, as before. It stays an h2: the page's own
  // heading is its one h1.
  html = html.replace(
    /(<div id="seo-fallback"[^>]*>\s*)<h2>[^<]*<\/h2>(\s*)<p>[^<]*<\/p>/,
    (_, open, gap) => `${open}<h2>${escapeHtml(meta.heading)}</h2>${gap}<p>${escapeHtml(meta.summary)}</p>`,
  );
  return html;
}

/**
 * The User app's shell, read fresh from the frontend container on every page
 * (a local request of a few KB). It is not cached: right after a deploy an old
 * copy would name script files the new container no longer has, and the page
 * would load blank. Only when the frontend does not answer is the last good
 * copy used; with none at all this throws and the controller answers 503, so
 * nginx serves the app directly.
 */
export async function loadShell({ fetchImpl = globalThis.fetch } = {}) {
  try {
    const res = await fetchImpl(shellUrl(), { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`app shell answered ${res.status}`);
    const html = await res.text();
    if (!/<title>/i.test(html) || !html.includes('id="root"')) throw new Error("app shell is not the User app");
    lastShell = html;
    return html;
  } catch (error) {
    if (lastShell) return lastShell;
    throw error;
  }
}
