import Team from "../models/Team.js";

// A club vs club fixture belongs to the host: the organization that filed it
// (`Match.organizationRef`). The other side is a visiting club: an organization
// whose own team plays in the fixture. QA on 8 Dec 2026 found the visiting club
// could not see the fixture, set its own XI or be made the scorer.
//
// A guest team (`isGuest`) is the host's private copy of an opponent that is not
// on CricAll, so it is the host's team, never a visiting club.

const idOf = (value) => String(value?._id || value || "");

/**
 * The visiting clubs of `match`: a Map of team id -> organization id for every
 * fixture team owned by an organization other than the host.
 */
export async function visitingClubTeams(match) {
  const hostId = idOf(match?.organizationRef);
  const teamIds = (match?.teams || []).map(idOf).filter(Boolean);
  if (!teamIds.length) return new Map();

  const teams = await Team.find({
    _id: { $in: teamIds },
    organizationRef: { $ne: null },
    isGuest: { $ne: true },
  })
    .select("_id organizationRef")
    .lean();

  const clubs = new Map();
  for (const team of teams) {
    const orgId = idOf(team.organizationRef);
    if (orgId && orgId !== hostId) clubs.set(idOf(team._id), orgId);
  }
  return clubs;
}

/** The organization ids that may supply a scorer: the host and its visiting clubs. */
export async function scoringClubIds(match) {
  const clubs = await visitingClubTeams(match);
  const hostId = idOf(match?.organizationRef);
  return [...new Set([hostId, ...clubs.values()].filter(Boolean))];
}
