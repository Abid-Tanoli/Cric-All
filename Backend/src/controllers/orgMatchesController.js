import mongoose from "mongoose";
import Match from "../models/Match.js";
import { deleteMatchData } from "../services/matchData.js";
import Event from "../models/Event.js";
import Team from "../models/Team.js";
import Player from "../models/Player.js";
import Tournament from "../models/Tournament.js";
import { fixtureTeamShortfall } from "./TournamentController.js";
import Series from "../models/Series.js";
import TeamOrganization from "../models/TeamOrganization.js";
import Membership from "../models/Membership.js";
import User from "../models/User.js";
import { recordAudit } from "../utils/audit.js";
import { sendMailFireAndForget } from "../utils/mailer.js";
import { publicTeamClause } from "../utils/publicProjection.js";
import { emitToAll } from "../socket/socket.js";
import { buildMatchInnings } from "../utils/matchInnings.js";
import { playersPerSide } from "../utils/sideSize.js";

// Phase 6: fixtures and competitions an organization runs itself.
//
// The shape of this file is deliberately identical to orgTeamsController.js, and
// for the same reason. An organization's dashboard is a *tenant* surface, so:
//
//   1. every document is looked up WITH organizationRef in the query. A fixture
//      belonging to another organization is a 404, never a 403 — whether
//      somebody else's fixture exists is not this caller's business. The one
//      exception is the list: it also shows a club its away fixtures (another
//      club's fixture in which this club's own team plays), marked `isAway`,
//      read-only here; the visiting club's own-team actions go through the
//      match routes (see middleware/matchAccess.js);
//   2. the tenant key comes from the authorized `req.org`, never the body, so a
//      member cannot file a fixture under an organization they do not belong to;
//   3. every cross-organization reference (the two teams, an event, the squad
//      players) is verified to belong to *this* organization, so the endpoints
//      cannot be used to pull another tenant's data into a visible document.
//      The one exception is a match request (QA gap 2): a standalone fixture
//      may name another club's public team, and then stays private and cannot
//      be set up or scored until that club accepts (respondToMatchRequest).
//
// Scoring is deliberately out of scope. `status` is restricted to "upcoming" and
// "abandoned" by the schema, nothing here writes `innings` or `result`, and the
// ball-by-ball routes stay platform-admin only. An organization can schedule a
// game and call it off; it cannot declare how it went.

const matchNotFound = (res, message = "Match not found") =>
  res.status(404).json({ message, code: "MATCH_NOT_FOUND" });
const eventNotFound = (res, message = "Event not found") =>
  res.status(404).json({ message, code: "EVENT_NOT_FOUND" });

/** All of `ids` must be teams this organization owns, or the call is rejected. */
async function assertTeamsInOrg(orgId, teamIds) {
  const found = await Team.find({ _id: { $in: teamIds }, organizationRef: orgId })
    .select("_id name")
    .lean();
  if (found.length !== teamIds.length) {
    const error = new Error("Both teams must belong to this organization");
    error.code = "MATCH_TEAM_NOT_IN_ORG";
    error.status = 422;
    throw error;
  }
  return found;
}

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

/** How many unanswered requests one club may have waiting at another club. */
export const MAX_PENDING_REQUESTS_PER_CLUB = 5;

const requestError = (message, code, status = 422) => {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
};

/**
 * The two teams of a standalone fixture: both this organization's own (as
 * before), or one own team plus another club's public team, which turns the
 * fixture into a request to that club. Returns the teams in caller order and,
 * for a request, the club that must accept it.
 */
async function resolveStandaloneTeams(orgId, teamIds) {
  const own = await Team.find({ _id: { $in: teamIds }, organizationRef: orgId }).select("_id name").lean();
  if (own.length === teamIds.length) return { teams: own, opponentClub: null };
  if (teamIds.length !== 2 || own.length !== 1) {
    throw requestError("Pick one of your own teams and one opponent", "MATCH_TEAM_NOT_IN_ORG");
  }
  const otherId = teamIds.find((id) => String(id) !== String(own[0]._id));
  const other = await Team.findOne({
    _id: otherId,
    organizationRef: { $nin: [null, orgId] },
    isGuest: { $ne: true },
    ...publicTeamClause(),
  })
    .select("_id name organizationRef")
    .populate("organizationRef", "name isActive")
    .lean();
  if (!other?.organizationRef?._id || other.organizationRef.isActive === false) {
    throw requestError(
      "That team cannot be asked for a match. Pick another team, or type the name of a team not on CricAll.",
      "MATCH_OPPONENT_NOT_AVAILABLE",
    );
  }
  const pending = await Match.countDocuments({
    organizationRef: orgId,
    "opponentRequest.organization": other.organizationRef._id,
    "opponentRequest.status": "pending",
    status: { $ne: "abandoned" },
  });
  if (pending >= MAX_PENDING_REQUESTS_PER_CLUB) {
    throw requestError(
      `You already have ${pending} match requests waiting for ${other.organizationRef.name}. Wait for them to answer first.`,
      "MATCH_REQUEST_LIMIT",
      429,
    );
  }
  return {
    teams: [own[0], { _id: other._id, name: other.name }],
    opponentClub: { _id: other.organizationRef._id, name: other.organizationRef.name || "", teamId: other._id, teamName: other.name },
  };
}

