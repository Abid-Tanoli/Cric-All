import Match from "../models/Match.js";
import { deleteMatchData } from "../services/matchData.js";
import Team from "../models/Team.js";
import User from "../models/User.js";
import Membership from "../models/Membership.js";
import Player from "../models/Player.js";
import mongoose from "mongoose";
import Event from "../models/Event.js";
import Tournament from "../models/Tournament.js";
import Partnership from "../models/Partnership.js";
import { getIO } from "../socket/socket.js";
import { getBallRunText, normalizeBallRunText } from "../utils/cricketHelpers.js";
import {
  matchHiddenTeamIds,
  reservedNamesMongoClause,
  isDraftMatchDoc,
  isUnconfirmedRequest,
  PUBLIC_MATCH_FILTER,
} from "../utils/publicProjection.js";
import { PERMISSIONS, roleHasPermission } from "../permissions/orgPermissions.js";
import { getPlatformSettings } from "../models/SystemSettings.js";
import { recordAudit } from "../utils/audit.js";
import { scoringClubIds, visitingClubTeams } from "../services/visitingClubs.js";
import TeamOrganization from "../models/TeamOrganization.js";
import { wrongTeamBatterProblem } from "../services/scoring/battingTeam.js";
import { buildMatchInnings, ensureMatchInnings } from "../utils/matchInnings.js";
import { playersPerSide } from "../utils/sideSize.js";
import { updateTournamentPoints } from "../services/tournamentService.js";
import { runPostMatchPipeline } from "../services/postMatch.js";
import { buildLocationFilterClauses } from "../services/locationService.js";
import { invalidFilterResponse, parseFilter, resolveTeamIds } from "../services/orgTypeFilterService.js";
import { matchAgeGroupClause, parseAgeGroupFilter } from "../services/ageGroupFilterService.js";

const normalStatus = (status = "upcoming") => (status === "innings-break" ? "innings_break" : status);

// The public match routes are token-optional; only a platform admin may read a
// manual draft before it is published, or a match request another club has
// not accepted (the two clubs see it through their own fixture lists).
const canSeeDrafts = (req) => req?.principalType === "admin";
export const isPrivateDraft = (req, match) =>
  (isDraftMatchDoc(match) || isUnconfirmedRequest(match)) && !canSeeDrafts(req);
const legalMatchStatuses = [
  "upcoming",
  "toss_done",
  "live",
  "innings_break",
  "innings-break",
  "completed",
  "abandoned",
  "postponed",
  "pending_tie_resolution",
  "super_over",
];
const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const idOf = (value) => String(value?._id || value || "");
const sameId = (a, b) => idOf(a) && idOf(a) === idOf(b);
const displayName = (entity, fallback = "Unknown") => entity?.name || entity?.shortName || entity?.fullName || fallback;

/**
 * Setup-time invariant: the XI, the 12th Man and the Super Sub are disjoint.
 * Deliberately NOT a schema hook — the impact-player swap moves the nominated
 * 12th Man into the XI and keeps the historical record, so a global validator
 * would break live scoring. Setup controllers call this before saving instead.
 */
function validateRoleSelections(match) {
  const xiByTeam = new Map((match.playingXI || []).map((entry) => [
    idOf(entry.team),
    new Set((entry.players || []).map(idOf)),
  ]));
  const twelfthByTeam = new Map((match.twelfthMan || []).map((entry) => [idOf(entry.team), idOf(entry.player)]));
  const superSubByTeam = new Map((match.superSub || []).map((entry) => [idOf(entry.team), idOf(entry.player)]));

  for (const [teamId, playerId] of twelfthByTeam) {
    if (xiByTeam.get(teamId)?.has(playerId)) {
      return { message: "The nominated 12th Man must be outside the Playing XI.", code: "TWELFTH_MAN_IN_XI" };
    }
    if (superSubByTeam.get(teamId) === playerId) {
      return { message: "A player cannot be both 12th Man and Super Sub.", code: "MATCH_ROLE_OVERLAP" };
    }
  }
  for (const [teamId, playerId] of superSubByTeam) {
    if (xiByTeam.get(teamId)?.has(playerId)) {
      return { message: "The nominated Super Sub must be outside the Playing XI.", code: "SUPER_SUB_IN_XI" };
    }
  }
  // The same person may not hold a role for two different teams either.
  const roles = [...twelfthByTeam.values(), ...superSubByTeam.values()].filter(Boolean);
  if (new Set(roles).size !== roles.length) {
    return { message: "A player may hold only one 12th Man or Super Sub role.", code: "MATCH_ROLE_OVERLAP" };
  }
  return null;
}

/**
 * P4: every player id the match itself names — a named XI, the squad15, the
 * bowling XI, the twelfth man, the impact players, and everyone who batted,
 * bowled or was dismissed. A paper match has no Player.team links, so this is
 * what proves someone took part.
 */
const matchStarters = (match) => {
  const ids = new Set();
  const add = (value) => {
    const id = idOf(value);
    if (id) ids.add(id);
  };
  const addXis = (groups) => (groups || []).forEach((group) => (group?.players || []).forEach(add));
  addXis(match?.playingXI);
  addXis(match?.squad15);
  addXis(match?.bowlingXI);
  (match?.twelfthMan || []).forEach((entry) => add(entry?.player));
  (match?.impactPlayers || []).forEach((entry) => { add(entry?.player); add(entry?.replaces); });
  (match?.innings || []).forEach((innings) => {
    (innings?.batting || []).forEach((row) => add(row?.player));
    (innings?.bowling || []).forEach((row) => add(row?.player));
    (innings?.fallOfWickets || []).forEach((row) => add(row?.player));
    (innings?.partnerships || []).forEach((row) => { add(row?.batsman1); add(row?.batsman2); });
  });
  return ids;
};
const formatOversFromBalls = (balls = 0) => `${Math.floor(toNumber(balls) / 6)}.${toNumber(balls) % 6}`;
const formatBowlerOvers = (row = {}) => {
  if (toNumber(row.balls) > 0) return formatOversFromBalls(row.balls);
  return `${toNumber(row.overs)}.0`;
};
const inningsScore = (innings) => `${toNumber(innings?.runs)}/${toNumber(innings?.wickets)} (${formatOversFromBalls(innings?.balls)} ov)`;

const playerPayload = (player) => ({
  _id: player?._id || player,
  name: player?.name || "Unknown",
  role: player?.role || player?.playingRole || "",
  playingRole: player?.playingRole || player?.role || "",
  battingPosition: player?.battingPosition || ""
});

// The match setup screen must offer the whole competition squad, not just the
// handful of Player documents that happen to be linked from Team.players. The
// source order is explicit: tournament squad -> event squad -> team roster.
const squadEntryPlayers = (entries, team) => {
  const entry = (entries || []).find((row) => sameId(row.team, team));
  return (entry?.players || []).filter(Boolean);
};

const hasDuplicateIds = (ids) =>
  new Set((ids || []).map((id) => idOf(id).toLowerCase())).size !== (ids || []).length;

const isInSquad = (squad, playerId) =>
  squad.players.some((player) => sameId(player, playerId));

const isInMatchSquad = (match, teamId, squad, playerId) => {
  const selectedSquad = (match.squad15 || []).find((entry) => sameId(entry.team, teamId));
  // A configured squad narrows the choice, but an empty squad entry must not:
  // single matches (no tournament/event squad) never need the optional 15 step,
  // so `squad15` stays empty and the team roster is the whole pool.
  const squadIsEmpty = !selectedSquad || (selectedSquad.players || []).length === 0;
  return isInSquad(squad, playerId) &&
    (squadIsEmpty || selectedSquad.players.some((player) => sameId(player, playerId)));
};

const resolveTeamSquad = ({ team, tournament, event }) => {
  const candidates = [
    { source: "tournament", players: squadEntryPlayers(tournament?.tournamentSquads, team) },
    { source: "event", players: squadEntryPlayers(event?.eventSquads, team) },
    { source: "roster", players: team?.players || [] },
  ];
  const chosen = candidates.find((candidate) => candidate.players.length > 0);
  return chosen || { source: "roster", players: [] };
};

const loadTeamSquad = async (match, teamId) => {
  const [team, tournament, event] = await Promise.all([
    Team.findById(teamId).select("players").lean(),
    match.tournament
      ? Tournament.findById(match.tournament).select("tournamentSquads").lean()
      : null,
    match.event
      ? Event.findById(match.event).select("eventSquads").lean()
      : null,
  ]);
  const squad = resolveTeamSquad({ team, tournament, event });
  if (squad.players.length > 0) return squad;

  const teamPlayers = await Player.find({ team: teamId })
    .select("name role playingRole battingPosition")
    .lean();
  return { source: "roster", players: teamPlayers };
};

