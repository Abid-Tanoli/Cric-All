import Tournament from "../models/Tournament.js";
import Match from "../models/Match.js";
import { deleteMatchData } from "../services/matchData.js";
import Team from "../models/Team.js";
import Player from "../models/Player.js";
import { getIO } from "../socket/socket.js";
import mongoose from "mongoose";
import { recordAudit } from "../utils/audit.js";
import { buildMatchInnings } from "../utils/matchInnings.js";
import {
  planTournamentFixtures,
  fixtureOptionsFrom,
  fixturePairKey,
  recomputeTournamentPoints,
} from "../services/tournamentService.js";
import {
  hiddenTeamIds,
  reservedNamesMongoClause,
  stripHiddenTeamRefs,
  PLAYER_ROSTER_SELECT,
  PUBLIC_MATCH_FILTER,
  isDraftMatchDoc,
} from "../utils/publicProjection.js";
import {
  deriveTournamentPublicState,
  resolveTournamentHonours,
} from "../services/tournamentPublicState.js";
import { deleteTournamentContent } from "../services/tournamentContent.js";
import { buildLocationFilterClauses } from "../services/locationService.js";
import { invalidFilterResponse, parseFilter, resolveOrgIds } from "../services/orgTypeFilterService.js";
import { parseAgeGroupFilter, tournamentAgeGroupClause } from "../services/ageGroupFilterService.js";
import {
  OFFICIAL_AWARD_KEYS,
  validateOfficialAwards,
  isOfficialAwardsPublic,
  emptyOfficialAwards,
} from "../services/tournamentOfficialAwards.js";
import { invalidateTournamentStatsCache } from "../services/tournamentStats.js";
import {
  CONTROLLER_MATCH_CATEGORY,
  fixtureOvers,
  normalizeMatchType,
  findManualFixtureConflict,
  STAGE_VALUES,
  normalizeStage,
  stageWinnerIds,
  findStageProgressionError,
  createTournamentFixture,
  TournamentFixtureError,
} from "../services/tournamentFixture.js";

// Re-exported for the controller tests that import the pure guards from here.
export {
  findManualFixtureConflict,
  STAGE_VALUES,
  normalizeStage,
  stageWinnerIds,
  findStageProgressionError,
  createTournamentFixture,
  TournamentFixtureError,
};

// Public reads hide manual drafts. A platform admin keeps seeing them so the
// Admin fixtures/scorecard screens can work against the same endpoint.
const canSeeDrafts = (req) => req?.principalType === "admin";

// Organisers need to keep editing awards before they are published. The org
// detail route already proves the tournament belongs to req.org, so only its
// members (and platform admins) may read the unpublished block.
const canReadUnpublishedAwards = (req) =>
  canSeeDrafts(req) ||
  Boolean(
    req?.org &&
      req?.tournament &&
      String(req.tournament.organizationRef || "") === String(req.org._id || ""),
  );

// Populates the official award players with just enough public profile and team
// data for the "Official award" cards. Used by both the list and detail reads.
const OFFICIAL_AWARD_POPULATE = [
  ...OFFICIAL_AWARD_KEYS.flatMap((key) => [
    {
      path: `officialAwards.${key}`,
      select: "name playingRole role battingPosition team imageUrl",
      populate: { path: "team", select: "name shortName logo" },
    },
  ]),
  {
    path: "officialAwards.topPlayers",
    select: "name playingRole role battingPosition team imageUrl",
    populate: { path: "team", select: "name shortName logo" },
  },
  {
    path: "officialAwards.customAwards.player",
    select: "name playingRole role battingPosition team imageUrl",
    populate: { path: "team", select: "name shortName logo" },
  },
];

const MIN_TEAMS_BY_TYPE = {
  knockout: 2,
  league: 3,
  "group-stage": 4,
  mixed: 4,
};

