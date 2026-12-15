import mongoose from "mongoose";
import Tournament from "../models/Tournament.js";
import Series from "../models/Series.js";
import Match from "../models/Match.js";
import Team from "../models/Team.js";
import TeamOrganization from "../models/TeamOrganization.js";
import * as tournaments from "./TournamentController.js";
import * as seriesController from "./seriesController.js";
import { emitToAll } from "../socket/socket.js";
import { recordAudit } from "../utils/audit.js";
import {
  mergeInvites,
  notifyTournamentInvites,
  planTournamentTeams,
} from "../services/tournamentInvites.js";

// Phase 2 (org-owned competitions).
//
// This module is intentionally thin: the Admin tournament/series handlers
// already contain every rule (team counts, fixtures, points, awards, squads),
// so the org surface *delegates* to them instead of copying them. What is added
// here is only the tenant layer:
//
//   * create stamps `organizationRef` from the authorised `req.org`;
//   * every read/write by id runs behind requireOrgTournament/requireOrgSeries,
//     which resolves the document WITH organizationRef in the query (404 for
//     another tenant's competition);
//   * the guards re-point `req.params.id` / `req.params.tournamentId` at the
//     verified document, so the reused handler cannot act on an unscoped id.
//
// Public and Admin routes are untouched and keep their existing behaviour.

// ---------------------------------------------------------------------------
// Tournaments
// ---------------------------------------------------------------------------
export const listOrgTournaments = async (req, res) => {
  try {
    const items = await Tournament.find({ organizationRef: req.org._id })
      .select("name shortName type status startDate endDate venue format logo teams matches createdAt updatedAt")
      .populate("teams", "name shortName logo")
      .sort({ startDate: -1, createdAt: -1 })
      .lean();
    res.status(200).json({ items, total: items.length });
  } catch (error) {
    res.status(500).json({ message: "Failed to load your tournaments" });
  }
};

// ---------------------------------------------------------------------------
// Teams and invites (QA gap 6, Abid 14 Dec 2026)
//
// The host's own teams join a tournament at once. Another club's team is
// invited instead and joins only when that club's owner or admin accepts; until
// then it is not in `teams`, so fixtures, groups, points and public pages leave
// it out. The reused handlers get the split through `req.body.teams` (teams
// that join), `req.pendingTeamCount` (invites that count toward the minimum)
// and `req.teamInvites` (the invite list to store, set only when it changed).
// ---------------------------------------------------------------------------
// (`idOf` is declared with the series helpers below.)
const currentTeamIds = (tournament) => (tournament.teams || []).map(idOf);

const sendPlanError = (res, error, fallback) => {
  if (error?.code && error?.status) {
    return res.status(error.status).json({ message: error.message, code: error.code });
  }
  return res.status(500).json({ message: fallback });
};

const duplicateTeams = (teams) =>
  Array.isArray(teams) && new Set(teams.map(idOf)).size !== teams.length;

/** Runs `after` once the reused handler has answered with success. */
const onSuccess = (res, after) => {
  const send = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 300) {
      try {
        const extra = after(body);
        if (extra) return send({ ...body, ...extra });
      } catch {
        // The change is saved; a failed extra never turns it into an error.
      }
    }
    return send(body);
  };
};

const loadInvites = async (tournamentId) => {
  const doc = await Tournament.findById(tournamentId).select("+teamInvites").lean();
  return doc?.teamInvites || [];
};

const copyInvite = (invite) => ({ ...(invite.toObject ? invite.toObject() : invite) });

/** Close the accepted invites of teams that are leaving the tournament. */
const closeLeavingInvites = (rows, leavingIds) =>
  rows.map((invite) =>
    invite.status === "accepted" && leavingIds.has(idOf(invite.team)) ? { ...invite, status: "withdrawn" } : invite,
  );

const invitedSummary = (invites) =>
  invites.map((invite) => ({
    team: { _id: invite.team, name: invite.teamName },
    club: { _id: invite.organization, name: invite.clubName },
  }));

/**
 * Plan the team list a club route was handed, and point the reused handler at
 * the result. Returns the new invites, or null when the request was answered.
 */