/** Best effort: tell the other club's owners and admins that a request is waiting. */
async function notifyMatchRequest({ host, opponentClub, match }) {
  try {
    const members = await Membership.find({
      organization: opponentClub._id,
      status: "active",
      roles: { $in: ["owner", "admin"] },
    })
      .select("user")
      .lean();
    const users = await User.find({ _id: { $in: members.map((m) => m.user) } }).select("email").lean();
    const when = match.startAt
      ? ` on ${new Date(match.startAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" })}`
      : "";
    const where = match.venue ? ` at ${match.venue}` : "";
    const link = `${FRONTEND_URL}/organization?org=${opponentClub._id}&tab=matches&s=matches`;
    for (const user of users) {
      if (!user.email) continue;
      sendMailFireAndForget({
        to: user.email,
        subject: `Match request from ${host.name}`,
        text: [
          `${host.name} would like to play ${opponentClub.teamName}${when}${where} (${match.matchType}).`,
          "",
          "Open your club's matches to accept or decline:",
          link,
          "",
          "Until you accept, the match stays private and cannot be set up or scored.",
        ].join("\n"),
      });
    }
  } catch {
    // A missed notice never blocks the request: it is listed in the club's matches.
  }
}

async function assertEventInOrg(orgId, eventId) {
  const event = await Event.findOne({ _id: eventId, organization: orgId }).lean();
  if (!event) {
    const error = new Error("That event does not belong to this organization");
    error.code = "EVENT_NOT_IN_ORG";
    error.status = 422;
    throw error;
  }
  return event;
}

/**
 * Phase 2: a fixture inside an org tournament may field guest teams — a team
 * owned by another organization that the host registered in the tournament.
 * The rule is therefore "belongs to this org OR is registered in this
 * tournament", not "belongs to this org". The tournament itself must still be
 * the host's own, and every team must be on its registered list.
 */
async function assertTeamsRegisteredInTournament(orgId, tournamentId, teamIds) {
  const tournament = await Tournament.findOne({ _id: tournamentId, organizationRef: orgId })
    .select("teams type")
    .lean();
  if (!tournament) {
    const error = new Error("That tournament does not belong to this organization");
    error.code = "TOURNAMENT_NOT_IN_ORG";
    error.status = 422;
    throw error;
  }
  // QA gap 3: a tournament fixture needs the type's minimum of entered teams.
  const shortfall = fixtureTeamShortfall(tournament);
  if (shortfall) {
    const error = new Error(shortfall.message);
    error.code = shortfall.code;
    error.status = 422;
    throw error;
  }
  const registered = new Set((tournament.teams || []).map((id) => String(id?._id || id)));
  if (!teamIds.every((id) => registered.has(String(id)))) {
    const error = new Error("Both teams must be registered in this tournament");
    error.code = "TOURNAMENT_TEAM_NOT_REGISTERED";
    error.status = 422;
    throw error;
  }
  const teams = await Team.find({ _id: { $in: teamIds } }).select("_id name").lean();
  if (teams.length !== teamIds.length) {
    const error = new Error("One or both teams do not exist");
    error.code = "MATCH_TEAM_NOT_FOUND";
    error.status = 422;
    throw error;
  }
  return teams;
}

/** Players a new guest side starts with, so its Playing XI can be picked at once. */
export const GUEST_PLACEHOLDER_PLAYERS = 11;

/**
 * Find or create the organization's guest side for an opponent that is not on
 * CricAll. A guest team is private (isPublic:false, isGuest:true): it never
 * appears in the team directory, search, rankings or the club page. Re-using
 * the same name re-uses the same guest team, so a regular opponent keeps one
 * record. A name that matches one of the club's own teams is refused: that
 * team should be picked instead.
 */