const uniqueTeamIds = (teams = []) => {
  const seen = new Set();
  const out = [];
  for (const team of Array.isArray(teams) ? teams : []) {
    const id = String(team?._id || team || "");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
};

/** Fewest teams a tournament of this type plays with. */
export const minTeamsForType = (type) => MIN_TEAMS_BY_TYPE[type] ?? 2;

const typeLabel = (type) => String(type || "tournament").replace("-", " ");

/**
 * Backend-enforced team-count rule: knockout >= 2, league >= 3,
 * group-stage/mixed >= 4. Returns an error string, or null when valid.
 * `pendingCount` is the other clubs' teams invited but not yet answered (QA
 * gap 6, club route only): they count toward the minimum, because the host has
 * planned them in. `minimum: false` checks duplicates only: a club tournament
 * may start with fewer teams and fill up, the minimum then applies to fixtures
 * (QA gap 3). `reason: "fixtures"` says why a club tournament keeps it again.
 * Exported for unit tests.
 */
export const validateTournamentTeamCount = (
  type,
  teams,
  originalCount,
  pendingCount = 0,
  { minimum = true, reason = "" } = {},
) => {
  const count = uniqueTeamIds(teams).length + (Number(pendingCount) || 0);
  const min = minTeamsForType(type);
  if (originalCount != null && Array.isArray(teams) && originalCount !== teams.length) {
    return "Duplicate teams are not allowed in a tournament";
  }
  if (minimum && count < min) {
    if (reason === "fixtures") {
      return `This ${typeLabel(type)} has fixtures, so it keeps at least ${min} teams. This change would leave ${count}.`;
    }
    return `A ${type || "tournament"} needs at least ${min} teams (got ${count})`;
  }
  return null;
};

/**
 * QA gap 3 (Abid, 15 Dec 2026): fixtures need the type's minimum of entered
 * teams. Invites still waiting do not count here: they cannot play yet.
 * Returns null when there are enough, otherwise the 422 body to send.
 */
export const fixtureTeamShortfall = (tournament, action = "fixtures can be made") => {
  const min = minTeamsForType(tournament?.type);
  const have = uniqueTeamIds(tournament?.teams).length;
  if (have >= min) return null;
  return {
    message: `A ${typeLabel(tournament?.type)} needs at least ${min} teams before ${action}. It has ${have}.`,
    code: "TOURNAMENT_NEEDS_TEAMS",
    min,
    have,
  };
};

const parsePointsConfig = (body = {}) => {
  const base = { win: 2, tie: 1, noResult: 1 };
  const incoming = body.pointsConfig || {};
  const pick = (key) => {
    const value = Number(incoming[key]);
    return Number.isFinite(value) && value >= 0 ? value : base[key];
  };
  return { win: pick("win"), tie: pick("tie"), noResult: pick("noResult") };
};

export const pointsRow = (teamId) => ({
  team: teamId,
  matchesPlayed: 0,
  won: 0,
  lost: 0,
  tied: 0,
  noResult: 0,
  points: 0,
  netRunRate: 0,
  for: 0,
  against: 0,
  wicketsFor: 0,
  wicketsAgainst: 0,
  seriesForm: [],
});

const isTransientDbError = (error) => (
  error?.name === "MongooseError" ||
  error?.name === "MongoServerSelectionError" ||
  error?.name === "MongoNetworkTimeoutError" ||
  /timed out|buffering|not connected/i.test(error?.message || "")
);

const PUBLIC_STATUS_ALIASES = Object.freeze({
  "in-progress": "ongoing",
  in_progress: "ongoing",
  inprogress: "ongoing",
});
const PUBLIC_STATUSES = new Set(["live", "ongoing", "upcoming", "completed"]);

const normalizePublicStatus = (value) => {
  const status = String(value || "").trim().toLowerCase();
  return PUBLIC_STATUS_ALIASES[status] || status;
};

export const getTournaments = async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const requestedStatus = normalizePublicStatus(req.query.status);
    const statusFilter = PUBLIC_STATUSES.has(requestedStatus) ? requestedStatus : null;
    let orgTypeValues;
    let ageGroupValues;
    try {
      orgTypeValues = parseFilter(req.query.orgType);
      ageGroupValues = parseAgeGroupFilter(req.query.ageGroup);
    } catch (error) {
      return invalidFilterResponse(res, error);
    }
    const orgTypeIds = await resolveOrgIds(orgTypeValues);
    const ageGroupClause = await tournamentAgeGroupClause(ageGroupValues);

    // Fix B: the public tournament board omits fixtures and tournaments that
    // ONLY involve hidden teams. A tournament that also has public teams stays
    // listed with the hidden teams stripped, rather than disappearing because
    // one participant was made private.
    const hidden = new Set(await hiddenTeamIds());
    const query = { $and: [reservedNamesMongoClause("name")] };
    if (orgTypeIds) query.$and.push({ organizationRef: { $in: orgTypeIds } });
    // T8.3: one of its teams or matches has the age group (ageGroupFilterService).
    if (ageGroupClause) query.$and.push(ageGroupClause);
    const locationClauses = await buildLocationFilterClauses(req.query);
    if (locationClauses.length) query.$and.push(...locationClauses);

    const tournaments = await Tournament.find(query)
      .populate("teams", "name shortName logo")
      .populate("winner", "name shortName logo")
      .populate("runnerUp", "name shortName logo")
      .populate("awards.playerOfTournament awards.bestBatsman awards.bestBowler", "name playingRole role battingPosition")
      .populate(OFFICIAL_AWARD_POPULATE)
      .sort({ startDate: -1 })
      .maxTimeMS(5000)
      .lean();

    const visible = [];
    for (const tournament of tournaments) {
      const hadTeams = Array.isArray(tournament.teams) && tournament.teams.length > 0;
      stripHiddenTeamRefs(tournament, hidden);
      if (hadTeams && (!Array.isArray(tournament.teams) || tournament.teams.length === 0)) {
        continue;
      }
      visible.push(tournament);
    }

    // The list endpoint is the public board, so it must use the same derived
    // status as the tournament hub. A past-dated final that is still UPCOMING
    // therefore reads "ongoing", not "upcoming", and is never filtered by date.
    const ids = visible.map((tournament) => tournament._id);
    const matchOwner = new Map();
    for (const tournament of visible) {
      for (const matchId of tournament.matches || []) {
        matchOwner.set(String(matchId?._id || matchId), String(tournament._id));
      }
    }
    const linkedMatchIds = [...matchOwner.keys()];
    const matchQuery = linkedMatchIds.length
      ? { $or: [{ tournament: { $in: ids } }, { _id: { $in: linkedMatchIds } }] }
      : { tournament: { $in: ids } };
    const matches = ids.length
      ? await Match.find(matchQuery)
        .select(
          "_id tournament stage stageLabel round status startAt manualDraft isDraft " +
            "teams result.winner result.resultType result.margin result.isTie",
        )
        .lean()
      : [];
    const matchesByTournament = new Map();
    for (const match of matches) {
      const tournamentId = String(match.tournament || matchOwner.get(String(match._id)) || "");
      if (!tournamentId) continue;
      // A final involving a hidden team cannot name a public champion.
      if ((match.teams || []).some((team) => hidden.has(String(team?._id || team)))) continue;
      if (!matchesByTournament.has(tournamentId)) matchesByTournament.set(tournamentId, []);
      matchesByTournament.get(tournamentId).push(match);
    }

    const enriched = visible.map((tournament) => {
      const tournamentMatches = matchesByTournament.get(String(tournament._id)) || [];
      const state = deriveTournamentPublicState(tournament, tournamentMatches);
      const honours = resolveTournamentHonours(tournament, tournamentMatches);
      return {
        ...tournament,
        // Stored honours win; only an unset field falls back to the completed
        // Final. The list is read-only, so nothing is persisted here.
        winner: honours.winner,
        runnerUp: honours.runnerUp,
        publicStatus: state.status,
        publicEndDate: state.endDate,
        // PR G: unpublished awards never leave the API on a public read.
        officialAwards: isOfficialAwardsPublic(tournament)
          ? tournament.officialAwards || emptyOfficialAwards()
          : emptyOfficialAwards(),
      };
    });

    // Status filtering happens after derivation so "ongoing" can include a
    // tournament whose stored status is still "upcoming". An unknown status is
    // ignored rather than silently emptying the public board.
    const filtered = statusFilter
      ? enriched.filter((tournament) => tournament.publicStatus === statusFilter)
      : enriched;

    const start = (page - 1) * limit;
    res.status(200).json(filtered.slice(start, start + limit));
  } catch (error) {
    console.error("Error fetching tournaments:", error);
    if (isTransientDbError(error)) {
      return res.status(200).json([]);
    }
    res.status(500).json({
      message: "Failed to fetch tournaments",
      error: error.message
    });
  }
};