async function applyTeamPlan(req, res, requestedIds, existingInvites = []) {
  try {
    const plan = await planTournamentTeams({
      orgId: req.org._id,
      requestedIds,
      currentTeamIds: req.tournament ? currentTeamIds(req.tournament) : [],
      invites: existingInvites,
    });
    req.body = { ...req.body, teams: plan.joinIds };
    req.pendingTeamCount = plan.pendingCount;

    const joining = new Set(plan.joinIds);
    const leaving = new Set(
      (req.tournament ? currentTeamIds(req.tournament) : []).filter((id) => !joining.has(id)),
    );
    const closes = existingInvites.some((invite) => invite.status === "accepted" && leaving.has(idOf(invite.team)));
    if (plan.newInvites.length || closes) {
      const rows = plan.newInvites.length
        ? mergeInvites(existingInvites, plan.newInvites, req.user?._id || null)
        : existingInvites.map(copyInvite);
      req.teamInvites = closeLeavingInvites(rows, leaving);
    }
    return plan.newInvites;
  } catch (error) {
    sendPlanError(res, error, "Could not check the tournament's teams");
    return null;
  }
}

/**
 * QA gap 3 (Abid, 15 Dec 2026): a club tournament may start with fewer teams
 * than its type needs (even just its own one) and fill up. Until it has
 * fixtures the minimum is not checked on team changes; fixtures need it. Once
 * fixtures exist, team changes keep the minimum again.
 */
const relaxTeamMinimum = async (req) => {
  const hasFixtures = Boolean(req.tournament && (await Match.exists({ tournament: req.tournament._id })));
  req.teamMinimumAtFixtures = !hasFixtures;
  if (hasFixtures) req.teamMinimumReason = "fixtures";
};

const tellInvitedClubs = (req, res, invites) =>
  onSuccess(res, (body) => {
    if (!invites.length) return null;
    const saved = body?.tournament || {};
    notifyTournamentInvites({ host: req.org, tournament: saved, invites });
    return { invited: invitedSummary(invites) };
  });

export const createOrgTournament = async (req, res) => {
  if (duplicateTeams(req.body?.teams)) {
    return res.status(400).json({ message: "Duplicate teams are not allowed in a tournament" });
  }
  const invites = await applyTeamPlan(req, res, req.body?.teams);
  if (!invites) return undefined;
  await relaxTeamMinimum(req);
  tellInvitedClubs(req, res, invites);
  return tournaments.createTournament(req, res);
};

export const getOrgTournament = (req, res) => tournaments.getTournament(req, res);

export const updateOrgTournament = async (req, res) => {
  if (req.body?.teams === undefined) return tournaments.updateTournament(req, res);
  if (duplicateTeams(req.body.teams)) {
    return res.status(400).json({ message: "Duplicate teams are not allowed in a tournament" });
  }
  const invites = await applyTeamPlan(req, res, req.body.teams, await loadInvites(req.tournament._id));
  if (!invites) return undefined;
  await relaxTeamMinimum(req);
  tellInvitedClubs(req, res, invites);
  return tournaments.updateTournament(req, res);
};

export const deleteOrgTournament = (req, res) => tournaments.deleteTournament(req, res);

// Team add/remove reuse updateTournament's validation and points-table rebuild
// by handing it the resulting team list.
export const addOrgTournamentTeams = async (req, res) => {
  const incoming = Array.isArray(req.body?.teamIds) ? req.body.teamIds.map(String) : [];
  const next = [...new Set([...currentTeamIds(req.tournament), ...incoming])];
  req.body = { teams: next };
  const invites = await applyTeamPlan(req, res, next, await loadInvites(req.tournament._id));
  if (!invites) return undefined;
  await relaxTeamMinimum(req);
  tellInvitedClubs(req, res, invites);
  return tournaments.updateTournament(req, res);
};

/**
 * Remove a team. For a team still waiting on its club this withdraws the
 * invite; for an entered team it takes the team out (and closes the invite it
 * came in on, so that club no longer lists the tournament).
 */