async function resolveGuestOpponent(req, guestOpponent) {
  const name = guestOpponent.name.trim();
  const sameName = await Team.findOne({
    organizationRef: req.org._id,
    name: new RegExp(`^${escapeRegex(name)}$`, "i"),
  });
  if (sameName && !sameName.isGuest) {
    const error = new Error(`"${sameName.name}" is one of your teams. Pick it from the list instead.`);
    error.code = "GUEST_NAME_IS_OWN_TEAM";
    error.status = 409;
    throw error;
  }
  if (sameName) return { team: sameName, created: false };

  const team = await Team.create({
    name,
    shortName: guestOpponent.shortName || name.slice(0, 3).toUpperCase(),
    organizationRef: req.org._id,
    organization: req.org.name || "",
    teamRole: "other",
    isGuest: true,
    isPublic: false,
  });
  const players = await Player.insertMany(
    Array.from({ length: GUEST_PLACEHOLDER_PLAYERS }, (_, index) => ({
      name: `Player ${index + 1}`,
      team: team._id,
      isGuest: true,
      createdBy: req.user?._id || null,
    })),
  );
  team.players = players.map((player) => player._id);
  await team.save();
  return { team, created: true };
}

/** Resolve the two teams for a fixture, honouring a tournament's guest list. */
async function assertFixtureTeams(orgId, teams, tournamentId) {
  if (tournamentId) return assertTeamsRegisteredInTournament(orgId, tournamentId, teams);
  return assertTeamsInOrg(orgId, teams);
}

/**
 * A fixture may be filed under one of this organization's series. The series is
 * resolved WITH the tenant key (another org's series is a 422 here because it is
 * a body reference, not a path resource), must not be completed, and both sides
 * must be among its registered teams. New writes store the series id, never the
 * slug or name the fixture may have been imported with.
 */
async function resolveMatchSeries(orgId, seriesRef) {
  if (!seriesRef) return null;
  if (!mongoose.isValidObjectId(String(seriesRef))) {
    const error = new Error("That series does not belong to this organization");
    error.code = "SERIES_NOT_IN_ORG";
    error.status = 422;
    throw error;
  }
  const series = await Series.findOne({ _id: seriesRef, organizationRef: orgId })
    .select("_id teams status")
    .lean();
  if (!series) {
    const error = new Error("That series does not belong to this organization");
    error.code = "SERIES_NOT_IN_ORG";
    error.status = 422;
    throw error;
  }
  if (series.status === "completed") {
    const error = new Error("A completed series cannot take new matches");
    error.code = "SERIES_COMPLETED";
    error.status = 409;
    throw error;
  }
  return series;
}

function assertTeamsInSeries(series, teamIds) {
  const registered = new Set((series?.teams || []).map((id) => String(id?._id || id)));
  if (!teamIds.every((id) => registered.has(String(id)))) {
    const error = new Error("Both teams must be part of this series");
    error.code = "MATCH_TEAM_NOT_IN_SERIES";
    error.status = 422;
    throw error;
  }
}

function sendError(res, error, fallback) {
  if (error?.code && error?.status) {
    return res.status(error.status).json({ message: error.message, code: error.code });
  }
  if (error?.name === "ValidationError") {
    return res.status(400).json({ message: error.message, code: "MODEL_VALIDATION" });
  }
  if (error?.name === "CastError") {
    return res.status(400).json({ message: "Malformed id", code: "BAD_ID" });
  }
  return res.status(500).json({ message: fallback, code: "MATCH_SERVER_ERROR" });
}

const escapeRegex = (value) => String(value).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MATCH_SUMMARY_FIELDS =
  "title venue matchType totalOvers maxBowlerOvers ballType playersPerSide status startAt teams event organizationRef series seriesMatchNumber resultText statusText useAiCommentary opponentRequest";

/** The request part of a fixture summary, or null when it was never a request. */
const requestSummary = (request) => {
  if (!request?.status) return null;
  const club = request.organization;
  return {
    status: request.status,
    club: club ? { _id: club._id || club, name: club.name || "" } : null,
    teamId: request.team ? String(request.team._id || request.team) : null,
    respondedAt: request.respondedAt || null,
  };
};

const matchSummary = (match) => ({
  _id: match._id,
  title: match.title,
  venue: match.venue,
  matchType: match.matchType,
  totalOvers: match.totalOvers ?? null,
  maxBowlerOvers: match.maxBowlerOvers ?? null,
  ballType: match.ballType ?? null,
  playersPerSide: match.playersPerSide ?? 11,
  status: match.status,
  startAt: match.startAt,
  teams: (match.teams || []).map((team) => ({
    _id: team._id || team,
    name: team.name,
    shortName: team.shortName,
    logo: team.logo,
  })),
  event: match.event ? { _id: match.event._id || match.event, name: match.event.name } : null,
  series: match.series || "",
  seriesMatchNumber: match.seriesMatchNumber ?? null,
  useAiCommentary: match.useAiCommentary === true,
  hasScore: (match.innings || []).some((innings) => (innings?.balls || 0) > 0),
  request: requestSummary(match.opponentRequest),
});