export const getTournament = async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.isValidObjectId(id) ? { _id: id } : { slug: id };
    const tournament = await Tournament.findOne(query)
      .populate("teams", "name shortName logo")
      // The hub renders `tournament.matches` directly. Populating only the
      // match documents leaves `teams` and `innings[].team` as ObjectIds, so
      // every fixture card falls through to "TBD" even though the match has
      // two real teams. Live and manual matches store the same refs, so both
      // shapes are populated here rather than special-casing source:"manual".
      .populate({
        path: "matches",
        populate: [
          { path: "teams", select: "name shortName logo" },
          { path: "innings.team", select: "name shortName logo" },
          { path: "result.winner", select: "name shortName logo" },
        ],
      })
      .populate("pointsTable.team", "name shortName logo")
      .populate("groups.teams", "name shortName logo")
      .populate("winner", "name shortName logo")
      .populate("runnerUp", "name shortName logo")
      .populate("awards.playerOfTournament awards.bestBatsman awards.bestBowler", "name playingRole role battingPosition")
      .populate(OFFICIAL_AWARD_POPULATE);

    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    // Draft manual scorecards are private until published. The fixtures payload
    // is what the public hub groups, so a draft must not appear as an upcoming
    // match. An admin keeps seeing them for editing.
    if (!canSeeDrafts(req)) {
      tournament.matches = (tournament.matches || []).filter((match) => !isDraftMatchDoc(match));
    }

    // Fix B: detail-by-id stays reachable (ids are unguessable) but a guest's
    // tournament page does not carry a hidden team's standings, matches or
    // honour. The roster used to be populated with whole Player documents here.
    const hidden = new Set(await hiddenTeamIds());
    stripHiddenTeamRefs(tournament, hidden);
    const officialAwards = tournament.officialAwards;
    if (officialAwards) {
      const belongsToHiddenTeam = (player) => {
        const team = player?.team;
        const teamId = team && typeof team === "object" ? team._id : team;
        return Boolean(teamId && hidden.has(String(teamId)));
      };
      for (const key of [
        "playerOfTournament",
        "bestBatsman",
        "bestBowler",
        "bestFielder",
        "emergingPlayer",
      ]) {
        if (belongsToHiddenTeam(officialAwards[key])) officialAwards[key] = null;
      }
      if (Array.isArray(officialAwards.customAwards)) {
        officialAwards.customAwards = officialAwards.customAwards.filter(
          (award) => !belongsToHiddenTeam(award?.player),
        );
      }
      if (Array.isArray(officialAwards.topPlayers)) {
        officialAwards.topPlayers = officialAwards.topPlayers.filter((player) => !belongsToHiddenTeam(player));
        if (officialAwards.topPlayers.length) {
          officialAwards.playerOfTournament = officialAwards.topPlayers[0];
        }
      }
    }

    // PR G: publishing is the gate for every public awards surface. Organisers
    // still receive their own unpublished picks through the org-scoped route.
    if (!canReadUnpublishedAwards(req) && !isOfficialAwardsPublic(tournament)) {
      tournament.officialAwards = emptyOfficialAwards();
    }

    // The header/banner/card reads winner/runnerUp from this endpoint. Return
    // the effective honours (stored value first, completed Final as fallback)
    // without saving anything back to the tournament document.
    const honours = resolveTournamentHonours(tournament, tournament.matches || []);
    const payload = tournament.toObject();
    payload.winner = honours.winner;
    payload.runnerUp = honours.runnerUp;
    // Keep the "Best Batter" alias available to every consumer of the detail
    // payload; both names point at the same stored pick.
    if (payload.officialAwards) {
      payload.officialAwards.bestBatter = payload.officialAwards.bestBatsman || null;
    }
    res.status(200).json(payload);
  } catch (error) {
    console.error("Error fetching tournament:", error);
    res.status(500).json({
      message: "Failed to fetch tournament",
      error: error.message
    });
  }
};

const BALL_TYPES = ["hard", "tape", "tennis"];

/**
 * T1.3: overs and ball type for a tournament create/update. A "Custom" format
 * needs its overs (1-50); any other format takes them from the format, so
 * `totalOvers` is refused there. Returns { totalOvers, ballType } or { error }.
 */
function resolveTournamentOvers(body = {}, current = {}) {
  const format = body.format !== undefined ? body.format : current.format;
  const given = body.totalOvers !== undefined && body.totalOvers !== null && body.totalOvers !== "";
  if (given && format !== "Custom") return { error: "Overs can be set only with the Custom format" };

  let totalOvers = null;
  if (format === "Custom") {
    totalOvers = Number(given ? body.totalOvers : current.totalOvers);
    if (!Number.isInteger(totalOvers) || totalOvers < 1 || totalOvers > 50) {
      return { error: "A Custom tournament needs its number of overs (1-50)" };
    }
  }

  let ballType = current.ballType ?? null;
  if (body.ballType !== undefined) {
    if (body.ballType && !BALL_TYPES.includes(body.ballType)) return { error: "Ball type must be hard, tape or tennis" };
    ballType = body.ballType || null;
  }
  return { totalOvers, ballType };
}

