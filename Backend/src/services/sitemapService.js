import Match from "../models/Match.js";
import Team from "../models/Team.js";
import TeamOrganization from "../models/TeamOrganization.js";
import Tournament from "../models/Tournament.js";
import {
  hiddenTeamIds,
  matchHiddenTeamIds,
  PUBLIC_MATCH_FILTER,
  publicTeamClause,
  reservedNamesMongoClause,
} from "../utils/publicProjection.js";

// Dynamic sitemap of public records (T5.2): club, team, tournament and match
// pages on the User site. The static public/sitemap.xml there covers the fixed
// pages; robots.txt names both.
//
// Only records a guest can already reach from the public lists are named.
// Detail-by-id pages stay reachable on purpose because their ids are
// unguessable, so naming a hidden record here would publish an id the public
// views withhold. Each query below mirrors its public list:
//   clubs        getPublicOrganizationBySlug (active, public, not a fixture)
//   teams        listTeams' publicTeamClause(), and active
//   tournaments  getTournaments (not a fixture; dropped when every team is hidden)
//   matches      getMatches for a guest (no drafts, no fixtures, no hidden team),
//                started or finished only: an upcoming fixture has no scorecard yet
// Players are left out (Abid, 21 Dec 2026): their pages are about individual
// people, some of them school-age, and a player's age group is "Open" unless
// someone sets it, so an "adults only" list would still name children.

const CACHE_MS = 60 * 60 * 1000;
const LIMIT_PER_KIND = 10000;
const SCORED_MATCH_STATUSES = ["toss_done", "live", "innings-break", "innings_break", "completed"];

let cache = null;

/** The public User site's origin, no trailing slash. */
export function siteUrl() {
  return String(process.env.PUBLIC_FRONTEND_URL || "https://cricall.online").replace(/\/+$/, "");
}

export function clearSitemapCache() {
  cache = null;
}

async function loadEntries() {
  const site = siteUrl();
  const hiddenSet = new Set(await hiddenTeamIds());
  // A match against a guest side (an opponent not on CricAll) is public, so it
  // is listed even though the guest team itself is not.
  const matchHidden = await matchHiddenTeamIds();
  const byNewest = { updatedAt: -1 };

  const [clubs, teams, tournaments, matches] = await Promise.all([
    TeamOrganization.find({
      isActive: true,
      isPublic: { $ne: false },
      slug: { $type: "string", $ne: "" },
      ...reservedNamesMongoClause("name"),
    })
      .select("slug updatedAt")
      .sort(byNewest)
      .limit(LIMIT_PER_KIND)
      .lean(),
    Team.find({ isActive: { $ne: false }, ...publicTeamClause() })
      .select("updatedAt")
      .sort(byNewest)
      .limit(LIMIT_PER_KIND)
      .lean(),
    Tournament.find({ ...reservedNamesMongoClause("name") })
      .select("teams updatedAt")
      .sort(byNewest)
      .limit(LIMIT_PER_KIND)
      .lean(),
    Match.find({
      ...PUBLIC_MATCH_FILTER,
      status: { $in: SCORED_MATCH_STATUSES },
      $and: [reservedNamesMongoClause("title"), ...(matchHidden.length ? [{ teams: { $nin: matchHidden } }] : [])],
    })
      .select("updatedAt")
      .sort(byNewest)
      .limit(LIMIT_PER_KIND)
      .lean(),
  ]);

  const visibleTournaments = tournaments.filter((tournament) => {
    const ids = (tournament.teams || []).map(String);
    return ids.length === 0 || ids.some((id) => !hiddenSet.has(id));
  });

  return [
    ...clubs.map((club) => ({ loc: `${site}/club/${encodeURIComponent(club.slug)}`, lastmod: club.updatedAt })),
    ...teams.map((team) => ({ loc: `${site}/teams/${team._id}`, lastmod: team.updatedAt })),
    ...visibleTournaments.map((tournament) => ({ loc: `${site}/series/${tournament._id}`, lastmod: tournament.updatedAt })),
    ...matches.map((match) => ({ loc: `${site}/match/${match._id}`, lastmod: match.updatedAt })),
  ];
}

/** Sitemap entries ({ loc, lastmod }), cached for an hour. */
export async function publicSitemapEntries() {
  if (cache && cache.expires > Date.now()) return cache.entries;
  const entries = await loadEntries();
  cache = { entries, expires: Date.now() + CACHE_MS };
  return entries;
}

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

function w3cDate(value) {
  const date = value instanceof Date ? value : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : "";
}

export function renderSitemapXml(entries) {
  const urls = entries.map(({ loc, lastmod }) => {
    const date = w3cDate(lastmod);
    return `<url><loc>${escapeXml(loc)}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}
