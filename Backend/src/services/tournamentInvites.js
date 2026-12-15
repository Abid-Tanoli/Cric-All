import mongoose from "mongoose";
import Team from "../models/Team.js";
import Tournament from "../models/Tournament.js";
import Membership from "../models/Membership.js";
import User from "../models/User.js";
import { sendMailFireAndForget } from "../utils/mailer.js";
import { publicTeamClause } from "../utils/publicProjection.js";

// QA gap 6 (Abid, 14 Dec 2026): a club could put any team on CricAll into its
// tournament, another club's included, without asking. The rule is the one
// for match requests (gap 2): another club's team is invited, and it only
// joins once an owner or admin of that club accepts.
//
// This module decides, for the teams a host lists, which join at once and which
// become invites, and tells the invited clubs. The routes live in
// controllers/orgCompetitionsController.js.

/** How many unanswered tournament invites one club may have waiting at another. */
export const MAX_PENDING_INVITES_PER_CLUB = 5;

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

export const inviteError = (message, code, status = 422) => {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
};

const idOf = (value) => String(value?._id || value || "");

const uniqueIds = (values) => {
  const seen = new Set();
  for (const value of Array.isArray(values) ? values : []) {
    const id = idOf(value);
    if (id) seen.add(id);
  }
  return [...seen];
};