/** Has anybody scored a ball in this fixture yet? */
const hasRecordedScore = (match) =>
  (match.innings || []).some((innings) => (innings?.balls || 0) > 0 || (innings?.runs || 0) > 0);

// ---------------------------------------------------------------------------
// Matches
// ---------------------------------------------------------------------------
export const listOrgMatches = async (req, res) => {
  try {
    const { search, status, eventId, limit = 50 } = req.query || {};
    const orgId = String(req.org._id);

    // A club's fixtures are the ones it hosts plus its away fixtures: another
    // club's fixture in which one of this club's own (non-guest) teams plays.
    // The away clause needs a host, so a platform fixture with no tenant is
    // not listed here.
    const ownTeams = await Team.find({ organizationRef: req.org._id, isGuest: { $ne: true } })
      .select("_id")
      .lean();
    const ownTeamIds = ownTeams.map((team) => team._id);
    const clauses = [{
      $or: [
        { organizationRef: req.org._id },
        ...(ownTeamIds.length
          ? [{
            teams: { $in: ownTeamIds },
            organizationRef: { $nin: [null, req.org._id] },
            // A request this club declined is off its list.
            "opponentRequest.status": { $ne: "declined" },
          }]
          : []),
      ],
    }];
    if (search) {
      const term = escapeRegex(search);
      clauses.push({ $or: [{ title: { $regex: term, $options: "i" } }, { venue: { $regex: term, $options: "i" } }] });
    }
    const query = { $and: clauses };
    if (status) query.status = status;
    if (eventId && mongoose.Types.ObjectId.isValid(eventId)) query.event = eventId;

    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const matches = await Match.find(query)
      .select(`${MATCH_SUMMARY_FIELDS} assignedScorers`)
      .populate("teams", "name shortName logo")
      .populate("event", "name shortName")
      .populate("organizationRef", "name")
      .populate("opponentRequest.organization", "name")
      .sort({ startAt: -1, createdAt: -1 })
      .limit(safeLimit)
      .lean();

    const ownIds = new Set(ownTeamIds.map(String));
    const userId = String(req.user?._id || req.user?.id || "");
    const items = matches.filter((match) => {
      // A request the host called off before it was answered is gone for the
      // club that was asked.
      const away = String(match.organizationRef?._id || match.organizationRef || "") !== orgId;
      return !(away && match.opponentRequest?.status === "pending" && match.status === "abandoned");
    }).map((match) => {
      const host = match.organizationRef;
      const isAway = String(host?._id || host || "") !== orgId;
      return {
        ...matchSummary(match),
        isAway,
        host: isAway && host ? { _id: host._id || host, name: host.name || "" } : null,
        ownTeamIds: (match.teams || []).map((team) => String(team._id || team)).filter((id) => ownIds.has(id)),
        assignedToMe: (match.assignedScorers || []).some((id) => String(id?._id || id) === userId),
      };
    });

    res.status(200).json({ items, total: items.length });
  } catch (error) {
    res.status(500).json({ message: "Failed to load your fixtures" });
  }
};