export const createTournament = async (req, res) => {
  try {
    const { name, shortName, type, startDate, endDate, teams, venue, format, status } = req.body;
    const overs = resolveTournamentOvers(req.body);
    if (overs.error) return res.status(400).json({ message: overs.error });

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Tournament name is required" });
    }
    if (!startDate || !endDate) {
      return res.status(400).json({ message: "startDate and endDate are required" });
    }
    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({ message: "endDate cannot be before startDate" });
    }

    const tournamentType = type || "league";
    if (!Object.prototype.hasOwnProperty.call(MIN_TEAMS_BY_TYPE, tournamentType) && tournamentType !== "knockout") {
      // Unknown types still default to the safe minimum of 2 via the validator.
    }

    const teamIds = uniqueTeamIds(teams);
    const countError = validateTournamentTeamCount(
      tournamentType,
      teams,
      Array.isArray(teams) ? teams.length : undefined,
      req.pendingTeamCount,
      { minimum: !req.teamMinimumAtFixtures, reason: req.teamMinimumReason },
    );
    if (countError) {
      return res.status(400).json({ message: countError });
    }

    // Every team must actually exist.
    const found = await Team.find({ _id: { $in: teamIds } }).select("_id").lean();
    if (found.length !== teamIds.length) {
      return res.status(400).json({ message: "One or more teams do not exist" });
    }

    const tournament = new Tournament({
      name: String(name).trim(),
      shortName: shortName || String(name).substring(0, 10).toUpperCase(),
      type: tournamentType,
      startDate,
      endDate,
      teams: teamIds,
      venue: venue || "",
      format: format || "T20",
      totalOvers: overs.totalOvers,
      ballType: overs.ballType,
      pointsConfig: parsePointsConfig(req.body),
      rules: { twelfthManEnabled: req.body?.rules?.twelfthManEnabled === true },
      pointsTable: teamIds.map(pointsRow),
      // QA gap 6: other clubs' teams wait here until their club accepts. Only
      // the club route sets this; the Admin route has no invites.
      teamInvites: Array.isArray(req.teamInvites) ? req.teamInvites : [],
      status: status || "upcoming",
      // `createdByAdmin` is an Admin-collection ref, so an org-created
      // tournament (a User principal) leaves it null and is owned through
      // `organizationRef` instead. The Admin route is unchanged.
      createdByAdmin: req.principalType === "admin" ? req.user?._id || null : null,
      // Phase 2: the tenant key comes from the authorised `req.org`, never the
      // body. Absent on the Admin route, so platform tournaments stay null.
      organizationRef: req.org?._id || null,
    });

    await tournament.save();
    await tournament.populate("teams", "name shortName logo");

    recordAudit({
      req,
      action: "tournament.created",
      targetType: "tournament",
      targetId: tournament._id,
      targetLabel: tournament.name,
      metadata: { type: tournament.type, teamCount: teamIds.length, pointsConfig: tournament.pointsConfig },
    });

    try {
      const io = getIO();
      io.emit("tournament:created", tournament);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(201).json({
      tournament,
      message: "Tournament created successfully"
    });
  } catch (error) {
    console.error("Error creating tournament:", error);
    res.status(400).json({
      message: "Failed to create tournament",
      error: error.message
    });
  }
};

export const updateTournament = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);

    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    const { name, shortName, type, startDate, endDate, teams, venue, format, status } = req.body;

    // T1.3: overs and ball type follow the (possibly new) format.
    const touchesOvers = format !== undefined || req.body.totalOvers !== undefined || req.body.ballType !== undefined;
    const overs = touchesOvers ? resolveTournamentOvers(req.body, tournament) : null;
    if (overs?.error) return res.status(400).json({ message: overs.error });

    // QA gap 3: a tournament goes live only with its minimum of entered teams.
    if (status === "live" && tournament.status !== "live") {
      const shortfall = fixtureTeamShortfall(
        { type: type || tournament.type, teams: teams !== undefined ? teams : tournament.teams },
        "it goes live",
      );
      if (shortfall) return res.status(400).json(shortfall);
    }

    // Team edits must still satisfy the count / existence rules.
    if (teams !== undefined) {
      const teamIds = uniqueTeamIds(teams);
      const countError = validateTournamentTeamCount(
        type || tournament.type,
        teams,
        Array.isArray(teams) ? teams.length : undefined,
        req.pendingTeamCount,
        { minimum: !req.teamMinimumAtFixtures, reason: req.teamMinimumReason },
      );
      if (countError) return res.status(400).json({ message: countError });

      const found = await Team.find({ _id: { $in: teamIds } }).select("_id").lean();
      if (found.length !== teamIds.length) {
        return res.status(400).json({ message: "One or more teams do not exist" });
      }

      // Keep the points table in step with the team list (idempotent rebuild on
      // next completion; here we just seed/keep rows).
      const existingRows = new Map(
        (tournament.pointsTable || []).map((row) => [String(row.team), row]),
      );
      tournament.pointsTable = teamIds.map((id) => existingRows.get(String(id)) || pointsRow(id));
      tournament.teams = teamIds;
    }
    // QA gap 6: the club route hands over the whole invite list when it changed.
    if (Array.isArray(req.teamInvites)) tournament.teamInvites = req.teamInvites;

    if (name !== undefined) tournament.name = String(name).trim();
    if (shortName !== undefined) tournament.shortName = shortName;
    if (type !== undefined) tournament.type = type;
    if (startDate !== undefined) tournament.startDate = startDate;
    if (endDate !== undefined) tournament.endDate = endDate;
    if (venue !== undefined) tournament.venue = venue;
    if (format !== undefined) tournament.format = format;
    if (overs) {
      tournament.totalOvers = overs.totalOvers;
      tournament.ballType = overs.ballType;
    }
    if (status !== undefined) tournament.status = status;
    if (req.body.pointsConfig !== undefined) tournament.pointsConfig = parsePointsConfig(req.body);
    if (req.body.rules && "twelfthManEnabled" in req.body.rules) {
      tournament.rules = { twelfthManEnabled: req.body.rules.twelfthManEnabled === true };
    }
    // Phase 2: tournament-hub content is editable through the same update path,
    // so an organization can manage its own hub. Merged field-by-field so a
    // partial payload never wipes the other settings.
    if (req.body.content && typeof req.body.content === "object") {
      const current = tournament.content
        ? (tournament.content.toObject ? tournament.content.toObject() : tournament.content)
        : {};
      const incoming = req.body.content;
      tournament.content = {
        ...current,
        ...incoming,
        visibility: { ...(current.visibility || {}), ...(incoming.visibility || {}) },
        stats: { ...(current.stats || {}), ...(incoming.stats || {}) },
      };
    }

    await tournament.save();

    // T1.4: new points per result rebuild the standings straight away, so the
    // table matches the numbers the owner just saved.
    let saved = tournament;
    if (req.body.pointsConfig !== undefined) {
      await recomputeTournamentPoints(tournament._id);
      saved = (await Tournament.findById(tournament._id)) || tournament;
    }
    await saved.populate("teams", "name shortName logo");

    recordAudit({
      req,
      action: "tournament.updated",
      targetType: "tournament",
      targetId: saved._id,
      targetLabel: saved.name,
      metadata: { fields: Object.keys(req.body || {}) },
    });

    try {
      const io = getIO();
      io.emit("tournament:updated", saved);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      tournament: saved,
      message: "Tournament updated successfully"
    });
  } catch (error) {
    console.error("Error updating tournament:", error);
    res.status(400).json({
      message: "Failed to update tournament",
      error: error.message
    });
  }
};