export const removeOrgTournamentTeam = async (req, res) => {
  const teamId = String(req.params.teamId);
  const invites = await loadInvites(req.tournament._id);
  const entered = currentTeamIds(req.tournament).includes(teamId);
  const invite = invites.find((entry) => idOf(entry.team) === teamId);

  if (!entered) {
    if (invite?.status !== "pending") return res.status(404).json({ message: "That team is not in this tournament" });
    await Tournament.updateOne(
      { _id: req.tournament._id, teamInvites: { $elemMatch: { team: invite.team, status: "pending" } } },
      { $set: { "teamInvites.$.status": "withdrawn", "teamInvites.$.respondedAt": new Date() } },
    );
    recordAudit({
      req,
      organization: req.org._id,
      action: "tournament.invite_withdrawn",
      targetType: "tournament",
      targetId: req.tournament._id,
      targetLabel: req.tournament.name,
      metadata: { team: teamId, club: idOf(invite.organization) },
    });
    return res.status(200).json({ withdrawn: true, message: "Invite withdrawn" });
  }

  req.body = { teams: currentTeamIds(req.tournament).filter((id) => id !== teamId) };
  req.pendingTeamCount = invites.filter((entry) => entry.status === "pending").length;
  await relaxTeamMinimum(req);
  if (invite?.status === "accepted") {
    req.teamInvites = closeLeavingInvites(invites.map(copyInvite), new Set([teamId]));
  }
  return tournaments.updateTournament(req, res);
};

/** The host's view of who it invited to one tournament, with their answers. */
export const listOrgTournamentInvites = async (req, res) => {
  try {
    const invites = (await loadInvites(req.tournament._id)).filter((invite) => invite.status !== "withdrawn");
    const [teams, clubs] = await Promise.all([
      Team.find({ _id: { $in: invites.map((invite) => invite.team) } }).select("name shortName logo").lean(),
      TeamOrganization.find({ _id: { $in: invites.map((invite) => invite.organization) } }).select("name").lean(),
    ]);
    const teamById = new Map(teams.map((team) => [idOf(team), team]));
    const clubById = new Map(clubs.map((club) => [idOf(club), club]));
    const items = invites.map((invite) => ({
      team: { _id: invite.team, name: teamById.get(idOf(invite.team))?.name || "Team", shortName: teamById.get(idOf(invite.team))?.shortName || "" },
      club: { _id: invite.organization, name: clubById.get(idOf(invite.organization))?.name || "Club" },
      status: invite.status,
      requestedAt: invite.requestedAt,
      respondedAt: invite.respondedAt,
    }));
    res.status(200).json({ items });
  } catch (error) {
    res.status(500).json({ message: "Could not load the tournament's invites" });
  }
};

const TOURNAMENT_INVITE_FIELDS = "+teamInvites name shortName type format status startDate endDate venue organizationRef";

/**
 * Invites this club has received: the ones waiting for an answer, and the
 * tournaments its teams accepted, so the club can see where it is playing.
 */
export const listReceivedTournamentInvites = async (req, res) => {
  try {
    const orgId = idOf(req.org._id);
    const docs = await Tournament.find({ "teamInvites.organization": req.org._id })
      .select(TOURNAMENT_INVITE_FIELDS)
      .populate("organizationRef", "name")
      .sort({ startDate: -1 })
      .lean();
    const rows = [];
    for (const doc of docs) {
      for (const invite of doc.teamInvites || []) {
        if (idOf(invite.organization) !== orgId) continue;
        if (invite.status === "accepted" || (invite.status === "pending" && doc.status !== "completed")) {
          rows.push({ doc, invite });
        }
      }
    }
    const teams = await Team.find({ _id: { $in: rows.map((row) => row.invite.team) } }).select("name shortName").lean();
    const teamById = new Map(teams.map((team) => [idOf(team), team]));
    const items = rows.map(({ doc, invite }) => ({
      tournament: {
        _id: doc._id,
        name: doc.name,
        shortName: doc.shortName || "",
        type: doc.type,
        format: doc.format,
        status: doc.status,
        startDate: doc.startDate,
        endDate: doc.endDate,
        venue: doc.venue || "",
      },
      host: { _id: doc.organizationRef?._id || doc.organizationRef, name: doc.organizationRef?.name || "" },
      team: { _id: invite.team, name: teamById.get(idOf(invite.team))?.name || "Team" },
      status: invite.status,
      requestedAt: invite.requestedAt,
      respondedAt: invite.respondedAt,
    }));
    items.sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1));
    res.status(200).json({ items });
  } catch (error) {
    res.status(500).json({ message: "Could not load your tournament invites" });
  }
};

/**
 * The invited club accepts or declines. Only an owner or admin of that club
 * answers, once. Accepting enters the team (and its points-table row);
 * declining leaves the tournament as it was, and the host sees the answer.
 */