const populateMatch = (query) => {
  return query.lean()
    .populate({
      path: "teams",
      select: "name shortName logo players isGuest",
      populate: { path: "players", select: "name playingRole role battingPosition" }
    })
    .populate({
      path: 'tournament',
      select: 'name shortName pointsTable',
      populate: { path: 'pointsTable.team', select: 'name shortName logo' }
    })
    .populate("innings.team", "name shortName")
    .populate("innings.batting.player", "name playingRole role battingPosition")
    .populate("innings.bowling.player", "name playingRole role battingPosition")
    .populate("innings.currentBatsman1", "name playingRole role battingPosition")
    .populate("innings.currentBatsman2", "name playingRole role battingPosition")
    .populate("innings.onStrikeBatsman", "name playingRole role battingPosition")
    .populate("innings.currentBowler", "name playingRole role battingPosition")
    .populate("innings.fallOfWickets.player", "name playingRole role battingPosition")
    .populate("innings.partnerships.batsman1", "name playingRole role battingPosition")
    .populate("innings.partnerships.batsman2", "name playingRole role battingPosition")
    .populate("result.winner", "name shortName")
    .populate("tossWinner", "name shortName")
    .populate("manOfMatch", "name playingRole role battingPosition")
    .populate("playingXI.players", "name playingRole role battingPosition")
    .populate("playingXI.team", "name shortName logo")
    .populate("squad15.players", "name playingRole role battingPosition")
    .populate("squad15.team", "name shortName logo")
    .populate("squad15.captain", "name playingRole role battingPosition")
    .populate("squad15.viceCaptain", "name playingRole role battingPosition")
    .populate("squad15.wicketKeepers", "name playingRole role battingPosition")
    .populate("twelfthMan.team", "name shortName logo")
    .populate("twelfthMan.player", "name playingRole role battingPosition")
    .populate("impactPlayers.team", "name shortName logo")
    .populate("impactPlayers.player", "name playingRole role battingPosition")
    .populate("impactPlayers.replaces", "name playingRole role battingPosition")
    .populate("bowlingXI.players", "name playingRole role battingPosition")
    .populate("bowlingXI.team", "name shortName logo")
    .populate("teamRoles.captain", "name playingRole role battingPosition")
    .populate("teamRoles.viceCaptain", "name playingRole role battingPosition")
    .populate("teamRoles.wicketKeepers", "name playingRole role battingPosition");
};

const populateMatchList = (query) => {
  return query
    .select([
      "title",
      "matchNumber",
      "venue",
      "matchType",
      "matchCategory",
      "matchSubcategory",
      "category",
      "subCategory",
      "ageGroup",
      "organization",
      "organizationRef",
      "address",
      "tournament",
      "stage",
      "stageLabel",
      "source",
      "assignedScorers",
      "totalOvers",
      "startAt",
      "teams",
      "innings.team",
      "innings.runs",
      "innings.wickets",
      "innings.overs",
      "innings.balls",
      "innings.status",
      "innings.target",
      "innings.runRate",
      "innings.requiredRunRate",
      "currentInnings",
      "status",
      "result",
      "tossWinner",
      "tossDecision",
      "manOfMatch",
      "series",
      "seriesMatchNumber",
      "slug",
      "resultText",
      "statusText",
      "isFeatured",
      "createdAt",
      "updatedAt"
    ].join(" "))
    .populate("teams", "name shortName logo")
    .populate("tournament", "name shortName slug type")
    .populate("innings.team", "name shortName logo")
    .populate("result.winner", "name shortName logo")
    .populate("tossWinner", "name shortName")
    .populate("manOfMatch", "name playingRole role battingPosition");
};

const matchRoom = (matchId) => `match-${matchId}`;
const isTransientDbError = (error) => (
  error?.name === "MongooseError" ||
  error?.name === "MongoServerSelectionError" ||
  error?.name === "MongoNetworkTimeoutError" ||
  /timed out|buffering|not connected/i.test(error?.message || "")
);

export const getMatches = async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 250, 1), 500);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const skip = (page - 1) * limit;
    const query = {};
    let orgTypeValues;
    let ageGroupValues;
    try {
      orgTypeValues = parseFilter(req.query.orgType);
      ageGroupValues = parseAgeGroupFilter(req.query.ageGroup);
    } catch (error) {
      return invalidFilterResponse(res, error);
    }
    const teamIdsForOrgType = await resolveTeamIds(orgTypeValues);
    const ageGroupClause = await matchAgeGroupClause(ageGroupValues);

    if (req.query.status) {
      const statuses = String(req.query.status)
        .split(",")
        .map((status) => status.trim())
        .filter(Boolean);
      if (statuses.length) query.status = { $in: statuses };
    }

    const seriesFilter = req.query.series || req.query.seriesId;
    if (seriesFilter) query.series = seriesFilter;
    if (req.query.tournament) query.tournament = req.query.tournament;
    if (!canSeeDrafts(req)) Object.assign(query, PUBLIC_MATCH_FILTER);

    // Fix B: the public match feed omits matches that involve a hidden team or
    // a fixture. Org-scoped reads (`GET /organizations/:id/matches`) live in
    // `orgMatchesController` and are not filtered — that is a member's view.
    // Guest opponents are private teams, but their matches are public.
    const excluded = await matchHiddenTeamIds();
    const andClauses = [reservedNamesMongoClause("title")];
    if (excluded.length) andClauses.push({ teams: { $nin: excluded } });
    if (teamIdsForOrgType) andClauses.push({ teams: { $in: teamIdsForOrgType } });
    // T8.3: the match's own age group or one of its teams' (ageGroupFilterService).
    if (ageGroupClause) andClauses.push(ageGroupClause);
    // Matches can carry their own venue location, or inherit the tournament's.
    // Filtering is deliberately strict on the match's own stored branch; the
    // tournament filter is applied by the caller with ?tournament=.
    const locationClauses = await buildLocationFilterClauses(req.query);
    if (locationClauses.length) andClauses.push(...locationClauses);
    query.$and = andClauses;

    const matches = await populateMatchList(Match.find(query))
      .sort({ startAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .maxTimeMS(5000)
      .lean();

    res.status(200).json(normalizeBallRunText(matches));
  } catch (error) {
    console.error("Error fetching matches:", error);
    if (isTransientDbError(error)) {
      return res.status(200).json([]);
    }
    res.status(500).json({
      message: "Failed to fetch matches",
      error: error.message
    });
  }
};

export const getMatch = async (req, res) => {
  try {
    const match = await populateMatch(Match.findById(req.params.id));

    if (!match || isPrivateDraft(req, match)) {
      return res.status(404).json({ message: "Match not found" });
    }

    res.status(200).json(normalizeBallRunText(match));
  } catch (error) {
    console.error("Error fetching match:", error);
    res.status(500).json({
      message: "Failed to fetch match",
      error: error.message
    });
  }
};

export const createMatch = async (req, res) => {
  try {
    const { 
      title, venue, matchType, matchCategory, matchSubcategory, startAt, teams, 
      powerplayConfig, series, seriesMatchNumber,
      category, subCategory, ageGroup, organization, address, useAiCommentary
    } = req.body;

    if (useAiCommentary !== undefined && typeof useAiCommentary !== "boolean") {
      return res.status(400).json({ message: "useAiCommentary must be a boolean" });
    }

    if (!teams || teams.length !== 2) {
      return res.status(400).json({
        message: "Exactly 2 teams are required"
      });
    }

    if (teams[0] === teams[1]) {
      return res.status(400).json({
        message: "Teams must be different"
      });
    }

    const team1 = await Team.findById(teams[0]);
    const team2 = await Team.findById(teams[1]);

    if (!team1 || !team2) {
      return res.status(404).json({
        message: "One or both teams not found"
      });
    }

    const innings = buildMatchInnings(teams);

    const match = new Match({
      title: title || `${team1.name} vs ${team2.name}`,
      venue: venue || "",
      matchType: matchType || "T20",
      matchCategory: matchCategory || category || "Other",
      category: category || matchCategory || "Other",
      subCategory: subCategory || "",
      ageGroup: ageGroup || "Open",
      organization: organization || "",
      address: address || { town: "", district: "", city: "", province: "", country: "Pakistan" },
      tournament: req.body.tournamentId || null,
      startAt,
      teams,
      innings,
      status: "upcoming",
      powerplayConfig: powerplayConfig || { enabled: false, overs: 0 },
      series: series || "",
      seriesMatchNumber: seriesMatchNumber || null,
      useAiCommentary: useAiCommentary === true,
      // Per-match "12th Man" override. Omitted -> null (inherit from tournament).
      rules: req.body.rules && "twelfthManEnabled" in req.body.rules
        ? { twelfthManEnabled: req.body.rules.twelfthManEnabled === true }
        : undefined,
    });

    await match.save({ validateModifiedOnly: true });

    // Link match to tournament if provided
    if (req.body.tournamentId) {
      await Tournament.findByIdAndUpdate(req.body.tournamentId, {
        $push: { matches: match._id }
      });
    }

    await match.populate("teams", "name shortName logo");
    await match.populate("innings.team", "name shortName");

    try {
      const io = getIO();
      io.emit("match:created", match);
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(201).json({
      match,
      message: "Match created successfully"
    });
  } catch (error) {
    console.error("Error creating match details:", error);
    res.status(400).json({
      message: error.message || "Failed to create match",
      error: error.message
    });
  }
};

export const updateMatch = async (req, res) => {
  try {
    const { title, venue, matchType, totalOvers, startAt, teams, status, powerplayConfig, series, seriesMatchNumber } = req.body;

    if (req.body.useAiCommentary !== undefined && typeof req.body.useAiCommentary !== "boolean") {
      return res.status(400).json({ message: "useAiCommentary must be a boolean" });
    }

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    if (teams && teams.length === 2) {
      if (teams[0] === teams[1]) {
        return res.status(400).json({
          message: "Teams must be different"
        });
      }

      const team1 = await Team.findById(teams[0]);
      const team2 = await Team.findById(teams[1]);

      if (!team1 || !team2) {
        return res.status(404).json({
          message: "One or both teams not found"
        });
      }

      if (match.innings.length >= 2) {
        match.innings[0].team = teams[0];
        match.innings[1].team = teams[1];
      }

      match.teams = teams;
      match.title = title || `${team1.name} vs ${team2.name}`;
    }

    if (title !== undefined) match.title = title;
    if (venue !== undefined) match.venue = venue;
    if (matchType !== undefined) match.matchType = matchType;
    if (totalOvers !== undefined) match.totalOvers = totalOvers;
    if (startAt !== undefined) match.startAt = startAt;
    if (status !== undefined) match.status = status;
    if (powerplayConfig !== undefined) match.powerplayConfig = powerplayConfig;
    if (series !== undefined) match.series = series;
    if (seriesMatchNumber !== undefined) match.seriesMatchNumber = seriesMatchNumber;
    if (req.body.useAiCommentary !== undefined) match.useAiCommentary = req.body.useAiCommentary;
    if (req.body.rules && "twelfthManEnabled" in req.body.rules) {
      match.rules = { twelfthManEnabled: req.body.rules.twelfthManEnabled === true };
    }

    await match.save({ validateModifiedOnly: true });

    if (totalOvers !== undefined && match.innings[1]) {
      const inn2 = match.innings[1];
      if (inn2.status === "live" || inn2.status === "completed") {
        const totalBallsFaced = inn2.balls || 0;
        const remainingOvers = Math.max(totalOvers - Math.floor(totalBallsFaced / 6) - (totalBallsFaced % 6) / 6, 0);
        const remainingRuns = (inn2.target || 0) - (inn2.runs || 0);
        inn2.requiredRunRate = remainingOvers > 0 ? (remainingRuns / remainingOvers).toFixed(2) : 0;
      }
    }

    await match.populate("teams", "name shortName logo");
    await match.populate("innings.team", "name shortName");

    try {
      const io = getIO();
      io.emit("match:updated", match);
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "Match updated successfully"
    });
  } catch (error) {
    console.error("Error updating match:", error);
    res.status(400).json({
      message: "Failed to update match",
      error: error.message
    });
  }
};