export const deleteTournament = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);

    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    // Delete all associated matches
    if (tournament.matches && tournament.matches.length > 0) {
      await Match.deleteMany({ _id: { $in: tournament.matches } });
      // Their balls and other per-match rows go with them (B16).
      await deleteMatchData(tournament.matches);
    }

    // Remove hub artefacts (media rows + local photo files, articles) so
    // deleting a tournament never silently orphans uploads. Best-effort: a
    // failure here must not block deleting the tournament itself.
    let contentCleanup = { media: 0, files: 0, articles: 0 };
    try {
      contentCleanup = await deleteTournamentContent(tournament._id);
    } catch (cleanupError) {
      console.error("Error cleaning up tournament content:", cleanupError);
    }

    await Tournament.findByIdAndDelete(req.params.id);

    recordAudit({
      req,
      action: "tournament.deleted",
      targetType: "tournament",
      targetId: tournament._id,
      targetLabel: tournament.name,
      metadata: {
        matchCount: (tournament.matches || []).length,
        mediaRemoved: contentCleanup.media,
        filesRemoved: contentCleanup.files,
        articlesRemoved: contentCleanup.articles,
      },
    });

    try {
      const io = getIO();
      io.emit("tournament:deleted", { id: req.params.id });
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ message: "Tournament deleted successfully" });
  } catch (error) {
    console.error("Error deleting tournament:", error);
    res.status(500).json({
      message: "Failed to delete tournament",
      error: error.message
    });
  }
};

export const getTournamentPointsTable = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id)
      .populate("pointsTable.team", "name shortName logo");

    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    // Sort by points, then by net run rate
    const sortedTable = [...tournament.pointsTable].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return b.netRunRate - a.netRunRate;
    });

    res.status(200).json(sortedTable);
  } catch (error) {
    console.error("Error fetching points table:", error);
    res.status(500).json({
      message: "Failed to fetch points table",
      error: error.message
    });
  }
};

export const updatePointsTable = async (req, res) => {
  try {
    const { tournamentId } = req.body;

    if (!tournamentId || !mongoose.isValidObjectId(tournamentId)) {
      return res.status(400).json({ message: "A valid tournamentId is required" });
    }

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    // Recompute from scratch so running this twice can never double-count a
    // completed match. The old handler incremented in place.
    const recomputed = await recomputeTournamentPoints(tournamentId);

    recordAudit({
      req,
      action: "tournament.points_recomputed",
      targetType: "tournament",
      targetId: tournamentId,
      targetLabel: tournament.name,
    });

    try {
      const io = getIO();
      io.emit("tournament:pointsTableUpdated", recomputed);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      tournament: recomputed,
      pointsTable: recomputed?.pointsTable || [],
      message: "Points table recomputed successfully"
    });
  } catch (error) {
    console.error("Error updating points table:", error);
    res.status(400).json({
      message: "Failed to update points table",
      error: error.message
    });
  }
};

export const getTournamentFixtures = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);

    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    const filters = { tournament: req.params.id };
    if (!canSeeDrafts(req)) Object.assign(filters, PUBLIC_MATCH_FILTER);
    // Keep this fallback payload in the same shape as GET /tournaments/:id:
    // FixtureCard prefers innings[].team and uses teams[idx] only when the
    // innings ref is not populated, so both paths need their teams expanded.
    const matches = await Match.find(filters)
      .populate("teams", "name shortName logo")
      .populate("innings.team", "name shortName logo")
      .populate("result.winner", "name shortName logo")
      .sort({ startAt: 1 });

    res.status(200).json(matches);
  } catch (error) {
    console.error("Error fetching fixtures:", error);
    res.status(500).json({
      message: "Failed to fetch fixtures",
      error: error.message
    });
  }
};

// Tournament/Series Squad Management (11-20 players per team)
export const setTournamentSquad = async (req, res) => {
  try {
    const { tournamentId } = req.params;
    const { teamId, players, captain, viceCaptain, wicketKeepers } = req.body;

    if (!players || players.length < 11 || players.length > 20) {
      return res.status(400).json({
        message: "Tournament squad size must be between 11 and 20 players"
      });
    }

    if (!captain) {
      return res.status(400).json({ message: "Captain is required" });
    }

    if (!viceCaptain) {
      return res.status(400).json({ message: "Vice-captain is required" });
    }

    if (!wicketKeepers || wicketKeepers.length === 0) {
      return res.status(400).json({ message: "At least one wicket-keeper is required" });
    }

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    const isTeamInTournament = tournament.teams.some(
      t => t.toString() === teamId.toString()
    );

    if (!isTeamInTournament) {
      return res.status(400).json({
        message: "Team is not part of this tournament"
      });
    }

    const existingSquad = tournament.tournamentSquads.find(
      s => s.team.toString() === teamId.toString()
    );

    if (existingSquad) {
      existingSquad.players = players;
      existingSquad.captain = captain;
      existingSquad.viceCaptain = viceCaptain;
      existingSquad.wicketKeepers = wicketKeepers;
    } else {
      tournament.tournamentSquads.push({
        team: teamId,
        players,
        captain,
        viceCaptain,
        wicketKeepers
      });
    }

    await tournament.save();
    await tournament.populate("tournamentSquads.team", "name shortName logo");
    await tournament.populate("tournamentSquads.players", "name role playingRole battingPosition");

    try {
      const io = getIO();
      io.emit("tournament:squadUpdated", { tournamentId, teamId });
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      message: "Tournament squad set successfully",
      tournament: tournament
    });
  } catch (error) {
    console.error("Error setting tournament squad:", error);
    res.status(500).json({
      message: "Failed to set tournament squad",
      error: error.message
    });
  }
};

export const getTournamentSquad = async (req, res) => {
  try {
    const { tournamentId, teamId } = req.params;

    const tournament = await Tournament.findById(tournamentId)
      .populate("tournamentSquads.team", "name shortName logo")
      .populate("tournamentSquads.players", "name role playingRole battingPosition imageUrl battingStyle bowlingStyle");

    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    if (teamId) {
      const squad = tournament.tournamentSquads.find(
        s => s.team?._id?.toString() === teamId || s.team?.toString() === teamId
      );
      if (!squad) {
        return res.status(404).json({ message: "Squad not found for this team" });
      }
      return res.status(200).json(squad);
    }

    res.status(200).json(tournament.tournamentSquads);
  } catch (error) {
    console.error("Error fetching tournament squad:", error);
    res.status(500).json({
      message: "Failed to fetch tournament squad",
      error: error.message
    });
  }
};