export const respondToTournamentInvite = async (req, res) => {
  try {
    const accept = req.body.decision === "accept";
    const teamId = new mongoose.Types.ObjectId(String(req.body.teamId));
    const doc = await Tournament.findOne({
      _id: req.params.tournamentId,
      teamInvites: { $elemMatch: { organization: req.org._id, team: teamId } },
    })
      .select("+teamInvites name status organizationRef")
      .lean();
    if (!doc) return res.status(404).json({ message: "Invite not found" });
    const invite = doc.teamInvites.find(
      (entry) => idOf(entry.organization) === idOf(req.org._id) && idOf(entry.team) === idOf(teamId),
    );
    if (invite.status === "withdrawn") {
      return res.status(409).json({ message: "The host club withdrew this invite.", code: "TOURNAMENT_INVITE_WITHDRAWN" });
    }
    if (invite.status !== "pending") {
      return res.status(409).json({ message: "This invite was already answered.", code: "TOURNAMENT_INVITE_ANSWERED" });
    }
    if (accept && doc.status === "completed") {
      return res.status(409).json({ message: "This tournament has finished.", code: "TOURNAMENT_INVITE_CLOSED" });
    }

    const updated = await Tournament.findOneAndUpdate(
      {
        _id: doc._id,
        teamInvites: { $elemMatch: { organization: req.org._id, team: teamId, status: "pending" } },
      },
      {
        $set: {
          "teamInvites.$.status": accept ? "accepted" : "declined",
          "teamInvites.$.respondedBy": req.user?._id || null,
          "teamInvites.$.respondedAt": new Date(),
        },
        ...(accept ? { $addToSet: { teams: teamId } } : {}),
      },
      { new: true },
    )
      .select("_id name")
      .lean();
    if (!updated) {
      return res.status(409).json({ message: "This invite was already answered.", code: "TOURNAMENT_INVITE_ANSWERED" });
    }
    if (accept) {
      await Tournament.updateOne(
        { _id: doc._id, "pointsTable.team": { $ne: teamId } },
        { $push: { pointsTable: tournaments.pointsRow(teamId) } },
      );
    }

    await recordAudit({
      req,
      organization: req.org._id,
      action: accept ? "tournament.invite_accepted" : "tournament.invite_declined",
      targetType: "tournament",
      targetId: doc._id,
      targetLabel: doc.name,
      metadata: { host: idOf(doc.organizationRef), team: idOf(teamId) },
    });

    res.status(200).json({
      invite: {
        tournament: { _id: doc._id, name: doc.name },
        team: { _id: teamId },
        status: accept ? "accepted" : "declined",
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Could not answer the invite" });
  }
};

export const getOrgTournamentPointsTable = (req, res) =>
  tournaments.getTournamentPointsTable(req, res);

export const getOrgTournamentFixtures = (req, res) => tournaments.getTournamentFixtures(req, res);

export const recomputeOrgTournamentPoints = (req, res) => {
  req.body = { ...(req.body || {}), tournamentId: req.params.tournamentId };
  return tournaments.updatePointsTable(req, res);
};

export const setOrgTournamentSquad = (req, res) => tournaments.setTournamentSquad(req, res);
export const getOrgTournamentSquad = (req, res) => tournaments.getTournamentSquad(req, res);
export const deleteOrgTournamentSquad = (req, res) => tournaments.deleteTournamentSquad(req, res);

export const createOrgTournamentMatch = (req, res) => tournaments.createTournamentMatch(req, res);
export const setOrgTournamentGroups = (req, res) => tournaments.setTournamentGroups(req, res);
export const previewOrgTournamentFixtures = (req, res) =>
  tournaments.previewTournamentFixtures(req, res);
export const applyOrgTournamentFixtures = (req, res) =>
  tournaments.applyTournamentFixtures(req, res);

export const setOrgTournamentAwards = (req, res) => tournaments.setTournamentAwards(req, res);
export const setOrgTournamentOfficialAwards = (req, res) =>
  tournaments.setTournamentOfficialAwards(req, res);

// ---------------------------------------------------------------------------
// Series
// ---------------------------------------------------------------------------

// A fixture links to a series through `Match.series`, a string that historically
// held either the id, the slug or the name. New writes always store the id; the
// reader accepts the slug too so imported fixtures still show up. The name is
// deliberately not accepted: two series may share a name.
const seriesMatchKeys = (series) =>
  [series?._id, series?.slug].filter(Boolean).map((value) => String(value));

const idOf = (value) => String(value?._id || value || "");

const teamSummary = (team) => ({
  _id: team?._id || team || null,
  name: team?.name || team?.shortName || "Unknown team",
  shortName: team?.shortName || "",
  logo: team?.logo || "",
});

const matchStart = (match) => {
  if (!match?.startAt) return Number.POSITIVE_INFINITY;
  const value = new Date(match.startAt).getTime();
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
};

const matchNumber = (match) => {
  const value = Number(match?.seriesMatchNumber);
  return Number.isFinite(value) && value > 0 ? value : Number.POSITIVE_INFINITY;
};

/**
 * Linked matches in playing order: an explicit series match number wins, then
 * the scheduled time, then the order the documents were created. Matches without
 * a number sort after numbered ones rather than being treated as match zero.
 */
const orderSeriesMatches = (matches = []) =>
  [...matches].sort(
    (a, b) =>
      matchNumber(a) - matchNumber(b) ||
      matchStart(a) - matchStart(b) ||
      new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
  );

const loadSeriesMatches = async (series, orgId) =>
  Match.find({ organizationRef: orgId, series: { $in: seriesMatchKeys(series) } })
    .select("title venue matchType status startAt teams result tieResolution resultText series seriesMatchNumber createdAt")
    .populate("teams", "name shortName logo")
    .populate("result.winner", "name shortName logo")
    .lean();

/**
 * Series score from linked results. This is the only source of truth for wins,
 * ties and no-results; no endpoint lets a client set them by hand.
 *
 * A completed match with a winner counts a win for that side. A tie/draw adds to
 * `ties` and a completed match without a winner (or an abandoned fixture) adds to
 * `noResult`. A live/upcoming fixture is listed but changes no count.
 */
export function computeSeriesScore(series, matches = []) {
  const rows = new Map();
  for (const team of series?.teams || []) {
    const id = idOf(team);
    if (!id) continue;
    rows.set(id, {
      team: teamSummary(team),
      played: 0,
      wins: 0,
      ties: 0,
      noResult: 0,
    });
  }

  const countFor = (teamIds, key) => {
    for (const teamId of teamIds) {
      if (rows.has(teamId)) rows.get(teamId)[key] += 1;
    }
  };

  let completed = 0;
  let ties = 0;
  let noResult = 0;

  for (const match of matches) {
    const present = (match.teams || []).map(idOf).filter((teamId) => rows.has(teamId));
    if (!present.length) continue;

    if (match.status === "abandoned") {
      noResult += 1;
      countFor(present, "noResult");
      continue;
    }
    if (match.status !== "completed") continue;

    completed += 1;
    countFor(present, "played");

    const winnerId = idOf(match.result?.winner);
    const resultType = String(match.result?.resultType || "").toLowerCase();
    if (winnerId && present.includes(winnerId)) {
      rows.get(winnerId).wins += 1;
    } else if (
      resultType === "tie" ||
      resultType === "draw" ||
      match.tieResolution === "declared_tie"
    ) {
      ties += 1;
      countFor(present, "ties");
    } else {
      noResult += 1;
      countFor(present, "noResult");
    }
  }

  const teams = [...rows.values()];
  const maxWins = Math.max(0, ...teams.map((row) => row.wins));
  const leaders = teams.filter((row) => row.wins === maxWins);
  // Equal wins at the top is a draw, which is exactly what the complete action
  // reports. With no completed match there is no winner to declare yet.
  const decided = maxWins > 0 && leaders.length === 1;
  const winner = decided ? leaders[0].team : null;

  return {
    matches: matches.length,
    completed,
    ties,
    noResult,
    teams,
    leader: winner,
    winner,
    outcome: decided ? "winner" : completed > 0 ? "drawn" : "pending",
  };
}

const seriesMatchRow = (match) => ({
  _id: match._id,
  title: match.title,
  venue: match.venue || "",
  matchType: match.matchType,
  status: match.status,
  startAt: match.startAt || null,
  series: match.series || "",
  seriesMatchNumber: match.seriesMatchNumber ?? null,
  teams: (match.teams || []).map(teamSummary),
  result: match.result
    ? {
        winner: match.result.winner ? teamSummary(match.result.winner) : null,
        resultType: match.result.resultType || "",
        margin: match.result.margin || "",
        description: match.result.description || "",
      }
    : null,
  resultText: match.resultText || "",
});

const seriesDetailPayload = (series, matches) => {
  const ordered = orderSeriesMatches(matches);
  return {
    ...series,
    teams: (series.teams || []).map(teamSummary),
    winner: series.winner ? teamSummary(series.winner) : null,
    matches: ordered.map(seriesMatchRow),
    score: computeSeriesScore(series, ordered),
  };
};

const findPopulatedSeries = (orgId, seriesId) =>
  Series.findOne({ _id: seriesId, organizationRef: orgId })
    .populate("teams", "name shortName logo")
    .populate("winner", "name shortName logo")
    .lean();

const sendSeriesDetail = async (req, res) => {
  const series = await findPopulatedSeries(req.org._id, req.series._id);
  if (!series) return res.status(404).json({ message: "Series not found" });
  const matches = await loadSeriesMatches(series, req.org._id);
  return res.status(200).json(seriesDetailPayload(series, matches));
};

export const listOrgSeries = async (req, res) => {
  try {
    const items = await Series.find({ organizationRef: req.org._id })
      .populate("teams", "name shortName logo")
      .sort({ startDate: -1, createdAt: -1 })
      .lean();
    res.status(200).json({ items, total: items.length });
  } catch (error) {
    res.status(500).json({ message: "Failed to load your series" });
  }
};

/**
 * QA gap 6: a series is played between this club's own teams. Before, any team
 * id was taken, so a club could put another club's team in a series and then
 * schedule fixtures against it without asking; another club is now asked
 * through a match request (gap 2). Teams already in a series stay.
 */
async function allowSeriesTeams(req, res, existing = []) {
  const teams = req.body?.teams;
  if (teams === undefined) return true;
  const keep = new Set((existing || []).map(idOf));
  const fresh = [...new Set((Array.isArray(teams) ? teams : []).map(idOf))].filter((id) => id && !keep.has(id));
  if (!fresh.length) return true;
  if (fresh.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    res.status(400).json({ message: "One or more teams do not exist", code: "SERIES_TEAM_NOT_FOUND" });
    return false;
  }
  const own = await Team.countDocuments({ _id: { $in: fresh }, organizationRef: req.org._id });
  if (own !== fresh.length) {
    res.status(422).json({
      message: "A series is played between your own teams. To play another club, send them a match request under Matches.",
      code: "SERIES_TEAM_NOT_IN_ORG",
    });
    return false;
  }
  return true;
}

export const createOrgSeries = async (req, res) => {
  try {
    if (!(await allowSeriesTeams(req, res))) return undefined;
  } catch {
    return res.status(500).json({ message: "Could not check the series' teams" });
  }
  return seriesController.createSeries(req, res);
};

// The detail read carries the linked fixtures and the score computed from their
// results. It replaces the public series payload on the org route: an owner sees
// their whole roster (no public hidden-team projection) and the score the owner
// screen displays.
export const getOrgSeries = async (req, res) => {
  try {
    return await sendSeriesDetail(req, res);
  } catch (error) {
    return res.status(500).json({ message: "Failed to load the series" });
  }
};

export const updateOrgSeries = async (req, res) => {
  // `winner` is an outcome, not an editable field. It is set by the complete
  // action from the linked results, so a body can never award a series.
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, "winner")) {
    const { winner, ...rest } = req.body;
    req.body = rest;
  }
  try {
    if (!(await allowSeriesTeams(req, res, req.series?.teams))) return undefined;
  } catch {
    return res.status(500).json({ message: "Could not check the series' teams" });
  }
  return seriesController.updateSeries(req, res);
};

export const deleteOrgSeries = (req, res) => seriesController.deleteSeries(req, res);

/**
 * Link an existing, unlinked fixture to this series.
 *
 * The fixture is resolved WITH the caller's organization so another tenant's
 * match is a 404. It must not already belong to a series, and every side in it
 * must be one of the series' teams. A completed series is frozen so its result
 * cannot be rewritten by adding or removing games.
 */
export const linkOrgSeriesMatch = async (req, res) => {
  try {
    if (req.series.status === "completed") {
      return res.status(409).json({
        message: "A completed series cannot change its matches",
        code: "SERIES_COMPLETED",
      });
    }

    const match = await Match.findOne({
      _id: req.params.matchId,
      organizationRef: req.org._id,
    });
    if (!match) {
      return res.status(404).json({ message: "Match not found", code: "MATCH_NOT_FOUND" });
    }
    if (match.series) {
      return res.status(409).json({
        message: "That match already belongs to a series",
        code: "MATCH_ALREADY_LINKED",
      });
    }

    const seriesTeams = new Set((req.series.teams || []).map(String));
    const matchTeams = (match.teams || []).map(String);
    if (!matchTeams.length || !matchTeams.every((teamId) => seriesTeams.has(teamId))) {
      return res.status(422).json({
        message: "Both teams must be part of this series",
        code: "MATCH_TEAM_NOT_IN_SERIES",
      });
    }

    match.series = String(req.series._id);
    if (!match.seriesMatchNumber) {
      const last = await Match.findOne({
        organizationRef: req.org._id,
        series: String(req.series._id),
        _id: { $ne: match._id },
      })
        .sort({ seriesMatchNumber: -1 })
        .select("seriesMatchNumber")
        .lean();
      const next = Number(last?.seriesMatchNumber);
      match.seriesMatchNumber = Number.isFinite(next) && next > 0 ? next + 1 : 1;
    }
    await match.save();

    emitToAll("match:updateList");
    return await sendSeriesDetail(req, res);
  } catch (error) {
    return res.status(500).json({ message: "Failed to link the match" });
  }
};

/** Remove a fixture from this series without deleting the match itself. */
export const unlinkOrgSeriesMatch = async (req, res) => {
  try {
    if (req.series.status === "completed") {
      return res.status(409).json({
        message: "A completed series cannot change its matches",
        code: "SERIES_COMPLETED",
      });
    }

    const match = await Match.findOne({
      _id: req.params.matchId,
      organizationRef: req.org._id,
    });
    if (!match || String(match.series) !== String(req.series._id)) {
      return res.status(404).json({ message: "Match not found in this series", code: "MATCH_NOT_FOUND" });
    }

    match.series = "";
    match.seriesMatchNumber = null;
    await match.save();

    emitToAll("match:updateList");
    return await sendSeriesDetail(req, res);
  } catch (error) {
    return res.status(500).json({ message: "Failed to unlink the match" });
  }
};

/**
 * Mark the series completed. The winner is recomputed here from the linked
 * results and written to `Series.winner`; a tie at the top stores no winner and
 * the response says `drawn` so the UI can show it without inventing a champion.
 */
export const completeOrgSeries = async (req, res) => {
  try {
    const series = await Series.findOne({
      _id: req.series._id,
      organizationRef: req.org._id,
    }).populate("teams", "name shortName logo");
    if (!series) return res.status(404).json({ message: "Series not found" });

    const matches = await loadSeriesMatches(series, req.org._id);
    const score = computeSeriesScore(series.toObject(), matches);

    series.status = "completed";
    series.winner = score.winner?._id || null;
    await series.save();

    emitToAll("match:updateList");
    return await sendSeriesDetail(req, res);
  } catch (error) {
    return res.status(500).json({ message: "Failed to complete the series" });
  }
};

export default {
  listOrgTournaments,
  createOrgTournament,
  getOrgTournament,
  updateOrgTournament,
  deleteOrgTournament,
  addOrgTournamentTeams,
  removeOrgTournamentTeam,
  listOrgTournamentInvites,
  listReceivedTournamentInvites,
  respondToTournamentInvite,
  getOrgTournamentPointsTable,
  getOrgTournamentFixtures,
  recomputeOrgTournamentPoints,
  setOrgTournamentSquad,
  getOrgTournamentSquad,
  deleteOrgTournamentSquad,
  createOrgTournamentMatch,
  setOrgTournamentGroups,
  previewOrgTournamentFixtures,
  applyOrgTournamentFixtures,
  setOrgTournamentAwards,
  setOrgTournamentOfficialAwards,
  listOrgSeries,
  createOrgSeries,
  getOrgSeries,
  updateOrgSeries,
  deleteOrgSeries,
};