/**
 * Scoring-screen toggle. The route is guarded by requireMatchScoreAccess, so
 * the people who can score this fixture (platform admin, org owner/admin/
 * manager and that match's score_handler) can change it; viewers and players
 * cannot. `match:updated` is the event every scoring screen already listens to,
 * so other scorers pick up the new value on the next refresh from that event.
 */
export const setMatchAiCommentary = async (req, res) => {
  try {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    match.useAiCommentary = req.body.useAiCommentary;
    await match.save({ validateModifiedOnly: true });

    try {
      const io = getIO();
      io.emit("match:updated", match);
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "AI commentary updated for this match"
    });
  } catch (error) {
    console.error("Error updating AI commentary:", error);
    res.status(400).json({ message: "Failed to update AI commentary", error: error.message });
  }
};

export const deleteMatch = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const wasManual = match.source === "manual";
    const tournamentId = idOf(match.tournament) || null;
    await Match.findByIdAndDelete(req.params.id);
    // Its balls, deliveries, commentary and other per-match rows go with it (B16).
    await deleteMatchData([match._id]);

    // Keep the tournament's fixture list and points table consistent with the
    // delete (previously an orphaned id lingered in Tournament.matches).
    if (tournamentId) {
      try {
        await Tournament.updateOne({ _id: tournamentId }, { $pull: { matches: match._id } });
        updateTournamentPoints(tournamentId);
      } catch (syncError) {
        console.log("[TournamentSync] delete cleanup failed:", syncError.message);
      }
    }

    try {
      const io = getIO();
      io.emit("match:deleted", { id: req.params.id });
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    if (wasManual) {
      recordAudit({
        req,
        action: "match.manual_deleted",
        targetType: "match",
        targetId: match._id,
        targetLabel: match.title,
        metadata: { tournamentId },
      });
    }

    res.status(200).json({ message: "Match deleted successfully" });
  } catch (error) {
    console.error("Error deleting match:", error);
    res.status(500).json({
      message: "Failed to delete match",
      error: error.message
    });
  }
};

export const setMOM = async (req, res) => {
  try {
    const { playerId } = req.body;

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    // P4: the player of the match is a post-match honour, so it can only be
    // set once the match is actually finished. Scoring a live game and
    // awarding the prize are different moments.
    if (match.status !== "completed") {
      return res.status(400).json({
        message: "Player of the match can only be set once the match is completed.",
        code: "MOM_REQUIRES_COMPLETED_MATCH",
      });
    }

    // P4: an empty/absent playerId clears the honour; anything else must name a
    // player who actually took part. Without this a stray id would surface as a
    // blank "Player of the Match" on the public scorecard.
    const cleaned = playerId == null ? "" : String(playerId).trim();
    if (!cleaned) {
      match.manOfMatch = null;
    } else {
      if (!mongoose.isValidObjectId(cleaned)) {
        return res.status(400).json({ message: "That player id is not valid.", code: "MOM_INVALID_PLAYER" });
      }
      // A player "took part" if the match names them in a squad or an innings,
      // or if their own team link points at one of the two teams. Checking only
      // Player.team would wrongly refuse a paper match, where the roster is
      // recorded on the match itself.
      const teamIds = (match.teams || []).map((team) => team?._id || team);
      const referenced = matchStarters(match).has(cleaned);
      const onTeam = referenced
        ? true
        : !!(await Player.exists({ _id: cleaned, team: { $in: teamIds } }));
      if (!onTeam) {
        return res.status(400).json({
          message: "The player of the match must belong to one of the two teams.",
          code: "MOM_PLAYER_NOT_IN_MATCH",
        });
      }
      match.manOfMatch = cleaned;
    }

    await match.save({ validateModifiedOnly: true });

    await match.populate("manOfMatch", "name role");
    await match.populate("teams", "name shortName logo");

    // B22: awaited, so the audit row exists when the answer goes out. Without the
    // await a test that reads it straight after the request failed now and then.
    // recordAudit never throws (it logs a failed write), so this adds no failure.
    await recordAudit({
      req,
      action: "match.mom_set",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: {
        playerOfMatch: match.manOfMatch?._id || match.manOfMatch || null,
        via: req.matchAccess?.via || "unknown",
      },
    });

    try {
      const io = getIO();
      io.emit("match:updated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "Man of the Match set successfully"
    });
  } catch (error) {
    console.error("Error setting MOM:", error);
    res.status(400).json({
      message: "Failed to set Man of the Match",
      error: error.message
    });
  }
};

/**
 * P2: assign the scorer(s) for one match.
 *
 * A non-empty list restricts who may open the scoring screen for this fixture
 * to those users (plus the club's owners/admins/managers and platform admins).
 * An empty list clears the restriction and restores the org-wide score_match
 * rule. `assignedScorers` is the single source of truth read by matchAccess.
 */
export const setMatchScorers = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ message: "Match not found" });

    const raw = req.body?.scorerIds ?? req.body?.userIds ?? req.body?.scorers ?? [];
    const list = (Array.isArray(raw) ? raw : [raw])
      .filter((value) => value != null && value !== "")
      .map((value) => String(value?._id || value));
    const unique = [...new Set(list)];

    for (const id of unique) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: `Not a valid user id: ${id}` });
      }
    }

    const users = unique.length
      ? await User.find({ _id: { $in: unique } }).select("name email")
      : [];
    if (users.length !== unique.length) {
      return res.status(400).json({ message: "One or more scorers do not exist" });
    }

    // A club fixture may only be run by members of the clubs playing it: the
    // host, or a visiting club whose own team is in the fixture (the host picks
    // the scorer; see services/visitingClubs.js). Platform admins keep their
    // existing ability to assign anybody to a match with no tenant. Permission
    // checks use the role map, never a hand-written list.
    if (match.organizationRef && unique.length) {
      const memberships = await Membership.find({
        organization: { $in: await scoringClubIds(match) },
        user: { $in: unique },
        status: "active",
      }).select("user roles").lean();
      const rolesByUser = new Map();
      for (const row of memberships) {
        const key = String(row.user);
        rolesByUser.set(key, [...(rolesByUser.get(key) || []), ...(row.roles || [])]);
      }

      const outsiders = unique.filter((id) => !rolesByUser.has(id));
      if (outsiders.length) {
        return res.status(422).json({
          message: "Scorers must be active members of one of the clubs playing this match.",
          code: "MATCH_SCORER_NOT_MEMBER",
        });
      }
      const unprivileged = unique.filter(
        (id) => !roleHasPermission(rolesByUser.get(id) || [], PERMISSIONS.SCORE_MATCH)
      );
      if (unprivileged.length) {
        return res.status(422).json({
          message: "Scorers must have the Score Match permission in their club.",
          code: "MATCH_SCORER_NO_SCORE_PERMISSION",
        });
      }
    }

    match.assignedScorers = users.map((user) => user._id);
    await match.save({ validateModifiedOnly: true });

    recordAudit({
      req,
      action: "match.scorers_assigned",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { scorerIds: users.map((user) => String(user._id)) },
    });

    await match.populate("assignedScorers", "name email");
    await match.populate("teams", "name shortName logo");

    try {
      const io = getIO();
      io.emit("match:updated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      assignedScorers: match.assignedScorers,
      message: users.length
        ? "Scorer assigned successfully"
        : "Scorer assignment cleared",
    });
  } catch (error) {
    console.error("Error assigning scorers:", error);
    res.status(400).json({
      message: "Failed to assign scorers",
      error: error.message
    });
  }
};

/**
 * Read-only companion to the assignment route. The User app needs the current
 * ids (with names for the checkbox labels) before it can pre-check a panel.
 * The route is guarded with the same create_match rule as the PUT, so a
 * score_handler cannot use it to discover who is assigned.
 */
export const getMatchScorers = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .select("assignedScorers")
      .populate("assignedScorers", "name email");
    if (!match) return res.status(404).json({ message: "Match not found" });

    return res.status(200).json({
      matchId: match._id,
      assignedScorers: match.assignedScorers,
    });
  } catch (error) {
    console.error("Error reading scorers:", error);
    return res.status(400).json({ message: "Failed to read scorers", error: error.message });
  }
};

/**
 * Who the host may choose as scorer: the active members with Score Match in
 * the host club and in each visiting club (a club whose own team plays this
 * fixture). Same create_match gate as the assignment route. A visiting club's
 * members are listed by name only; their email stays with their own club.
 */