export const deleteTournamentSquad = async (req, res) => {
  try {
    const { tournamentId, teamId } = req.params;

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    tournament.tournamentSquads = tournament.tournamentSquads.filter(
      s => s.team.toString() !== teamId
    );

    await tournament.save();

    try {
      const io = getIO();
      io.emit("tournament:squadDeleted", { tournamentId, teamId });
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ message: "Tournament squad deleted successfully" });
  } catch (error) {
    console.error("Error deleting tournament squad:", error);
    res.status(500).json({
      message: "Failed to delete tournament squad",
      error: error.message
    });
  }
};

/**
 * P4: validate a tournament's end-of-tournament honours before saving them.
 *
 * Pure so it can be unit tested without a database. `winner`/`runnerUp` must be
 * teams already in the tournament; the three player awards must belong to a
 * player on one of those teams, or to the tournament's own squads when it has
 * them. An empty string / null clears an award, which is how an admin undoes a
 * mis-click.
 *
 * @returns {{ ok: true, data: object } | { ok: false, errors: object }}
 */
export const validateTournamentAwards = ({
  body = {},
  teamIds = [],
  squadPlayerIds = [],
} = {}) => {
  const errors = {};
  const teamIdSet = new Set((teamIds || []).map((id) => String(id?._id || id)));
  const squadSet = new Set((squadPlayerIds || []).map((id) => String(id?._id || id)));

  const cleanId = (value) => {
    if (value === null || value === undefined) return "";
    const raw = typeof value === "object" ? value._id : value;
    if (raw === null || raw === undefined) return "";
    return String(raw).trim();
  };

  const readId = (key) => {
    if (!Object.prototype.hasOwnProperty.call(body, key)) return undefined; // untouched
    const cleaned = cleanId(body[key]);
    if (!cleaned) return null; // explicit clear
    if (!mongoose.isValidObjectId(cleaned)) {
      errors[key] = "That is not a valid id.";
      return null;
    }
    return cleaned;
  };

  const winner = readId("winner");
  const runnerUp = readId("runnerUp");
  const playerOfTournament = readId("playerOfTournament");
  const bestBatsman = readId("bestBatsman");
  const bestBowler = readId("bestBowler");

  if (winner) {
    if (!teamIdSet.size) errors.winner = "This tournament has no teams to award yet.";
    else if (!teamIdSet.has(winner)) errors.winner = "The champion must be one of the tournament's teams.";
  }
  if (runnerUp) {
    if (!teamIdSet.size) errors.runnerUp = "This tournament has no teams to award yet.";
    else if (!teamIdSet.has(runnerUp)) errors.runnerUp = "The runner-up must be one of the tournament's teams.";
  }
  if (winner && runnerUp && winner === runnerUp) {
    errors.runnerUp = "The champion and runner-up cannot be the same team.";
  }

  for (const key of ["playerOfTournament", "bestBatsman", "bestBowler"]) {
    const value = { playerOfTournament, bestBatsman, bestBowler }[key];
    if (!value) continue;
    // Only enforce squad membership when the tournament actually has squads —
    // a knockout with pre-made squads is the normal case, but a bare tournament
    // without them must still be able to record its honours.
    if (squadSet.size && !squadSet.has(value)) {
      errors[key] = "The player must be in one of this tournament's squads.";
    }
  }

  if (Object.keys(errors).length) return { ok: false, errors };

  const data = {};
  // Only write keys the caller actually sent, so a partial update (e.g. just
  // the champion) never wipes the other awards.
  if (winner !== undefined) data.winner = winner;
  if (runnerUp !== undefined) data.runnerUp = runnerUp;
  if (playerOfTournament !== undefined) data.playerOfTournament = playerOfTournament;
  if (bestBatsman !== undefined) data.bestBatsman = bestBatsman;
  if (bestBowler !== undefined) data.bestBowler = bestBowler;

  return { ok: true, data };
};

export const setTournamentAwards = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    const squadPlayerIds = (tournament.tournamentSquads || []).flatMap((squad) =>
      (squad.players || []).map((player) => player?._id || player),
    );

    const validation = validateTournamentAwards({
      body: req.body || {},
      teamIds: tournament.teams || [],
      squadPlayerIds,
    });

    if (!validation.ok) {
      return res.status(400).json({
        message: "Please fix the awards before saving.",
        errors: validation.errors,
      });
    }

    const { data } = validation;
    if (data.winner !== undefined) tournament.winner = data.winner || null;
    if (data.runnerUp !== undefined) tournament.runnerUp = data.runnerUp || null;

    const awards = { ...(tournament.awards ? (tournament.awards.toObject ? tournament.awards.toObject() : tournament.awards) : {}) };
    for (const key of ["playerOfTournament", "bestBatsman", "bestBowler"]) {
      if (data[key] !== undefined) awards[key] = data[key] || null;
    }
    tournament.awards = awards;

    await tournament.save();
    await tournament.populate("teams", "name shortName logo");
    await tournament.populate("winner", "name shortName logo");
    await tournament.populate("runnerUp", "name shortName logo");
    await tournament.populate("awards.playerOfTournament awards.bestBatsman awards.bestBowler", "name playingRole role battingPosition");

    recordAudit({
      req,
      action: "tournament.awards_set",
      targetType: "tournament",
      targetId: tournament._id,
      targetLabel: tournament.name,
      metadata: {
        winner: tournament.winner || null,
        runnerUp: tournament.runnerUp || null,
        playerOfTournament: tournament.awards?.playerOfTournament || null,
        bestBatsman: tournament.awards?.bestBatsman || null,
        bestBowler: tournament.awards?.bestBowler || null,
      },
    });

    try {
      const io = getIO();
      io.emit("tournament:updated", tournament);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ tournament, message: "Tournament awards saved" });
  } catch (error) {
    console.error("Error setting tournament awards:", error);
    res.status(400).json({
      message: "Failed to save tournament awards",
      error: error.message,
    });
  }
};

