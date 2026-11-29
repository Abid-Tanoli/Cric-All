// Shared ageGroup listing filter (T8.3, docs/product/10-LOCAL-BROWSE.md §2).
//
// Teams and events carry their own age group. A match is in an age group when
// the match itself or one of its teams has it: most matches keep the default
// "Open" while the school or academy team that plays them is U-15. A
// tournament has no age group of its own, so it is in one when one of its teams
// or matches is. "Open" is the opposite of every youth group: no youth signal.

import Team from "../models/Team.js";
import Match from "../models/Match.js";

export const AGE_GROUPS = Object.freeze(["U-10", "U-13", "U-15", "U-17", "U-19", "Open"]);
const OPEN = "Open";
const YOUTH = AGE_GROUPS.filter((value) => value !== OPEN);
const ID_LIMIT = 5000;

export class InvalidAgeGroupFilterError extends Error {
  constructor(value) {
    super(`Invalid age group filter: ${value}`);
    this.name = "InvalidAgeGroupFilterError";
    this.code = "AGE_GROUP_FILTER_INVALID";
    this.status = 400;
  }
}

/** "u15", "U-15" and "u-15" all read as "U-15"; "open" as "Open". */
function normalize(entry) {
  if (entry.toLowerCase() === "open") return OPEN;
  const youth = /^u-?(\d{1,2})$/i.exec(entry);
  return youth ? `U-${youth[1]}` : entry;
}

/**
 * Parse a listing's `ageGroup` query value: one value or a comma list. Empty
 * or "all" means no filter ([]); anything outside AGE_GROUPS throws.
 */
export function parseAgeGroupFilter(raw) {
  if (raw === undefined || raw === null) return [];
  if (typeof raw !== "string") throw new InvalidAgeGroupFilterError(String(raw));
  const value = raw.trim();
  if (!value || value.toLowerCase() === "all") return [];
  const values = value.split(",").map((entry) => normalize(entry.trim()));
  for (const entry of values) {
    if (!AGE_GROUPS.includes(entry)) throw new InvalidAgeGroupFilterError(entry);
  }
  return [...new Set(values)];
}

async function teamIdsIn(ageGroups) {
  const teams = await Team.find({ ageGroup: { $in: ageGroups } })
    .select("_id")
    .limit(ID_LIMIT)
    .maxTimeMS(5000)
    .lean();
  return teams.map((team) => team._id);
}

/** Matches with one of these age groups of their own, and the tournaments that hold them. */
async function matchesIn(ageGroups) {
  const matches = await Match.find({ ageGroup: { $in: ageGroups } })
    .select("_id tournament")
    .limit(ID_LIMIT)
    .maxTimeMS(5000)
    .lean();
  const tournamentIds = new Map();
  for (const match of matches) if (match.tournament) tournamentIds.set(String(match.tournament), match.tournament);
  return { matchIds: matches.map((match) => match._id), tournamentIds: [...tournamentIds.values()] };
}

/**
 * The clause for a collection with its own `ageGroup` field (Team, Event), or
 * null when there is no filter. "Open" also matches rows saved before the field.
 */
export function ownAgeGroupClause(values) {
  if (!values || values.length === 0) return null;
  return { ageGroup: { $in: values.includes(OPEN) ? [...values, null] : values } };
}

/** The Match query clause for parsed values, or null when there is no filter. */
export async function matchAgeGroupClause(values) {
  if (!values || values.length === 0) return null;
  const clauses = [];
  const youth = values.filter((value) => value !== OPEN);
  if (youth.length) {
    clauses.push({ ageGroup: { $in: youth } }, { teams: { $in: await teamIdsIn(youth) } });
  }
  if (values.includes(OPEN)) {
    clauses.push({ ageGroup: { $in: [OPEN, null] }, teams: { $nin: await teamIdsIn(YOUTH) } });
  }
  return clauses.length === 1 ? clauses[0] : { $or: clauses };
}

/** The Tournament query clause: a team or a match of it has the age group. */
export async function tournamentAgeGroupClause(values) {
  if (!values || values.length === 0) return null;
  const signals = async (ageGroups) => {
    const [teamIds, { matchIds, tournamentIds }] = await Promise.all([teamIdsIn(ageGroups), matchesIn(ageGroups)]);
    return { teamIds, matchIds, tournamentIds };
  };
  const clauses = [];
  const youth = values.filter((value) => value !== OPEN);
  if (youth.length) {
    const { teamIds, matchIds, tournamentIds } = await signals(youth);
    clauses.push({ teams: { $in: teamIds } }, { matches: { $in: matchIds } }, { _id: { $in: tournamentIds } });
  }
  if (values.includes(OPEN)) {
    const { teamIds, matchIds, tournamentIds } = await signals(YOUTH);
    clauses.push({ teams: { $nin: teamIds }, matches: { $nin: matchIds }, _id: { $nin: tournamentIds } });
  }
  return clauses.length === 1 ? clauses[0] : { $or: clauses };
}