export const createOrgMatch = async (req, res) => {
  try {
    const {
      title, venue, matchType, startAt, eventId, series, seriesMatchNumber, tournamentId, useAiCommentary,
      totalOvers, maxBowlerOvers, ballType, playersPerSide: sideSize, guestOpponent,
    } = req.body;
    let teams = req.body.teams;
    let guest = null;
    if (guestOpponent) {
      // Guest sides are for standalone fixtures; a tournament fixture uses the
      // teams registered in that tournament.
      if (tournamentId || series) {
        return res.status(422).json({
          message: "An opponent not on CricAll can only play a standalone match, not a tournament or series fixture.",
          code: "GUEST_NOT_IN_COMPETITION",
        });
      }
      await assertTeamsInOrg(req.org._id, teams);
      guest = await resolveGuestOpponent(req, guestOpponent);
      teams = [String(teams[0]), String(guest.team._id)];
    }
    // A standalone fixture needs two teams this organization owns, or one own
    // team and another club's team (a request that club must accept). A
    // fixture filed under one of the org's tournaments may instead use guest
    // teams the host registered in that tournament; a series keeps own teams.
    let ownedTeams;
    let opponentClub = null;
    if (!guestOpponent && !tournamentId && !series) {
      const resolved = await resolveStandaloneTeams(req.org._id, teams);
      ownedTeams = resolved.teams;
      opponentClub = resolved.opponentClub;
      if (opponentClub && eventId) {
        return res.status(422).json({
          message: "A match against another club is a standalone match; it cannot be filed under an event.",
          code: "MATCH_REQUEST_STANDALONE_ONLY",
        });
      }
    } else {
      ownedTeams = await assertFixtureTeams(req.org._id, teams, tournamentId);
    }
    if (eventId) await assertEventInOrg(req.org._id, eventId);

    // A fixture filed under a series is both scoped to the tenant and limited to
    // the teams entered in that series.
    const targetSeries = await resolveMatchSeries(req.org._id, series);
    if (targetSeries) assertTeamsInSeries(targetSeries, teams);

    let nextSeriesNumber = seriesMatchNumber ?? null;
    if (targetSeries && nextSeriesNumber == null) {
      const last = await Match.findOne({
        organizationRef: req.org._id,
        series: String(targetSeries._id),
      })
        .sort({ seriesMatchNumber: -1 })
        .select("seriesMatchNumber")
        .lean();
      const lastNumber = Number(last?.seriesMatchNumber);
      nextSeriesNumber = Number.isFinite(lastNumber) && lastNumber > 0 ? lastNumber + 1 : 1;
    }

    // Keep the order the caller chose: "A vs B" is not the same fixture as
    // "B vs A", and a $in lookup returns them in whatever order Mongo feels like.
    const nameOf = new Map(ownedTeams.map((team) => [String(team._id), team.name]));

    const match = await Match.create({
      title: title || `${nameOf.get(teams[0]) || "Team 1"} vs ${nameOf.get(teams[1]) || "Team 2"}`,
      venue: venue || "",
      matchType: matchType || "T20",
      // The validator lets `totalOvers` through only with matchType "Custom";
      // every other type sets its own overs in the pre-save hook (T1.3).
      ...(totalOvers !== undefined ? { totalOvers } : {}),
      maxBowlerOvers: maxBowlerOvers ?? null,
      ballType: ballType ?? (matchType === "Tape Ball" ? "tape" : null),
      ...(sideSize !== undefined ? { playersPerSide: sideSize } : {}),
      startAt,
      teams,
      event: eventId || null,
      tournament: tournamentId || null,
      series: targetSeries ? String(targetSeries._id) : "",
      seriesMatchNumber: nextSeriesNumber,
      useAiCommentary: useAiCommentary === true,
      // The tenant key is stamped here, from the authorized organization. A
      // guest team playing in the host's tournament still gets the host's ref.
      organizationRef: req.org._id,
      organization: req.org.name || "",
      status: "upcoming",
      innings: buildMatchInnings(teams),
      ...(opponentClub
        ? {
          opponentRequest: {
            organization: opponentClub._id,
            team: opponentClub.teamId,
            status: "pending",
            requestedBy: req.user?._id || null,
            requestedAt: new Date(),
          },
        }
        : {}),
    });

    if (eventId) {
      await Event.updateOne({ _id: eventId, organization: req.org._id }, { $addToSet: { matches: match._id } });
    }
    if (tournamentId) {
      await Tournament.updateOne(
        { _id: tournamentId, organizationRef: req.org._id },
        { $addToSet: { matches: match._id } },
      );
    }

    await recordAudit({
      req,
      organization: req.org._id,
      action: "match.created",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: {
        teams: teams.map(String),
        eventId: eventId || null,
        ...(guest ? { guestOpponent: guest.team.name, guestCreated: guest.created } : {}),
        ...(opponentClub ? { requestTo: String(opponentClub._id) } : {}),
      },
    });

    if (opponentClub) {
      // A request is private until the other club accepts: no public
      // broadcast yet, only a notice to that club.
      await notifyMatchRequest({ host: req.org, opponentClub, match });
    } else {
      emitToAll("match:created", { _id: match._id, title: match.title });
      emitToAll("match:updateList");
    }

    const populated = await Match.findById(match._id)
      .select(MATCH_SUMMARY_FIELDS)
      .populate("teams", "name shortName logo isGuest")
      .populate("event", "name shortName")
      .populate("opponentRequest.organization", "name")
      .lean();

    res.status(201).json({ match: matchSummary(populated) });
  } catch (error) {
    sendError(res, error, "Failed to create the fixture");
  }
};

/**
 * Other clubs' teams this club may ask for a match (QA gap 2): public,
 * non-guest teams of an active club other than this one, found by team or
 * club name. Only what the picker shows is returned.
 */