export const setTournamentOfficialAwards = async (req, res) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) {
      return res.status(404).json({ message: "Tournament not found" });
    }

    const squadPlayerIds = (tournament.tournamentSquads || []).flatMap((squad) =>
      (squad.players || []).map((player) => player?._id || player),
    );

    // Only valid ids are looked up. An invalid id never reaches Mongoose (which
    // would throw a CastError) — the pure validator reports it field-by-field.
    const requestedPlayerIds = [
      ...OFFICIAL_AWARD_KEYS.map((key) => req.body?.[key]),
      req.body?.bestBatter,
      ...(Array.isArray(req.body?.topPlayers) ? req.body.topPlayers : []),
      ...(Array.isArray(req.body?.customAwards)
        ? req.body.customAwards.map((award) => award?.playerId ?? award?.player)
        : []),
    ]
      .map((value) => (value && typeof value === "object" ? value._id ?? value.id : value))
      .map((value) => (value === null || value === undefined ? "" : String(value).trim()))
      .filter((value) => value && mongoose.isValidObjectId(value));

    const players = requestedPlayerIds.length
      ? await Player.find({ _id: { $in: requestedPlayerIds } }).select("_id team").lean()
      : [];
    const playerTeamById = new Map(
      players.map((player) => [String(player._id), player.team ? String(player.team) : ""]),
    );

    const validation = validateOfficialAwards({
      body: req.body || {},
      teamIds: tournament.teams || [],
      squadPlayerIds,
      playerTeamById,
      tournament,
    });

    if (!validation.ok) {
      return res.status(400).json({
        message: "Please fix the official awards before saving.",
        errors: validation.errors,
      });
    }

    const { data } = validation;
    const current = tournament.officialAwards
      ? (tournament.officialAwards.toObject
        ? tournament.officialAwards.toObject()
        : tournament.officialAwards)
      : {};
    const wasPublished = current.published === true;
    const next = { ...current };
    for (const key of ["bestBatsman", "bestBowler", "bestFielder", "emergingPlayer"]) {
      if (data[key] !== undefined) next[key] = data[key] || null;
    }
    if (data.topPlayers !== undefined) {
      // The ordered podium is the source of truth; the alias always mirrors
      // its first place so older readers keep working.
      next.topPlayers = data.topPlayers;
      next.playerOfTournament = data.topPlayers[0] || null;
    }
    if (data.citations !== undefined) {
      next.citations = { ...(current.citations || {}), ...data.citations };
    }
    if (data.customAwards !== undefined) next.customAwards = data.customAwards;
    if (data.note !== undefined) next.note = data.note || "";
    if (data.published !== undefined) {
      next.published = data.published;
      next.publishedAt = data.published ? new Date() : null;
    }
    tournament.officialAwards = next;

    await tournament.save();
    await tournament.populate("teams", "name shortName logo");
    await tournament.populate("winner", "name shortName logo");
    await tournament.populate("runnerUp", "name shortName logo");
    await tournament.populate("awards.playerOfTournament awards.bestBatsman awards.bestBowler", "name playingRole role battingPosition");
    await tournament.populate(OFFICIAL_AWARD_POPULATE);

    // The public stats payload embeds these awards, so drop its short-lived
    // cache immediately rather than waiting for the 15-second TTL.
    invalidateTournamentStatsCache(tournament._id);

    recordAudit({
      req,
      action: "tournament.official_awards_set",
      targetType: "tournament",
      targetId: tournament._id,
      targetLabel: tournament.name,
      metadata: {
        playerOfTournament: tournament.officialAwards?.playerOfTournament || null,
        topPlayers: tournament.officialAwards?.topPlayers || [],
        bestBatsman: tournament.officialAwards?.bestBatsman || null,
        bestBowler: tournament.officialAwards?.bestBowler || null,
        bestFielder: tournament.officialAwards?.bestFielder || null,
        emergingPlayer: tournament.officialAwards?.emergingPlayer || null,
        customAwards: (tournament.officialAwards?.customAwards || []).map((award) => award?.title),
        published: tournament.officialAwards?.published === true,
        note: tournament.officialAwards?.note || "",
      },
    });

    if (data.published !== undefined && data.published !== wasPublished) {
      recordAudit({
        req,
        action: "tournament.official_awards_published",
        targetType: "tournament",
        targetId: tournament._id,
        targetLabel: tournament.name,
        metadata: {
          published: data.published,
          publishedAt: next.publishedAt || null,
        },
      });
    }

    try {
      const io = getIO();
      io.emit("tournament:updated", tournament);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ tournament, message: "Official awards saved" });
  } catch (error) {
    console.error("Error setting tournament official awards:", error);
    res.status(400).json({
      message: "Failed to save official awards",
      error: error.message,
    });
  }
};

export const createTournamentMatch = async (req, res) => {
  try {
    const { tournamentId } = req.params;
    const owner = await Tournament.findById(tournamentId).select("type teams").lean();
    const shortfall = owner && fixtureTeamShortfall(owner);
    if (shortfall) return res.status(422).json(shortfall);
    const { match, matchNumber } = await createTournamentFixture({
      ...(req.body || {}),
      tournamentId,
    });

    recordAudit({
      req,
      action: "tournament.fixture_created",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { tournamentId, matchNumber, round: match.round, group: match.group, stage: match.stage, stageLabel: match.stageLabel },
    });

    try {
      const io = getIO();
      io.emit("tournament:matchCreated", { tournamentId, match });
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(201).json({
      match,
      message: "Match created in tournament successfully"
    });
  } catch (error) {
    if (error instanceof TournamentFixtureError) {
      return res.status(error.status).json({
        message: error.message,
        ...(error.reason ? { reason: error.reason } : {}),
      });
    }
    console.error("Error creating tournament match:", error);
    res.status(500).json({
      message: "Failed to create tournament match",
      error: error.message
    });
  }
};

// Manual A/B group assignment for group-stage tournaments.
export const setTournamentGroups = async (req, res) => {
  try {
    const { tournamentId } = req.params;
    const { groups } = req.body;

    if (!Array.isArray(groups) || groups.length === 0) {
      return res.status(400).json({ message: "A non-empty groups array is required" });
    }

    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });

    const tournamentTeamIds = new Set((tournament.teams || []).map((t) => String(t?._id || t)));
    const seen = new Set();
    const normalized = [];

    for (const group of groups) {
      const name = String(group?.name || "").trim();
      if (!name) return res.status(400).json({ message: "Every group needs a name" });
      const teamIds = uniqueTeamIds(group.teams);
      if (teamIds.length < 2) {
        return res.status(400).json({ message: `Group "${name}" needs at least 2 teams` });
      }
      for (const id of teamIds) {
        if (!tournamentTeamIds.has(id)) {
          return res.status(400).json({ message: "A group lists a team that is not in this tournament" });
        }
        if (seen.has(id)) {
          return res.status(400).json({ message: "A team cannot be in more than one group" });
        }
        seen.add(id);
      }
      normalized.push({ name, teams: teamIds });
    }

    tournament.groups = normalized;
    await tournament.save();
    await tournament.populate("groups.teams", "name shortName logo");

    recordAudit({
      req,
      action: "tournament.groups_set",
      targetType: "tournament",
      targetId: tournament._id,
      targetLabel: tournament.name,
      metadata: { groups: normalized.map((g) => ({ name: g.name, size: g.teams.length })) },
    });

    res.status(200).json({ groups: tournament.groups, message: "Groups updated successfully" });
  } catch (error) {
    console.error("Error setting tournament groups:", error);
    res.status(500).json({ message: "Failed to set tournament groups", error: error.message });
  }
};