export const getMatchScorerCandidates = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id).select("organizationRef teams").lean();
    if (!match) return res.status(404).json({ message: "Match not found" });
    if (!match.organizationRef) return res.status(200).json({ matchId: match._id, candidates: [] });

    const hostId = String(match.organizationRef);
    const visiting = await visitingClubTeams(match);
    const clubIds = [hostId, ...new Set(visiting.values())];

    const [clubs, memberships] = await Promise.all([
      TeamOrganization.find({ _id: { $in: clubIds } }).select("name").lean(),
      Membership.find({ organization: { $in: clubIds }, status: "active" })
        .select("user organization roles")
        .populate("user", "name email")
        .lean(),
    ]);
    const clubName = new Map(clubs.map((club) => [String(club._id), club.name]));

    const candidates = [];
    const seen = new Set();
    // Host first, then the visiting clubs, so the list reads home then away.
    for (const clubId of clubIds) {
      for (const row of memberships) {
        if (String(row.organization) !== clubId || !row.user) continue;
        if (!roleHasPermission(row.roles || [], PERMISSIONS.SCORE_MATCH)) continue;
        const userId = String(row.user._id);
        if (seen.has(userId)) continue;
        seen.add(userId);
        const isHost = clubId === hostId;
        candidates.push({
          _id: userId,
          name: row.user.name || "",
          ...(isHost ? { email: row.user.email || "" } : {}),
          roles: row.roles || [],
          club: { _id: clubId, name: clubName.get(clubId) || "", isHost },
        });
      }
    }

    return res.status(200).json({ matchId: match._id, candidates });
  } catch (error) {
    console.error("Error reading scorer candidates:", error);
    return res.status(400).json({ message: "Failed to read scorer candidates", error: error.message });
  }
};

export const getMatchStats = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("teams", "name shortName")
      .populate("innings.batting.player", "name")
      .populate("innings.bowling.player", "name");

    if (!match || isPrivateDraft(req, match)) {
      return res.status(404).json({ message: "Match not found" });
    }

    const stats = {
      matchId: match._id,
      title: match.title,
      status: match.status,
      teams: match.teams,
      innings: match.innings.map(inn => ({
        team: inn.team,
        totalRuns: inn.runs,
        totalWickets: inn.wickets,
        overs: `${inn.overs}.${inn.balls}`,
        extras: inn.extras,
        topBatsmen: inn.batting
          .sort((a, b) => b.runs - a.runs)
          .slice(0, 3)
          .map(b => ({
            player: b.player,
            runs: b.runs,
            balls: b.balls,
            strikeRate: b.strikeRate
          })),
        topBowlers: inn.bowling
          .sort((a, b) => b.wickets - a.wickets)
          .slice(0, 3)
          .map(b => ({
            player: b.player,
            wickets: b.wickets,
            runs: b.runs,
            overs: b.overs,
            economy: b.economy
          }))
      })),
      result: match.result,
      manOfMatch: match.manOfMatch
    };

    res.status(200).json(stats);
  } catch (error) {
    console.error("Error fetching match stats:", error);
    res.status(500).json({
      message: "Failed to fetch match statistics",
      error: error.message
    });
  }
};

export const getMatchLiveStats = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate("teams", "name shortName")
      .populate("innings.team", "name shortName")
      .populate("innings.batting.player", "name playingRole role battingPosition")
      .populate("innings.bowling.player", "name playingRole role battingPosition");

    if (!match || isPrivateDraft(req, match)) {
      return res.status(404).json({ message: "Match not found" });
    }

    const battingRows = [];
    const bowlingRows = [];
    const matchTeams = (match.teams || []).map((team) => ({
      id: String(team?._id || team),
      name: displayName(team, ""),
    }));

    (match.innings || []).forEach((innings, index) => {
      const teamName = displayName(innings.team, `Innings ${index + 1}`);
      // A bowler (and a fielder) belongs to the side that is NOT batting. The
      // innings' team is the batting side, so it can never label a bowling row.
      const fieldingName =
        matchTeams.find((team) => team.id !== String(innings.team?._id || innings.team))?.name || teamName;
      (innings.batting || []).forEach((row) => {
        battingRows.push({
          playerId: row.player?._id || row.player,
          name: displayName(row.player, "Unknown"),
          team: teamName,
          runs: toNumber(row.runs),
          balls: toNumber(row.balls),
          fours: toNumber(row.fours),
          sixes: toNumber(row.sixes),
          sr: row.strikeRate ? toNumber(row.strikeRate).toFixed(2) : (row.balls ? ((toNumber(row.runs) / toNumber(row.balls)) * 100).toFixed(2) : "0.00")
        });
      });
      (innings.bowling || []).forEach((row) => {
        bowlingRows.push({
          playerId: row.player?._id || row.player,
          name: displayName(row.player, "Unknown"),
          team: fieldingName,
          overs: formatBowlerOvers(row),
          balls: toNumber(row.balls),
          maidens: toNumber(row.maidens),
          runs: toNumber(row.runs),
          wickets: toNumber(row.wickets),
          dotBalls: toNumber(row.dotBalls ?? row.dots),
          econ: row.economy ? toNumber(row.economy).toFixed(2) : (row.balls ? ((toNumber(row.runs) / toNumber(row.balls)) * 6).toFixed(2) : "0.00"),
          wides: toNumber(row.wides),
          noBalls: toNumber(row.noBalls)
        });
      });
    });

    res.status(200).json({
      matchId: match._id,
      status: normalStatus(match.status),
      currentInnings: match.currentInnings,
      currentInningsNumber: toNumber(match.currentInnings) + 1,
      topScorers: battingRows
        .sort((a, b) => b.runs - a.runs || b.sr - a.sr)
        .slice(0, 10),
      topBowlers: bowlingRows
        .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
        .slice(0, 10)
    });
  } catch (error) {
    console.error("Error fetching live stats:", error);
    res.status(500).json({
      message: "Failed to fetch live stats",
      error: error.message
    });
  }
};

export const getMatchSummary = async (req, res) => {
  try {
    const match = await populateMatch(Match.findById(req.params.id));

    if (!match || isPrivateDraft(req, match)) {
      return res.status(404).json({ message: "Match not found" });
    }

    const innings = (match.innings || []).map((inn, index) => ({
      innings: index + 1,
      team: displayName(inn.team, `Team ${index + 1}`),
      teamId: inn.team?._id || inn.team,
      score: `${toNumber(inn.runs)}/${toNumber(inn.wickets)}`,
      overs: formatOversFromBalls(inn.balls),
      extras: inn.extras || {},
      topBatsmen: [...(inn.batting || [])]
        .sort((a, b) => toNumber(b.runs) - toNumber(a.runs))
        .slice(0, 3)
        .map((row) => ({
          name: displayName(row.player, "Unknown"),
          runs: toNumber(row.runs),
          balls: toNumber(row.balls),
          fours: toNumber(row.fours),
          sixes: toNumber(row.sixes)
        })),
      topBowlers: [...(inn.bowling || [])]
        .sort((a, b) => toNumber(b.wickets) - toNumber(a.wickets) || toNumber(a.runs) - toNumber(b.runs))
        .slice(0, 3)
        .map((row) => ({
          name: displayName(row.player, "Unknown"),
          wickets: toNumber(row.wickets),
          runs: toNumber(row.runs),
          overs: formatBowlerOvers(row),
          economy: row.economy || "0.00"
        }))
    }));

    const topBatter = innings.flatMap((inn) => inn.topBatsmen).sort((a, b) => b.runs - a.runs)[0];
    const topBowler = innings.flatMap((inn) => inn.topBowlers).sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

    const keyMoments = [
      ...(match.highlights || []).map((item) => item.description).filter(Boolean),
      topBatter?.runs >= 50 ? `${topBatter.name} scored ${topBatter.runs} from ${topBatter.balls} balls` : "",
      topBowler?.wickets >= 3 ? `${topBowler.name} took ${topBowler.wickets}/${topBowler.runs}` : ""
    ].filter(Boolean).slice(0, 8);

    res.status(200).json({
      matchId: match._id,
      status: normalStatus(match.status),
      result: match.result?.description || match.resultText || "",
      playerOfMatch: match.manOfMatch
        ? {
          _id: match.manOfMatch?._id || match.manOfMatch,
          name: displayName(match.manOfMatch, "Player of the Match"),
          reason: topBatter ? `${topBatter.runs} runs (${topBatter.balls} balls)` : ""
        }
        : null,
      innings,
      keyMoments
    });
  } catch (error) {
    console.error("Error fetching match summary:", error);
    res.status(500).json({
      message: "Failed to fetch match summary",
      error: error.message
    });
  }
};