/** Pending invites from this host to each of these clubs, across its live tournaments. */
async function pendingInvitesByClub(hostId, clubIds) {
  if (!clubIds.length) return new Map();
  const clubs = clubIds.map((id) => new mongoose.Types.ObjectId(id));
  const rows = await Tournament.aggregate([
    {
      $match: {
        organizationRef: new mongoose.Types.ObjectId(String(hostId)),
        status: { $ne: "completed" },
        "teamInvites.organization": { $in: clubs },
      },
    },
    { $unwind: "$teamInvites" },
    { $match: { "teamInvites.status": "pending", "teamInvites.organization": { $in: clubs } } },
    { $group: { _id: "$teamInvites.organization", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

/**
 * Split the teams a host lists for its tournament.
 *
 * - Teams already entered stay entered (older tournaments may hold another
 *   club's team from before this rule; they are left alone).
 * - The host's own teams join at once. Its guest sides (opponents typed by
 *   name, not on CricAll) do not: a tournament takes CricAll teams only
 *   (Abid, 15 Dec 2026).
 * - Another club's public, non-guest team of an active club becomes an invite.
 * - Anything else (a private or guest team of another club, a team with no
 *   club, an inactive club) is refused.
 * - A team already invited and waiting stays an invite; it is never entered by
 *   listing it again.
 *
 * Returns the ids to store in `teams`, the new invites, and how many invites
 * will be waiting once this change is saved (they count toward the minimum).
 */
export async function planTournamentTeams({ orgId, requestedIds, currentTeamIds = [], invites = [] }) {
  const current = new Set(uniqueIds(currentTeamIds));
  const waiting = new Set(invites.filter((invite) => invite.status === "pending").map((invite) => idOf(invite.team)));
  const requested = uniqueIds(requestedIds);

  const keep = requested.filter((id) => current.has(id));
  const fresh = requested.filter((id) => !current.has(id) && !waiting.has(id));
  if (fresh.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    throw inviteError("One or more teams do not exist", "TOURNAMENT_TEAM_NOT_FOUND", 400);
  }

  const found = fresh.length
    ? await Team.find({ _id: { $in: fresh } }).select("_id name organizationRef isGuest").lean()
    : [];
  if (found.length !== fresh.length) {
    throw inviteError("One or more teams do not exist", "TOURNAMENT_TEAM_NOT_FOUND", 400);
  }

  const ownGuest = found.find((team) => idOf(team.organizationRef) === idOf(orgId) && team.isGuest);
  if (ownGuest) {
    throw inviteError(
      `${ownGuest.name} is a guest side, not a CricAll team. A tournament takes CricAll teams only: your own teams, or another club's team by invite.`,
      "TOURNAMENT_TEAM_NOT_AVAILABLE",
    );
  }
  const own = found.filter((team) => idOf(team.organizationRef) === idOf(orgId)).map((team) => idOf(team));
  const otherIds = found.filter((team) => idOf(team.organizationRef) !== idOf(orgId)).map((team) => team._id);

  const newInvites = [];
  if (otherIds.length) {
    const open = await Team.find({
      _id: { $in: otherIds },
      organizationRef: { $nin: [null, orgId] },
      isGuest: { $ne: true },
      ...publicTeamClause(),
    })
      .select("_id name organizationRef")
      .populate("organizationRef", "name isActive")
      .lean();
    const usable = open.filter((team) => team.organizationRef?._id && team.organizationRef.isActive !== false);
    if (usable.length !== otherIds.length) {
      const usableIds = new Set(usable.map((team) => idOf(team)));
      const refused = found.find((team) => otherIds.some((id) => idOf(id) === idOf(team)) && !usableIds.has(idOf(team)));
      throw inviteError(
        `${refused?.name || "That team"} cannot be invited. Pick your own teams, or search for another club's team.`,
        "TOURNAMENT_TEAM_NOT_AVAILABLE",
      );
    }

    const perClub = new Map();
    for (const team of usable) {
      const clubId = idOf(team.organizationRef);
      perClub.set(clubId, (perClub.get(clubId) || 0) + 1);
    }
    const already = await pendingInvitesByClub(orgId, [...perClub.keys()]);
    for (const team of usable) {
      const clubId = idOf(team.organizationRef);
      const total = (already.get(clubId) || 0) + perClub.get(clubId);
      if (total > MAX_PENDING_INVITES_PER_CLUB) {
        throw inviteError(
          `${team.organizationRef.name} already has ${already.get(clubId) || 0} of your tournament invites waiting. Wait for them to answer first.`,
          "TOURNAMENT_INVITE_LIMIT",
          429,
        );
      }
    }

    for (const team of usable) {
      newInvites.push({
        team: team._id,
        organization: team.organizationRef._id,
        teamName: team.name,
        clubName: team.organizationRef.name || "",
      });
    }
  }

  return {
    joinIds: [...keep, ...own],
    newInvites,
    pendingCount: waiting.size + newInvites.length,
  };
}

/**
 * The stored invite list after adding new invites. A team that was invited
 * before (declined, withdrawn, or removed after accepting) is asked again in
 * the same entry, so one team never has two rows.
 */
export function mergeInvites(existing = [], newInvites = [], userId = null) {
  const now = new Date();
  const rows = existing.map((invite) => ({ ...(invite.toObject ? invite.toObject() : invite) }));
  for (const invite of newInvites) {
    const row = {
      team: invite.team,
      organization: invite.organization,
      status: "pending",
      requestedBy: userId,
      requestedAt: now,
      respondedBy: null,
      respondedAt: null,
    };
    const index = rows.findIndex((entry) => idOf(entry.team) === idOf(invite.team));
    if (index >= 0) rows[index] = row;
    else rows.push(row);
  }
  return rows;
}

const shortDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" })
    : "";

/** Best effort: tell each invited club's owners and admins that an invite is waiting. */
export async function notifyTournamentInvites({ host, tournament, invites }) {
  try {
    const byClub = new Map();
    for (const invite of invites) {
      const clubId = idOf(invite.organization);
      if (!byClub.has(clubId)) byClub.set(clubId, []);
      byClub.get(clubId).push(invite);
    }
    for (const [clubId, clubInvites] of byClub) {
      const members = await Membership.find({
        organization: clubId,
        status: "active",
        roles: { $in: ["owner", "admin"] },
      })
        .select("user")
        .lean();
      const users = await User.find({ _id: { $in: members.map((member) => member.user) } }).select("email").lean();
      const teams = clubInvites.map((invite) => invite.teamName).filter(Boolean).join(", ");
      const dates = [shortDate(tournament.startDate), shortDate(tournament.endDate)].filter(Boolean).join(" to ");
      const where = tournament.venue ? ` at ${tournament.venue}` : "";
      const link = `${FRONTEND_URL}/organization?org=${clubId}&s=matches&sub=tournaments`;
      for (const user of users) {
        if (!user.email) continue;
        sendMailFireAndForget({
          to: user.email,
          subject: `Tournament invite from ${host.name}`,
          text: [
            `${host.name} has invited ${teams} to play in ${tournament.name}${dates ? ` (${dates})` : ""}${where}.`,
            "",
            "Open your club's tournaments to accept or decline:",
            link,
            "",
            "Your team only joins the tournament when you accept.",
          ].join("\n"),
        });
      }
    }
  } catch {
    // A missed notice never blocks the invite: it is listed under the club's tournaments.
  }
}