// Preview fixtures (no DB writes) for league / group+knockout / knockout.
export const previewTournamentFixtures = async (req, res) => {
  try {
    const { id } = req.params;
    const tournament = await Tournament.findById(id).populate("teams", "name shortName logo");
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    const shortfall = fixtureTeamShortfall(tournament);
    if (shortfall) return res.status(422).json(shortfall);

    const plan = planTournamentFixtures(tournament, fixtureOptionsFrom(req.body));

    res.status(200).json({ preview: plan, message: "Fixture preview generated" });
  } catch (error) {
    console.error("Error previewing fixtures:", error);
    res.status(500).json({ message: "Failed to preview fixtures", error: error.message });
  }
};

// Apply a preview: persists concrete fixtures, skips duplicates, never mutates
// existing (including live/completed) matches.
export const applyTournamentFixtures = async (req, res) => {
  try {
    const { id } = req.params;
    const tournament = await Tournament.findById(id);
    if (!tournament) return res.status(404).json({ message: "Tournament not found" });
    const shortfall = fixtureTeamShortfall(tournament);
    if (shortfall) return res.status(422).json(shortfall);

    const plan = planTournamentFixtures(tournament, fixtureOptionsFrom(req.body));

    // A pair's existing fixtures, whatever their stage or status, cover that
    // many of its planned meetings: the k-th planned meeting is created only if
    // the pair has fewer than k already. So a re-apply never duplicates,
    // live/completed matches are never touched, and a double round (T1.5) can
    // add the second leg.
    const existingMatches = await Match.find({ tournament: id }).select("teams").lean();
    const existingCount = new Map();
    for (const m of existingMatches) {
      if (!Array.isArray(m.teams) || m.teams.length < 2) continue;
      const pairKey = fixturePairKey(m.teams[0], m.teams[1]);
      existingCount.set(pairKey, (existingCount.get(pairKey) || 0) + 1);
    }
    const plannedCount = new Map();

    const resolvedMatchType = normalizeMatchType(tournament.format || "T20");
    const created = [];
    const skipped = [];

    for (const planned of plan.matches || []) {
      if (planned.isTbd || planned.bye) continue;
      const key = fixturePairKey(planned.team1, planned.team2);
      const meeting = (plannedCount.get(key) || 0) + 1;
      plannedCount.set(key, meeting);
      if ((existingCount.get(key) || 0) >= meeting) {
        skipped.push({
          matchNumber: planned.matchNumber,
          team1: planned.team1,
          team2: planned.team2,
          round: planned.round,
          group: planned.group,
          reason: "exists",
        });
        continue;
      }

      const match = new Match({
        title: `${tournament.name} - Match ${planned.matchNumber}`,
        matchNumber: planned.matchNumber,
        venue: planned.venue || tournament.venue,
        matchType: resolvedMatchType,
        totalOvers: fixtureOvers(tournament, resolvedMatchType),
        ballType: tournament.ballType || null,
        matchCategory: CONTROLLER_MATCH_CATEGORY,
        matchSubcategory: tournament.name,
        round: planned.round,
        group: planned.group || "",
        stage: planned.stage || "",
        stageLabel: planned.stageLabel || "",
        tournament: id,
        teams: [planned.team1, planned.team2],
        innings: buildMatchInnings([planned.team1, planned.team2]),
        startAt: planned.startAt,
        status: "upcoming",
        // Phase 2: a generated fixture inherits its tournament's tenant, so the
        // host organization (not the guest, not the platform) controls scoring.
        organizationRef: tournament.organizationRef || null,
      });
      await match.save();
      created.push(match._id);
    }

    // Wizard extras saved with the fixtures: groups split automatically (only
    // when the tournament had none), the series length and the reserve-day rule.
    let tournamentChanged = false;
    if (plan.autoGroups?.length && !(tournament.groups || []).length) {
      tournament.groups = plan.autoGroups.map((g) => ({ name: g.name, teams: g.teams.map((t) => t?._id || t) }));
      tournamentChanged = true;
    }
    if (plan.format === "series" && plan.bestOf) {
      tournament.seriesBestOf = plan.bestOf;
      tournamentChanged = true;
    }
    if (req.body.reserveDay !== undefined) {
      tournament.reserveDay = req.body.reserveDay === true || req.body.reserveDay === "true";
      tournamentChanged = true;
    }
    if (created.length) {
      tournament.matches.push(...created);
      tournamentChanged = true;
    }
    if (tournamentChanged) await tournament.save();

    recordAudit({
      req,
      action: "tournament.fixtures_applied",
      targetType: "tournament",
      targetId: tournament._id,
      targetLabel: tournament.name,
      metadata: { created: created.length, skipped: skipped.length, format: plan.format, legs: plan.legs || 1 },
    });

    try {
      const io = getIO();
      io.emit("tournament:fixturesApplied", { tournamentId: id, created: created.length });
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      applied: created.length,
      created,
      skipped,
      pendingTbd: (plan.matches || []).filter((m) => m.isTbd).length,
      warnings: plan.warnings || [],
      message: `${created.length} fixture(s) created, ${skipped.length} skipped`,
    });
  } catch (error) {
    console.error("Error applying fixtures:", error);
    res.status(500).json({ message: "Failed to apply fixtures", error: error.message });
  }
};