export const getMatchPartnershipsSummary = async (req, res) => {
  try {
    const match = await populateMatch(Match.findById(req.params.id));

    if (!match || isPrivateDraft(req, match)) {
      return res.status(404).json({ message: "Match not found" });
    }

    const mapEmbedded = (inn, index) => (inn.partnerships || []).map((partnership, idx) => {
      const wicket = partnership.wicket || partnership.endedAt || partnership.startedAt || idx + 1;
      return {
        _id: partnership._id,
        wicket,
        wicketNumber: wicket,
        runs: toNumber(partnership.runs),
        balls: toNumber(partnership.balls),
        batsmen: [
          displayName(partnership.batsman1, playerPayload(partnership.batsman1).name),
          displayName(partnership.batsman2, playerPayload(partnership.batsman2).name)
        ],
        batsman1: partnership.batsman1,
        batsman2: partnership.batsman2,
        // A stand that a wicket ended is not current, even while the next
        // pair has not faced a ball and it is still the last one.
        isCurrent: index === toNumber(match.currentInnings) && idx === (inn.partnerships || []).length - 1 && !partnership.endedAt && normalStatus(match.status) === "live",
        percentOfScore: inn.runs ? Number(((toNumber(partnership.runs) / toNumber(inn.runs)) * 100).toFixed(1)) : 0
      };
    });

    const inningsPayload = await Promise.all((match.innings || []).map(async (inn, index) => {
      let partnerships = mapEmbedded(inn, index);
      if (!partnerships.length) {
        const stored = await Partnership.find({ matchId: match._id, inning: index + 1 })
          .populate("batsman1Id", "name playingRole role battingPosition")
          .populate("batsman2Id", "name playingRole role battingPosition")
          .sort({ wicketNumber: 1 });
        partnerships = stored.map((partnership) => ({
          _id: partnership._id,
          wicket: partnership.wicketNumber,
          wicketNumber: partnership.wicketNumber,
          runs: toNumber(partnership.runs),
          balls: toNumber(partnership.balls),
          batsmen: [displayName(partnership.batsman1Id), displayName(partnership.batsman2Id)],
          batsman1: partnership.batsman1Id,
          batsman2: partnership.batsman2Id,
          isCurrent: !!partnership.isActive,
          percentOfScore: inn.runs ? Number(((toNumber(partnership.runs) / toNumber(inn.runs)) * 100).toFixed(1)) : 0
        }));
      }

      return {
        innings: index + 1,
        team: displayName(inn.team, `Team ${index + 1}`),
        teamId: inn.team?._id || inn.team,
        score: inningsScore(inn),
        partnerships
      };
    }));

    res.status(200).json({
      innings1: inningsPayload[0] || null,
      innings2: inningsPayload[1] || null,
      innings: inningsPayload
    });
  } catch (error) {
    console.error("Error fetching partnerships summary:", error);
    res.status(500).json({
      message: "Failed to fetch partnerships",
      error: error.message
    });
  }
};

export const getMatchSquads = async (req, res) => {
  try {
    const match = await populateMatch(Match.findById(req.params.id));

    if (!match || isPrivateDraft(req, match)) {
      return res.status(404).json({ message: "Match not found" });
    }

    const [tournament, event, platformSettings] = await Promise.all([
      match.tournament
        ? Tournament.findById(idOf(match.tournament))
            .select("rules tournamentSquads")
            .populate("tournamentSquads.players", "name role playingRole battingPosition")
            .lean()
        : null,
      match.event
        ? Event.findById(idOf(match.event))
            .select("eventSquads")
            .populate("eventSquads.players", "name role playingRole battingPosition")
            .lean()
        : null,
      getPlatformSettings(),
    ]);

    const matchRule = match.rules?.twelfthManEnabled;
    const tournamentRule = tournament?.rules?.twelfthManEnabled;
    const scopedEnabled = matchRule === null || matchRule === undefined
      ? tournamentRule === true
      : matchRule === true;
    const platformEnabled = platformSettings?.enableSuperSub === true;
    // Phase 2: an organization's own match does not need the platform master
    // switch — the host's per-match/tournament setting is authoritative. A
    // platform (org-less) match keeps the narrowing rule.
    const isOrgMatch = Boolean(match.organizationRef);
    const twelfthManRule = {
      enabled: isOrgMatch ? scopedEnabled : (platformEnabled && scopedEnabled),
      platformEnabled,
      scopedEnabled,
      organizationControlled: isOrgMatch,
      matchValue: matchRule ?? null,
      tournamentValue: tournamentRule ?? null,
      source: matchRule === null || matchRule === undefined
        ? (tournamentRule === null || tournamentRule === undefined ? "default" : "tournament")
        : "match",
    };

    const teams = (match.teams || []).map((team) => {
      const playingXI = (match.playingXI || []).find((entry) => sameId(entry.team, team))?.players || [];
      const squad15 = (match.squad15 || []).find((entry) => sameId(entry.team, team))?.players || [];
      const twelfth = (match.twelfthMan || []).filter((entry) => sameId(entry.team, team)).map((entry) => entry.player).filter(Boolean);
      const playingIds = new Set(playingXI.map(idOf));
      const benchMap = new Map();
      [...squad15, ...twelfth].forEach((player) => {
        if (!playingIds.has(idOf(player))) benchMap.set(idOf(player), player);
      });
      const benchIds = new Set(benchMap.keys());
      // The squad shown to the scorer/public comes from the competition squad;
      // `seriesSquad` remains the remainder of that same full list. Falling back
      // to Team.players keeps single matches (no tournament/event) working.
      const resolved = resolveTeamSquad({ team, tournament, event });
      const squad = resolved.players;
      const seriesSquad = squad.filter((player) => !playingIds.has(idOf(player)) && !benchIds.has(idOf(player)));

      return {
        team: {
          _id: team._id,
          name: team.name,
          shortName: team.shortName,
          logo: team.logo
        },
        squad: squad.map(playerPayload),
        squadSource: resolved.source,
        squadSize: squad.length,
        playingXI: playingXI.map(playerPayload),
        benchPlayers: Array.from(benchMap.values()).map(playerPayload),
        seriesSquad: seriesSquad.map(playerPayload)
      };
    });

    res.status(200).json({
      matchId: match._id,
      teams,
      rules: { twelfthMan: twelfthManRule },
    });
  } catch (error) {
    console.error("Error fetching match squads:", error);
    res.status(500).json({
      message: "Failed to fetch squads",
      error: error.message
    });
  }
};

export const updateMatchStatus = async (req, res) => {
  try {
    const { status, currentInnings, tossWinnerId, tossDecision, decision } = req.body;
    const normalizedStatus = normalStatus(status);

    if (!legalMatchStatuses.includes(status) || !legalMatchStatuses.map(normalStatus).includes(normalizedStatus)) {
      return res.status(400).json({
        message: "Invalid status. Must be: upcoming, toss_done, live, innings_break, or completed"
      });
    }

    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    ensureMatchInnings(match);
    const previousStatus = match.status;
    match.status = normalizedStatus;
    if (currentInnings !== undefined) {
      const inningsNumber = toNumber(currentInnings);
      match.currentInnings = inningsNumber > 0 && inningsNumber <= match.innings.length
        ? inningsNumber - 1
        : Math.max(0, Math.min(inningsNumber, Math.max(match.innings.length - 1, 0)));
    }
    if (tossWinnerId !== undefined) match.tossWinner = tossWinnerId;
    if (tossDecision !== undefined || decision !== undefined) match.tossDecision = tossDecision || decision;
    if (normalizedStatus === "toss_done" && match.innings?.[match.currentInnings]) {
      match.innings[match.currentInnings].status = "upcoming";
    }
    if (normalizedStatus === "live" && match.innings?.[match.currentInnings]) {
      match.innings[match.currentInnings].status = "live";
    }
    if (normalizedStatus === "innings_break" && match.innings?.[match.currentInnings]) {
      match.innings[match.currentInnings].status = "upcoming";
    }
    await match.save({ validateModifiedOnly: true });

    // A live match can be closed from this endpoint (the scoring UI does this
    // on the last ball) and the same endpoint can reopen one. Both directions
    // change the derived tables, so rebuild once through the shared pipeline:
    // team rankings, player career figures and (when there is one) the points
    // table. Its from-scratch nature makes reopening remove the contribution.
    let postMatch = null;
    if (normalizedStatus === "completed" || previousStatus === "completed") {
      postMatch = await runPostMatchPipeline(match._id, { reason: "match:status" });
    }

    await match.populate("teams", "name shortName logo");

    try {
      const io = getIO();
      io.emit("match:statusChanged", { matchId: match._id, status: normalizedStatus });
      io.emit("match:updated", match);
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: `Match status updated to ${normalizedStatus}`,
      postMatch,
    });
  } catch (error) {
    console.error("Error updating match status:", error);
    res.status(400).json({
      message: "Failed to update match status",
      error: error.message
    });
  }
};

export const postponeMatch = async (req, res) => {
  try {
    const { reason, startAt } = req.body;
    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ message: "Match not found" });

    if (match.status === "completed" || match.status === "abandoned") {
      return res.status(409).json({ message: `Cannot postpone a ${match.status} match` });
    }

    const previousStatus = match.status;
    match.status = "postponed";
    if (startAt !== undefined) match.rescheduledTo = startAt ? new Date(startAt) : null;

    await match.save({ validateModifiedOnly: true });

    recordAudit({
      req,
      action: "match.postponed",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { previousStatus, reason: reason || "", rescheduledTo: match.rescheduledTo },
    });

    try {
      const io = getIO();
      io.emit("match:statusChanged", { matchId: match._id, status: match.status });
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ match, message: "Match postponed" });
  } catch (error) {
    console.error("Error postponing match:", error);
    res.status(400).json({ message: "Failed to postpone match", error: error.message });
  }
};

export const rescheduleMatch = async (req, res) => {
  try {
    const { startAt, venue, reason } = req.body;
    if (!startAt || Number.isNaN(new Date(startAt).getTime())) {
      return res.status(400).json({ message: "A valid startAt date-time is required" });
    }

    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ message: "Match not found" });

    if (match.status === "completed" || match.status === "abandoned") {
      return res.status(409).json({ message: `Cannot reschedule a ${match.status} match` });
    }

    const previousStartAt = match.startAt;
    match.startAt = new Date(startAt);
    match.rescheduledTo = new Date(startAt);
    if (venue !== undefined) match.venue = venue;
    // A postponed match that gets a fresh date is live again.
    if (match.status === "postponed") match.status = "upcoming";

    await match.save({ validateModifiedOnly: true });

    recordAudit({
      req,
      action: "match.rescheduled",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { previousStartAt, newStartAt: match.startAt, reason: reason || "" },
    });

    try {
      const io = getIO();
      io.emit("match:updated", match);
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ match, message: "Match rescheduled" });
  } catch (error) {
    console.error("Error rescheduling match:", error);
    res.status(400).json({ message: "Failed to reschedule match", error: error.message });
  }
};