export const searchOpponentTeams = async (req, res) => {
  try {
    const term = String(req.query?.search || "").trim();
    if (term.length < 2) return res.status(200).json({ items: [] });
    const pattern = { $regex: escapeRegex(term), $options: "i" };
    const clubs = await TeamOrganization.find({ name: pattern, isActive: { $ne: false }, _id: { $ne: req.org._id } })
      .select("_id")
      .limit(50)
      .lean();
    const teams = await Team.find({
      $and: [
        { $or: [{ name: pattern }, { organizationRef: { $in: clubs.map((club) => club._id) } }] },
        { organizationRef: { $nin: [null, req.org._id] } },
        { isGuest: { $ne: true } },
        publicTeamClause(),
      ],
    })
      .select("_id name shortName logo organizationRef")
      .populate("organizationRef", "name isActive")
      .sort({ name: 1 })
      .limit(40)
      .lean();
    const items = teams
      .filter((team) => team.organizationRef?._id && team.organizationRef.isActive !== false)
      .slice(0, 20)
      .map((team) => ({
        _id: team._id,
        name: team.name,
        shortName: team.shortName || "",
        logo: team.logo || "",
        club: { _id: team.organizationRef._id, name: team.organizationRef.name || "" },
      }));
    res.status(200).json({ items });
  } catch (error) {
    res.status(500).json({ message: "Could not search for teams" });
  }
};

/**
 * The asked club accepts or declines a match request. Only a member of that
 * club whose role may create matches answers, and only once. Accepting makes
 * the fixture public and lets both clubs set it up; declining calls it off.
 */
export const respondToMatchRequest = async (req, res) => {
  try {
    const accept = req.body.decision === "accept";
    const match = await Match.findOne({ _id: req.params.matchId, "opponentRequest.organization": req.org._id })
      .select("title status opponentRequest organizationRef")
      .lean();
    if (!match) return matchNotFound(res);
    if (match.opponentRequest.status !== "pending") {
      return res.status(409).json({ message: "This match request was already answered.", code: "MATCH_REQUEST_ANSWERED" });
    }
    if (match.status === "abandoned") {
      return res.status(409).json({ message: "The host club called this match off.", code: "MATCH_REQUEST_CALLED_OFF" });
    }

    const now = new Date();
    const updated = await Match.findOneAndUpdate(
      { _id: match._id, "opponentRequest.organization": req.org._id, "opponentRequest.status": "pending" },
      {
        $set: {
          "opponentRequest.status": accept ? "accepted" : "declined",
          "opponentRequest.respondedBy": req.user?._id || null,
          "opponentRequest.respondedAt": now,
          ...(accept ? {} : { status: "abandoned" }),
        },
      },
      { new: true },
    )
      .select(MATCH_SUMMARY_FIELDS)
      .populate("teams", "name shortName logo")
      .populate("event", "name shortName")
      .populate("organizationRef", "name")
      .populate("opponentRequest.organization", "name")
      .lean();
    if (!updated) {
      return res.status(409).json({ message: "This match request was already answered.", code: "MATCH_REQUEST_ANSWERED" });
    }

    await recordAudit({
      req,
      organization: req.org._id,
      action: accept ? "match.request_accepted" : "match.request_declined",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { host: String(match.organizationRef) },
    });
    if (accept) emitToAll("match:created", { _id: updated._id, title: updated.title });
    emitToAll("match:updateList");

    const host = updated.organizationRef;
    res.status(200).json({
      match: {
        ...matchSummary(updated),
        isAway: true,
        host: host ? { _id: host._id || host, name: host.name || "" } : null,
      },
    });
  } catch (error) {
    sendError(res, error, "Could not answer the match request");
  }
};

export const updateOrgMatch = async (req, res) => {
  try {
    const match = await Match.findOne({ _id: req.params.matchId, organizationRef: req.org._id });
    if (!match) return matchNotFound(res);

    const { teams, status, series, seriesMatchNumber, playersPerSide: sideSize, ...rest } = req.body;

    // Changing the sides of a fixture is only sane before anybody has scored in
    // it: `innings` is seeded with the two team ids, so re-pointing the fixture
    // afterwards would leave the scorecard attributing runs to a team that is no
    // longer playing.
    let targetSeries = null;
    if (series !== undefined) {
      targetSeries = await resolveMatchSeries(req.org._id, series);
    } else if (teams && match.series) {
      targetSeries = await resolveMatchSeries(req.org._id, match.series);
    }

    if (teams) {
      if (hasRecordedScore(match)) {
        return res.status(409).json({
          message: "The teams cannot be changed once the match has a score",
          code: "MATCH_ALREADY_SCORED",
        });
      }
      await assertFixtureTeams(req.org._id, teams, match.tournament);
      if (targetSeries) assertTeamsInSeries(targetSeries, teams);
      match.teams = teams;
      match.innings = [
        { team: teams[0], status: "upcoming" },
        { team: teams[1], status: "upcoming" },
      ];
    } else if (targetSeries) {
      // The teams are not changing, but the fixture is entering a series (or
      // staying in one); it still has to be one of that series' sides.
      assertTeamsInSeries(targetSeries, (match.teams || []).map(String));
    }

    if (series !== undefined) {
      match.series = targetSeries ? String(targetSeries._id) : "";
      if (!match.series) match.seriesMatchNumber = null;
    }
    if (seriesMatchNumber !== undefined && match.series) {
      match.seriesMatchNumber = seriesMatchNumber;
    }

    if (sideSize !== undefined) {
      if (sideSize !== playersPerSide(match) && hasRecordedScore(match)) {
        return res.status(409).json({
          message: "The number of players a side cannot be changed once the match has a score",
          code: "MATCH_ALREADY_SCORED",
        });
      }
      match.playersPerSide = sideSize;
    }

    if (status && status !== match.status) {
      // "abandoned" is allowed even with a partial score on the board — calling
      // off a rained-out match is exactly when it is needed.
      match.status = status;
    }

    for (const [key, value] of Object.entries(rest)) {
      if (value === undefined) continue;
      match[key] = value;
    }

    await match.save();
    await recordAudit({
      req,
      organization: req.org._id,
      action: "match.updated",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { fields: Object.keys(req.body) },
    });
    emitToAll("match:updateList");

    res.status(200).json({ match: matchSummary(match) });
  } catch (error) {
    sendError(res, error, "Failed to update the fixture");
  }
};