export const abandonMatch = async (req, res) => {
  try {
    const { reason } = req.body;
    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ message: "Match not found" });

    if (match.status === "completed") {
      return res.status(409).json({ message: "Cannot abandon a completed match" });
    }

    const previousStatus = match.status;
    match.status = "abandoned";
    if (!match.result) match.result = {};
    if (!match.result.resultType || match.result.resultType === "normal") {
      match.result.resultType = "no result";
      match.result.resultText = match.result.resultText || "Match abandoned";
    }

    await match.save({ validateModifiedOnly: true });

    // An abandoned match is a no-result: the tournament table gives both sides
    // the no-result points (and leaves NRR alone); team rankings and player
    // stats count completed matches only. Rebuild through the same pipeline so
    // every derived table agrees.
    const postMatch = await runPostMatchPipeline(match._id, { reason: "match:abandoned" });

    recordAudit({
      req,
      action: "match.abandoned",
      targetType: "match",
      targetId: match._id,
      targetLabel: match.title,
      metadata: { previousStatus, reason: reason || "" },
    });

    try {
      const io = getIO();
      io.emit("match:statusChanged", { matchId: match._id, status: match.status });
      io.emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ match, message: "Match abandoned", postMatch });
  } catch (error) {
    console.error("Error abandoning match:", error);
    res.status(400).json({ message: "Failed to abandon match", error: error.message });
  }
};

export const setPlayingXI = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, players } = req.body;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const sideSize = playersPerSide(match);
    if (!Array.isArray(players) || players.length !== sideSize) {
      return res.status(400).json({
        message: `Exactly ${sideSize} players required for Playing XI`
      });
    }

    if (new Set(players.map(idOf)).size !== sideSize) {
      return res.status(400).json({
        message: "Each player may appear only once in the Playing XI"
      });
    }

    // Check if team is part of the match
    const isTeamInMatch = match.teams.some(
      t => t.toString() === teamId.toString()
    );

    if (!isTeamInMatch) {
      return res.status(400).json({
        message: "Team is not part of this match"
      });
    }

    const squad = await loadTeamSquad(match, teamId);
    if (players.some((playerId) => !isInMatchSquad(match, teamId, squad, playerId))) {
      return res.status(400).json({
        message: "Every Playing XI player must belong to this team's match squad.",
        code: "PLAYING_XI_NOT_IN_SQUAD",
      });
    }
    const configuredSquad = (match.squad15 || []).find((entry) => sameId(entry.team, teamId));
    const configuredTeamRoles = (match.teamRoles || []).find((entry) => sameId(entry.team, teamId));
    const inNextXI = (roleId) => players.some((player) => sameId(player, roleId));
    // The XI is authoritative: a role whose player just left the XI is stale, so
    // clear it instead of refusing the save. The invariant this protects — every
    // named C/VC/WK is in the XI — still holds after the prune.
    const pruneRoles = (entry) => {
      if (!entry) return;
      if (entry.captain && !inNextXI(entry.captain)) entry.captain = null;
      if (entry.viceCaptain && !inNextXI(entry.viceCaptain)) entry.viceCaptain = null;
      if (Array.isArray(entry.wicketKeepers)) {
        entry.wicketKeepers = entry.wicketKeepers.filter((roleId) => inNextXI(roleId));
      }
    };
    pruneRoles(configuredSquad);
    pruneRoles(configuredTeamRoles);
    const nominatedTwelfthMan = (match.twelfthMan || []).find((entry) => sameId(entry.team, teamId));
    if (nominatedTwelfthMan && players.some((player) => sameId(player, nominatedTwelfthMan.player))) {
      return res.status(400).json({
        message: "The nominated 12th Man must be outside the Playing XI.",
        code: "TWELFTH_MAN_IN_XI",
      });
    }
    const nominatedSuperSub = (match.superSub || []).find((entry) => sameId(entry.team, teamId));
    if (nominatedSuperSub && players.some((player) => sameId(player, nominatedSuperSub.player))) {
      return res.status(400).json({
        message: "The nominated Super Sub must be outside the Playing XI.",
        code: "SUPER_SUB_IN_XI",
      });
    }
    const configuredBowlers = (match.bowlingXI || []).find((entry) => sameId(entry.team, teamId));
    if (configuredBowlers && configuredBowlers.players.some((player) =>
      !players.some((xiPlayer) => sameId(xiPlayer, player)))) {
      return res.status(400).json({
        message: "Update the Bowling XI before removing one of its players from the Playing XI.",
        code: "BOWLING_XI_NOT_IN_PLAYING_XI",
      });
    }

    // Update or add playing XI
    const existingXI = match.playingXI.find(
      xi => xi.team.toString() === teamId.toString()
    );

    if (existingXI) {
      existingXI.players = players;
    } else {
      match.playingXI.push({ team: teamId, players });
    }

    const roleError = validateRoleSelections(match);
    if (roleError) return res.status(400).json(roleError);

    await match.save({ validateModifiedOnly: true });
    const updatedMatch = await populateMatch(Match.findById(matchId));

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:playingXIUpdated", updatedMatch);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match: updatedMatch,
      message: "Playing XI set successfully"
    });
  } catch (error) {
    console.error("Error setting Playing XI:", error);
    res.status(400).json({
      message: "Failed to set Playing XI",
      error: error.message
    });
  }
};

export const setOpeners = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { inningsIndex, batsman1Id, batsman2Id } = req.body;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    ensureMatchInnings(match);
    const innings = match.innings[inningsIndex];
    if (!innings) {
      return res.status(400).json({ message: "Invalid innings index" });
    }

    // Same answers as a ball sent too late (updateScore).
    if (["completed", "pending_tie_resolution"].includes(match.status)) {
      return res.status(409).json({
        message: `Cannot change the batters while match status is ${match.status}`,
        code: "MATCH_NOT_SCORABLE",
      });
    }
    if (innings.status === "completed") {
      return res.status(409).json({
        message: "This innings is over, so its batters cannot change.",
        code: "INNINGS_COMPLETED",
      });
    }

    const batterProblem = wrongTeamBatterProblem(match, innings, [batsman1Id, batsman2Id]);
    if (batterProblem) {
      return res.status(400).json(batterProblem);
    }

    innings.currentBatsman1 = batsman1Id;
    innings.currentBatsman2 = batsman2Id;
    innings.onStrikeBatsman = batsman1Id;

    // Add to batting order if not already present
    if (!innings.battingOrder.includes(batsman1Id)) {
      innings.battingOrder.push(batsman1Id);
    }
    if (!innings.battingOrder.includes(batsman2Id)) {
      innings.battingOrder.push(batsman2Id);
    }

    await match.save({ validateModifiedOnly: true });
    const updatedMatch = await populateMatch(Match.findById(matchId));

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:openersSet", { matchId, inningsIndex });
      io.to(matchRoom(matchId)).emit("match:updated", updatedMatch);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match: updatedMatch,
      message: "Openers set successfully"
    });
  } catch (error) {
    console.error("Error setting openers:", error);
    res.status(400).json({
      message: "Failed to set openers",
      error: error.message
    });
  }
};

export const updateToss = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { tossWinnerId, decision } = req.body;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    // A toss winner has to be one of the two sides in this fixture. Requests
    // that omit the field keep the old behaviour; an explicit id from outside
    // the match used to be silently treated as team 2.
    if (tossWinnerId !== undefined && tossWinnerId !== null && tossWinnerId !== "") {
      const teamIds = (match.teams || []).map(idOf);
      if (!teamIds.includes(idOf(tossWinnerId))) {
        return res.status(400).json({
          message: "Toss winner must be one of the two teams in this match.",
          code: "MATCH_TOSS_WINNER_INVALID_TEAM",
        });
      }
    }

    match.tossWinner = tossWinnerId;
    match.tossDecision = decision;
    if (!["live", "innings_break", "innings-break", "completed", "pending_tie_resolution", "super_over"].includes(match.status)) {
      match.status = "toss_done";
    }

    // Update innings teams based on toss
    const team1Id = match.teams[0]._id || match.teams[0];
    const team2Id = match.teams[1]._id || match.teams[1];

    let battingFirst, bowlingFirst;
    if (String(tossWinnerId) === String(team1Id)) {
      if (decision === 'bat') {
        battingFirst = team1Id;
        bowlingFirst = team2Id;
      } else {
        battingFirst = team2Id;
        bowlingFirst = team1Id;
      }
    } else {
      if (decision === 'bat') {
        battingFirst = team2Id;
        bowlingFirst = team1Id;
      } else {
        battingFirst = team1Id;
        bowlingFirst = team2Id;
      }
    }

    ensureMatchInnings(match);
    if (match.innings.length >= 2) {
      match.innings[0].team = battingFirst;
      match.innings[1].team = bowlingFirst;
    }

    await match.save({ validateModifiedOnly: true });
    const updatedMatch = await populateMatch(Match.findById(matchId));

    try {
      const io = getIO();
      io.emit("match:tossUpdated", updatedMatch);
      io.emit("match:updated", updatedMatch);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match: updatedMatch,
      message: "Toss updated successfully"
    });
  } catch (error) {
    console.error("Error updating toss:", error);
    res.status(400).json({
      message: "Failed to update toss",
      error: error.message
    });
  }
};

export const setSquad15 = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, players, captain, viceCaptain, wicketKeepers } = req.body;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const minSquadSize = playersPerSide(match);
    if (!Array.isArray(players) || players.length < minSquadSize || players.length > 20) {
      return res.status(400).json({
        message: `Squad size must be between ${minSquadSize} and 20 players`
      });
    }

    if (hasDuplicateIds(players)) {
      return res.status(400).json({
        message: "Each player may appear only once in the squad",
        code: "SQUAD_DUPLICATE_PLAYER",
      });
    }

    if (!captain) {
      return res.status(400).json({
        message: "Captain is required"
      });
    }

    if (!viceCaptain) {
      return res.status(400).json({
        message: "Vice-captain is required"
      });
    }

    if (!Array.isArray(wicketKeepers) || wicketKeepers.length === 0) {
      return res.status(400).json({
        message: "At least one wicket-keeper is required"
      });
    }

    if (hasDuplicateIds(wicketKeepers)) {
      return res.status(400).json({
        message: "Each wicket-keeper may appear only once",
        code: "SQUAD_DUPLICATE_WICKET_KEEPER",
      });
    }
    if (sameId(captain, viceCaptain)) {
      return res.status(400).json({
        message: "Captain and vice-captain must be different players",
        code: "SQUAD_DUPLICATE_TEAM_ROLE",
      });
    }

    const isTeamInMatch = match.teams.some(
      t => t.toString() === teamId.toString()
    );

    if (!isTeamInMatch) {
      return res.status(400).json({
        message: "Team is not part of this match"
      });
    }

    const squad = await loadTeamSquad(match, teamId);
    if (players.some((playerId) => !isInSquad(squad, playerId))) {
      return res.status(400).json({
        message: "Every squad player must belong to this team's registered squad.",
        code: "SQUAD_PLAYER_NOT_IN_SQUAD",
      });
    }
    if (![captain, viceCaptain, ...wicketKeepers].every((playerId) =>
      players.some((player) => sameId(player, playerId)))) {
      return res.status(400).json({
        message: "Captain, vice-captain and wicket-keepers must be members of the selected squad.",
        code: "SQUAD_ROLE_NOT_IN_SQUAD",
      });
    }

    const playingXI = (match.playingXI || []).find((entry) => sameId(entry.team, teamId));
    if (playingXI && (
      playingXI.players.some((player) => !players.some((squadPlayer) => sameId(squadPlayer, player))) ||
      ![captain, viceCaptain, ...wicketKeepers].every((playerId) =>
        playingXI.players.some((player) => sameId(player, playerId)))
    )) {
      return res.status(400).json({
        message: "Playing XI members and squad roles must remain within the selected squad and XI.",
        code: "SQUAD_ROLE_NOT_IN_XI",
      });
    }

    const existingSquad = match.squad15.find(
      xi => xi.team.toString() === teamId.toString()
    );

    if (existingSquad) {
      existingSquad.players = players;
      existingSquad.captain = captain;
      existingSquad.viceCaptain = viceCaptain;
      existingSquad.wicketKeepers = wicketKeepers;
    } else {
      match.squad15.push({ team: teamId, players, captain, viceCaptain, wicketKeepers });
    }

    await match.save({ validateModifiedOnly: true });
    await match.populate("squad15.team", "name shortName logo");
    await match.populate("squad15.players", "name role playingRole battingPosition");

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:squadUpdated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "15-member squad set successfully"
    });
  } catch (error) {
    console.error("Error setting squad:", error);
    res.status(400).json({
      message: "Failed to set squad",
      error: error.message
    });
  }
};

export const setTwelfthMan = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, playerId } = req.body;

    if (!teamId) {
      return res.status(400).json({ message: "Team is required" });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const isTeamInMatch = match.teams.some(
      t => t.toString() === teamId.toString()
    );

    if (!isTeamInMatch) {
      return res.status(400).json({
        message: "Team is not part of this match"
      });
    }

    // An empty playerId clears the nomination so the scorer can change their
    // mind (or take a nominated player back into the XI) before the toss.
    if (!playerId) {
      match.twelfthMan = (match.twelfthMan || []).filter(
        (entry) => !sameId(entry.team, teamId)
      );
      await match.save({ validateModifiedOnly: true });
      await match.populate("twelfthMan.team", "name shortName logo");
      await match.populate("twelfthMan.player", "name role playingRole battingPosition");
      return res.status(200).json({ match, message: "12th man cleared" });
    }

    if ((match.playingXI || []).some((entry) =>
      (entry.players || []).some((player) => sameId(player, playerId)))) {
      return res.status(400).json({
        message: "The 12th Man must be outside the Playing XI.",
        code: "TWELFTH_MAN_IN_XI",
      });
    }

    const squad = await loadTeamSquad(match, teamId);
    if (!isInMatchSquad(match, teamId, squad, playerId)) {
      return res.status(400).json({
        message: "The 12th Man must be a member of this team's squad.",
        code: "TWELFTH_MAN_NOT_IN_SQUAD",
      });
    }
    if ((match.twelfthMan || []).some((entry) =>
      !sameId(entry.team, teamId) && sameId(entry.player, playerId))) {
      return res.status(400).json({
        message: "A player may not be nominated as 12th Man for both teams.",
        code: "TWELFTH_MAN_DUPLICATE_PLAYER",
      });
    }

    const existingEntry = match.twelfthMan.find(
      tm => tm.team.toString() === teamId.toString()
    );

    if (existingEntry) {
      existingEntry.player = playerId;
    } else {
      match.twelfthMan.push({ team: teamId, player: playerId });
    }

    const roleError = validateRoleSelections(match);
    if (roleError) return res.status(400).json(roleError);

    await match.save({ validateModifiedOnly: true });
    await match.populate("twelfthMan.team", "name shortName logo");
    await match.populate("twelfthMan.player", "name role playingRole battingPosition");

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:twelfthManUpdated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "12th man set successfully"
    });
  } catch (error) {
    console.error("Error setting 12th man:", error);
    res.status(400).json({
      message: "Failed to set 12th man",
      error: error.message
    });
  }
};

/**
 * Separate Super Sub nomination. Mirrors setTwelfthMan: same squad/ XI rules,
 * stored in its own field, and never used by the scoring swap (which keeps
 * using the nominated 12th Man). This keeps scoring behaviour unchanged.
 */
export const setSuperSub = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, playerId } = req.body;

    if (!teamId) {
      return res.status(400).json({ message: "Team is required" });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }
    if (!match.teams.some((team) => sameId(team, teamId))) {
      return res.status(400).json({ message: "Team is not part of this match" });
    }

    if (!playerId) {
      match.superSub = (match.superSub || []).filter((entry) => !sameId(entry.team, teamId));
      await match.save({ validateModifiedOnly: true });
      await match.populate("superSub.team", "name shortName logo");
      await match.populate("superSub.player", "name role playingRole battingPosition");
      return res.status(200).json({ match, message: "Super Sub cleared" });
    }

    if ((match.playingXI || []).some((entry) =>
      (entry.players || []).some((player) => sameId(player, playerId)))) {
      return res.status(400).json({
        message: "The Super Sub must be outside the Playing XI.",
        code: "SUPER_SUB_IN_XI",
      });
    }

    const squad = await loadTeamSquad(match, teamId);
    if (!isInMatchSquad(match, teamId, squad, playerId)) {
      return res.status(400).json({
        message: "The Super Sub must be a member of this team's squad.",
        code: "SUPER_SUB_NOT_IN_SQUAD",
      });
    }

    const existingEntry = (match.superSub || []).find((entry) => sameId(entry.team, teamId));
    if (existingEntry) {
      existingEntry.player = playerId;
    } else {
      match.superSub.push({ team: teamId, player: playerId });
    }

    const roleError = validateRoleSelections(match);
    if (roleError) return res.status(400).json(roleError);

    await match.save({ validateModifiedOnly: true });
    await match.populate("superSub.team", "name shortName logo");
    await match.populate("superSub.player", "name role playingRole battingPosition");

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:superSubUpdated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({ match, message: "Super Sub set successfully" });
  } catch (error) {
    console.error("Error setting Super Sub:", error);
    res.status(400).json({ message: "Failed to set Super Sub", error: error.message });
  }
};

// Task B — the "12th Man" rule (formerly "Super Sub" / "Impact Player").
//
// While the platform master switch AND the per-match/tournament scope allow it,
// a team's nominated 12th man may replace one of its playing XI exactly once per
// match. The swap edits `playingXI` (and `bowlingXI` when present) so the
// incoming player is a full participant, while `impactPlayers` keeps the audit
// trail. All user-facing copy says "12th Man"; the stored field names stay as-is.
//
// Effective enablement (narrowing only — the master switch always wins):
//   platform enableSuperSub
//     AND ( match.rules.twelfthManEnabled ?? tournament.rules.twelfthManEnabled ?? false )
//
// Timing (when a swap is legal):
//   - at the innings start (no legal ball bowled yet),
//   - at the end of an over (a whole number of overs is complete), or
//   - immediately after a wicket.
const twelfthManWindowOpen = (innings) => {
  if (!innings) return true; // innings not created yet -> innings start
  const legalBalls = toNumber(innings.balls);
  if (legalBalls === 0) return true; // innings start
  if (legalBalls % 6 === 0) return true; // end of an over
  const overs = innings.oversHistory || [];
  const lastOver = overs[overs.length - 1];
  const lastBall = lastOver?.balls?.[lastOver.balls.length - 1];
  return Boolean(lastBall && lastBall.isWicket && !lastBall.wicketCancelled); // right after a wicket
};