export const deleteOrgMatch = async (req, res) => {
  try {
    const match = await Match.findOne({ _id: req.params.matchId, organizationRef: req.org._id });
    if (!match) return matchNotFound(res);

    if (hasRecordedScore(match)) {
      return res.status(409).json({
        message: "A match with a recorded score cannot be deleted; abandon it instead",
        code: "MATCH_ALREADY_SCORED",
      });
    }

    await Match.deleteOne({ _id: match._id });
    // Officials, commentary and any other per-match rows go with it (B16).
    await deleteMatchData([match._id]);
    if (match.event) {
      await Event.updateOne({ _id: match.event }, { $pull: { matches: match._id } });
    }

    await recordAudit({
      req,
      organization: req.org._id,
      action: "match.deleted",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
    });
    emitToAll("match:updateList");

    res.status(200).json({ message: "Fixture deleted" });
  } catch (error) {
    sendError(res, error, "Failed to delete the fixture");
  }
};

export const setOrgMatchSquads = async (req, res) => {
  try {
    const match = await Match.findOne({ _id: req.params.matchId, organizationRef: req.org._id });
    if (!match) return matchNotFound(res);

    const { squads } = req.body;
    const fixtureTeams = (match.teams || []).map((team) => String(team._id || team));

    for (const squad of squads) {
      if (!fixtureTeams.includes(squad.team)) {
        return res.status(422).json({
          message: "A squad can only be set for one of the two teams in this fixture",
          code: "SQUAD_TEAM_NOT_IN_MATCH",
        });
      }
    }

    // Every named player must be on that team's roster. Without this, the
    // self-service endpoint would be a way to nominate a player who has never
    // played for the side — and to make a name appear on a scorecard.
    const teamIds = squads.map((squad) => squad.team);
    const playerIds = [...new Set(squads.flatMap((squad) => squad.players))];
    const teams = await Team.find({ _id: { $in: teamIds }, organizationRef: req.org._id })
      .select("players")
      .lean();
    const rosterById = new Map(teams.map((team) => [String(team._id), new Set((team.players || []).map(String))]));

    const outsiders = [];
    for (const squad of squads) {
      const roster = rosterById.get(squad.team);
      for (const playerId of squad.players) {
        if (!roster || !roster.has(playerId)) outsiders.push(playerId);
      }
    }
    if (outsiders.length) {
      return res.status(422).json({
        message: "Some players are not on the team roster; add them to the team first",
        code: "SQUAD_PLAYER_NOT_IN_TEAM",
        playerIds: outsiders,
      });
    }

    // `squad15` is the field the existing scoring and Admin screens already read,
    // so self-service squads show up everywhere without a migration. The entry
    // for a team is replaced wholesale rather than merged, so a removed player
    // actually leaves the squad.
    match.squad15 = squads.map((squad) => ({
      team: squad.team,
      players: squad.players,
      captain: squad.captain || null,
      viceCaptain: squad.viceCaptain || null,
      wicketKeepers: squad.wicketKeepers || [],
    }));
    await match.save();

    await recordAudit({
      req,
      organization: req.org._id,
      action: "match.squads_updated",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { teams: teamIds.map(String), playerCount: playerIds.length },
    });

    res.status(200).json({ squads: match.squad15 });
  } catch (error) {
    sendError(res, error, "Failed to save the squads");
  }
};

// Phase 2: the per-match "12th Man" switch, set by the host organization. The
// platform master switch no longer gates an org match (see matchController),
// so this is the owner's own on/off for one fixture.
export const setOrgMatchTwelfthMan = async (req, res) => {
  try {
    const match = await Match.findOne({ _id: req.params.matchId, organizationRef: req.org._id });
    if (!match) return matchNotFound(res);

    const enabled = req.body?.enabled;
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ message: "`enabled` must be a boolean", code: "TWELFTH_MAN_BAD_VALUE" });
    }

    match.rules = {
      ...(match.rules?.toObject ? match.rules.toObject() : (match.rules || {})),
      twelfthManEnabled: enabled,
    };
    await match.save();

    await recordAudit({
      req,
      organization: req.org._id,
      action: "match.twelfth_man_updated",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { twelfthManEnabled: enabled },
    });

    res.status(200).json({ rules: match.rules });
  } catch (error) {
    sendError(res, error, "Failed to update the 12th Man rule");
  }
};

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
const eventSummary = (event) => ({
  _id: event._id,
  name: event.name,
  shortName: event.shortName,
  eventType: event.eventType,
  format: event.format,
  venue: event.venue,
  status: event.status,
  startDate: event.startDate,
  endDate: event.endDate,
  totalTeams: event.totalTeams,
  matchCount: (event.matches || []).length,
});

export const listOrgEvents = async (req, res) => {
  try {
    const events = await Event.find({ organization: req.org._id })
      .select(
        "name shortName eventType format venue status startDate endDate totalTeams matches createdBy createdAt updatedAt"
      )
      .sort({ startDate: -1, createdAt: -1 })
      .lean();
    res.status(200).json({ items: events.map(eventSummary), total: events.length });
  } catch (error) {
    res.status(500).json({ message: "Failed to load your events" });
  }
};

export const createOrgEvent = async (req, res) => {
  try {
    const { name, shortName, description, eventType, format, venue, startDate, endDate, totalTeams, address } =
      req.body;

    const event = await Event.create({
      name,
      shortName: shortName || "",
      description: description || "",
      eventType,
      format: format || "T20",
      venue: venue || "",
      startDate,
      endDate,
      totalTeams: eventType === "single-match" ? 2 : totalTeams || 0,
      address: address || { town: "", district: "", city: "", province: "" },
      // Both keys come from the authorized organization, never the body.
      organization: req.org._id,
      createdBy: req.user?._id || null,
      status: "upcoming",
    });

    await recordAudit({
      req,
      organization: req.org._id,
      action: "event.created",
      targetType: "event",
      targetId: event._id,
      targetLabel: event.name,
      metadata: { eventType, totalTeams: event.totalTeams },
    });

    res.status(201).json({ event: eventSummary(event) });
  } catch (error) {
    sendError(res, error, "Failed to create the event");
  }
};

export const updateOrgEvent = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.eventId, organization: req.org._id });
    if (!event) return eventNotFound(res);

    for (const [key, value] of Object.entries(req.body)) {
      if (value === undefined) continue;
      event[key] = value;
    }
    await event.save();

    await recordAudit({
      req,
      organization: req.org._id,
      action: "event.updated",
      targetType: "event",
      targetId: event._id,
      targetLabel: event.name,
      metadata: { fields: Object.keys(req.body) },
    });

    res.status(200).json({ event: eventSummary(event) });
  } catch (error) {
    sendError(res, error, "Failed to update the event");
  }
};

export const deleteOrgEvent = async (req, res) => {
  try {
    const event = await Event.findOne({ _id: req.params.eventId, organization: req.org._id });
    if (!event) return eventNotFound(res);

    // An event that already has fixtures is history; deleting it would orphan
    // matches that the organization still lists under Matches.
    if ((event.matches || []).length > 0) {
      return res.status(409).json({
        message: "This event still has fixtures; delete them first",
        code: "EVENT_HAS_MATCHES",
      });
    }

    await Event.deleteOne({ _id: event._id });
    await recordAudit({
      req,
      organization: req.org._id,
      action: "event.deleted",
      targetType: "event",
      targetId: event._id,
      targetLabel: event.name,
    });

    res.status(200).json({ message: "Event deleted" });
  } catch (error) {
    sendError(res, error, "Failed to delete the event");
  }
};

export default {
  listOrgMatches,
  createOrgMatch,
  searchOpponentTeams,
  respondToMatchRequest,
  updateOrgMatch,
  deleteOrgMatch,
  setOrgMatchSquads,
  setOrgMatchTwelfthMan,
  listOrgEvents,
  createOrgEvent,
  updateOrgEvent,
  deleteOrgEvent,
};