export const setImpactPlayer = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, playerId, replacesPlayerId } = req.body;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    // 1. Platform master switch. Off blocks the rule everywhere EXCEPT an
    //    organization's own match, where the host's per-match/tournament
    //    setting is authoritative (Phase 2).
    if (!match.organizationRef) {
      const settings = await getPlatformSettings();
      if (!settings?.enableSuperSub) {
        return res.status(403).json({
          message: "The 12th Man rule is disabled for this platform.",
          code: "TWELFTH_MAN_DISABLED",
        });
      }
    }

    // 2. Scope: this match's rule, else its tournament's rule, else off. Enabling
    //    the rule for one match/tournament never changes another.
    let tournamentEnabled = null;
    if (match.tournament) {
      const tournament = await Tournament.findById(match.tournament).select("rules");
      if (tournament) tournamentEnabled = tournament.rules?.twelfthManEnabled ?? null;
    }
    const matchRule = match.rules?.twelfthManEnabled;
    const scopedEnabled = matchRule === null || matchRule === undefined
      ? tournamentEnabled === true
      : matchRule === true;
    if (!scopedEnabled) {
      return res.status(403).json({
        message: "The 12th Man rule is not enabled for this match or tournament.",
        code: "TWELFTH_MAN_DISABLED",
      });
    }

    if (!match.teams.some((team) => sameId(team, teamId))) {
      return res.status(400).json({ message: "Team is not part of this match" });
    }

    if ((match.impactPlayers || []).some((entry) => sameId(entry.team, teamId))) {
      return res.status(400).json({
        message: "This team has already used its 12th Man.",
        code: "TWELFTH_MAN_ALREADY_USED",
      });
    }

    const twelfth = (match.twelfthMan || []).find((entry) => sameId(entry.team, teamId));
    if (!twelfth || !sameId(twelfth.player, playerId)) {
      return res.status(400).json({
        message: "The 12th Man must be the team's nominated 12th man.",
        code: "TWELFTH_MAN_NOT_TWELFTH_MAN",
      });
    }

    const xi = (match.playingXI || []).find((entry) => sameId(entry.team, teamId));
    if ((match.playingXI || []).some((entry) =>
      (entry.players || []).some((player) => sameId(player, playerId)))) {
      return res.status(400).json({
        message: "The 12th Man must be outside both Playing XIs before the swap.",
        code: "TWELFTH_MAN_IN_XI",
      });
    }
    const squad = await loadTeamSquad(match, teamId);
    if (!isInMatchSquad(match, teamId, squad, playerId)) {
      return res.status(400).json({
        message: "The nominated 12th Man must belong to this team's squad.",
        code: "TWELFTH_MAN_NOT_IN_SQUAD",
      });
    }
    if (!xi || !xi.players.some((player) => sameId(player, replacesPlayerId))) {
      return res.status(400).json({
        message: "The replaced player must be in the team's playing XI.",
        code: "TWELFTH_MAN_REPLACED_NOT_IN_XI",
      });
    }

    // 3. Timing: only at innings start, end of an over, or right after a wicket.
    const inningsIndex = match.currentInnings ?? 0;
    const innings = match.innings?.[inningsIndex];
    if (innings && !twelfthManWindowOpen(innings)) {
      return res.status(400).json({
        message: "The 12th Man can only be used at the innings start, the end of an over, or after a wicket.",
        code: "TWELFTH_MAN_BAD_TIMING",
      });
    }

    // 4. Apply the swap to the XI and keep the bowling XI in sync.
    xi.players = xi.players.map((player) => (sameId(player, replacesPlayerId) ? playerId : player));

    const bowling = (match.bowlingXI || []).find((entry) => sameId(entry.team, teamId));
    if (bowling) {
      bowling.players = bowling.players.filter((player) => !sameId(player, replacesPlayerId));
      if (!bowling.players.some((player) => sameId(player, playerId))) {
        bowling.players.push(playerId);
      }
    }

    match.impactPlayers.push({
      team: teamId,
      player: playerId,
      replaces: replacesPlayerId,
      usedAt: new Date(),
    });

    // 5. Mid-over fielding swap: the incoming player may not bowl the rest of
    //    the current over, and the replaced player (if bowling) cannot continue.
    if (innings && !sameId(innings.team, teamId)) {
      const legalBalls = toNumber(innings.balls);
      if (legalBalls % 6 !== 0) {
        innings.twelfthManBowlBlock = {
          overNumber: Math.floor(legalBalls / 6),
          player: playerId,
        };
        if (sameId(innings.currentBowler, replacesPlayerId)) innings.currentBowler = null;
      }
    }

    await match.save({ validateModifiedOnly: true });
    await match.populate("impactPlayers.team", "name shortName logo");
    await match.populate("impactPlayers.player", "name playingRole role battingPosition");
    await match.populate("impactPlayers.replaces", "name playingRole role battingPosition");

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:impactPlayerUpdated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "12th Man applied successfully"
    });
  } catch (error) {
    console.error("Error applying 12th Man:", error);
    res.status(400).json({
      message: "Failed to apply 12th Man",
      error: error.message
    });
  }
};

export const setBowlingXI = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, players } = req.body;

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const maxBowlers = playersPerSide(match);
    if (!Array.isArray(players) || players.length < 1 || players.length > maxBowlers) {
      return res.status(400).json({
        message: `Select 1-${maxBowlers} bowlers from Playing XI`
      });
    }

    if (hasDuplicateIds(players)) {
      return res.status(400).json({
        message: "Each bowler may appear only once in the Bowling XI",
        code: "BOWLING_XI_DUPLICATE_PLAYER",
      });
    }

    const isTeamInMatch = match.teams.some(
      t => t.toString() === teamId.toString()
    );

    if (!isTeamInMatch) {
      return res.status(400).json({
        message: "Team is not part of this match"
      });
    }

    const squad = await loadTeamSquad(match, teamId);
    if (players.some((playerId) => !isInMatchSquad(match, teamId, squad, playerId))) {
      return res.status(400).json({
        message: "Every bowler must belong to this team's match squad.",
        code: "BOWLING_XI_NOT_IN_SQUAD",
      });
    }
    const playingXI = (match.playingXI || []).find((entry) => sameId(entry.team, teamId));
    if (!playingXI || players.some((playerId) =>
      !(playingXI.players || []).some((player) => sameId(player, playerId)))) {
      return res.status(400).json({
        message: "Every bowler must be a member of this team's Playing XI.",
        code: "BOWLING_XI_NOT_IN_PLAYING_XI",
      });
    }

    const existingXI = match.bowlingXI.find(
      xi => xi.team.toString() === teamId.toString()
    );

    if (existingXI) {
      existingXI.players = players;
    } else {
      match.bowlingXI.push({ team: teamId, players });
    }

    await match.save({ validateModifiedOnly: true });
    await match.populate("bowlingXI.team", "name shortName logo");
    await match.populate("bowlingXI.players", "name role playingRole battingPosition");

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:bowlingXIUpdated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "Bowling XI set successfully"
    });
  } catch (error) {
    console.error("Error setting Bowling XI:", error);
    res.status(400).json({
      message: "Failed to set Bowling XI",
      error: error.message
    });
  }
};

export const setTeamRoles = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, captain, viceCaptain, wicketKeepers } = req.body;

    if (!captain) {
      return res.status(400).json({
        message: "Captain is required"
      });
    }

    if (!viceCaptain) {
      return res.status(400).json({
        message: "Vice-captain is required"
      });
    }

    if (!Array.isArray(wicketKeepers) || wicketKeepers.length === 0) {
      return res.status(400).json({
        message: "At least one wicket-keeper is required"
      });
    }

    if (hasDuplicateIds(wicketKeepers)) {
      return res.status(400).json({
        message: "Each wicket-keeper may appear only once",
        code: "TEAM_ROLES_DUPLICATE_WICKET_KEEPER",
      });
    }
    if (sameId(captain, viceCaptain)) {
      return res.status(400).json({
        message: "Captain and vice-captain must be different players",
        code: "TEAM_ROLES_DUPLICATE_TEAM_ROLE",
      });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const isTeamInMatch = match.teams.some(
      t => t.toString() === teamId.toString()
    );

    if (!isTeamInMatch) {
      return res.status(400).json({
        message: "Team is not part of this match"
      });
    }

    const playingXI = (match.playingXI || []).find((entry) => sameId(entry.team, teamId));
    if (!playingXI) {
      return res.status(400).json({
        message: "Set this team's Playing XI before assigning team roles.",
        code: "TEAM_ROLES_PLAYING_XI_REQUIRED",
      });
    }
    const squad = await loadTeamSquad(match, teamId);
    if (![captain, viceCaptain, ...wicketKeepers].every((playerId) =>
      isInMatchSquad(match, teamId, squad, playerId) &&
      (playingXI.players || []).some((player) => sameId(player, playerId)))) {
      return res.status(400).json({
        message: "Captain, vice-captain and wicket-keepers must be members of this team's Playing XI.",
        code: "TEAM_ROLES_NOT_IN_PLAYING_XI",
      });
    }

    const existingRoles = match.teamRoles?.find(
      r => r.team.toString() === teamId.toString()
    );

    if (existingRoles) {
      existingRoles.captain = captain;
      existingRoles.viceCaptain = viceCaptain;
      existingRoles.wicketKeepers = wicketKeepers;
    } else {
      if (!match.teamRoles) {
        match.teamRoles = [];
      }
      match.teamRoles.push({ team: teamId, captain, viceCaptain, wicketKeepers });
    }

    await match.save({ validateModifiedOnly: true });
    await match.populate("teamRoles.team", "name shortName logo");
    await match.populate("teamRoles.captain", "name role playingRole battingPosition");
    await match.populate("teamRoles.viceCaptain", "name role playingRole battingPosition");
    await match.populate("teamRoles.wicketKeepers", "name role playingRole battingPosition");

    try {
      const io = getIO();
      io.to(matchRoom(matchId)).emit("match:teamRolesUpdated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "Team roles set successfully"
    });
  } catch (error) {
    console.error("Error setting team roles:", error);
    res.status(400).json({
      message: "Failed to set team roles",
      error: error.message
    });
  }
};

const FEATURED_MATCH_CAP = 5;

export const toggleMatchFeatured = async (req, res) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) return res.status(404).json({ message: "Match not found" });

    const enabling = !match.isFeatured;
    if (enabling) {
      const count = await Match.countDocuments({ isFeatured: true });
      if (count >= FEATURED_MATCH_CAP) {
        return res.status(400).json({
          message: `Cannot feature more than ${FEATURED_MATCH_CAP} matches at once. Unfeature another match first.`
        });
      }
    }

    match.isFeatured = enabling;
    await match.save();

    try { getIO()?.emit("match:updated", match); } catch (e) {}

    res.json({
      match,
      isFeatured: match.isFeatured,
      message: enabling ? "Match featured" : "Match unfeatured"
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
