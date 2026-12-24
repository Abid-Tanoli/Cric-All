import mongoose from "mongoose";
import Match from "../models/Match.js";
import { PERMISSIONS, roleHasPermission } from "../permissions/orgPermissions.js";
import { isPlatformAdmin, resolveOrgAccess } from "./orgAccess.js";
import { visitingClubTeams } from "../services/visitingClubs.js";

// Phase 9: who may write to a match.
//
// The permission matrix has always carried `score_match` (owner, admin,
// manager, score_handler) and the UI labels those roles, but the scoring routes
// were mounted behind the platform-wide `requireAdmin`. That made the permission
// dead: an invited score handler was shown a role that could do nothing, and
// every `403 Admin role required` came from a check that ignored the tenant.
//
// The rule is now the same shape as every other organization write: the match
// carries its tenant in `organizationRef`, the caller's active Membership in
// *that* organization is what grants the right, and platform Admins keep
// supervisory access (audited, as everywhere else). A match with no
// `organizationRef` is a pre-Phase-6 fixture with no tenant, so it stays
// platform-admin-only rather than falling open.
//
// Two permissions, because "running the match" and "picking the squad" are
// different jobs:
//
//   SCORE_MATCH  ball-by-ball and the innings around it — /score, /field-click,
//                /edit-ball, /end-innings, /openers (the batters at the
//                crease), /toss, /status, /mom. This is what the
//                `score_handler` role is for.
//   CREATE_MATCH squad composition — /playing-xi, /squad15,
//                /twelfth-man, /bowling-xi, /team-roles. This mirrors the
//                org-scoped `PUT /organizations/:id/matches/:matchId/squads`,
//                which has always been gated on CREATE_MATCH (see
//                `matchWrite` in organizationRoutes.js). A score_handler must
//                not be able to appoint captains and wicket-keepers.

/**
 * Resolve write access to one match against a specific org permission.
 *
 * Returns `{ allowed, via, reason, organization, requiredPermission }`. `via` is
 * one of platform_admin, membership (a role holding the permission) or none,
 * and is what the audit entry records so a later reader can tell which rule let
 * the call through.
 */
/**
 * The visiting-club rule (club vs club fixtures, see services/visitingClubs.js).
 * Called only when the host club itself does not let the caller through.
 *
 *   CREATE_MATCH with a team id: a visiting club's owner/admin/manager may set
 *               the XI, roles, 12th Man and Super Sub of THEIR OWN team only.
 *   SCORE_MATCH: the host runs the scoring. A visiting club's scorer may score
 *               only once the host has named them in `assignedScorers`.
 *   anything else (toss, scorers, reset, fixture edits) stays with the host.
 *
 * Returns null when the caller is not in any visiting club, so the host's own
 * refusal stands.
 */
async function resolveVisitingClubAccess(req, match, requiredPermission, teamId) {
  const clubs = await visitingClubTeams(match);
  if (!clubs.size) return null;

  const standings = await Promise.all(
    [...new Set(clubs.values())].map(async (orgId) => [orgId, await resolveOrgAccess({ _id: orgId }, req.user)])
  );
  const memberOf = standings.filter(([, access]) => access.membership);
  if (!memberOf.length) return null;
  const permitted = memberOf.filter(([, access]) => roleHasPermission(access.roles, requiredPermission));
  const deny = (reason, code, organization = memberOf[0][0]) => ({
    allowed: false, via: "none", reason, code, organization, requiredPermission,
  });

  if (!permitted.length) {
    return deny(
      requiredPermission === PERMISSIONS.SCORE_MATCH
        ? "Your role in your club does not allow scoring."
        : "Your role in your club does not allow setting the squads for a match.",
      "ORG_PERMISSION_DENIED"
    );
  }

  if (requiredPermission === PERMISSIONS.SCORE_MATCH) {
    const userId = String(req.user?._id || req.user?.id || "");
    const assigned = (match?.assignedScorers || []).map((id) => String(id?._id || id));
    if (assigned.includes(userId)) {
      return { allowed: true, via: "assigned_scorer", organization: permitted[0][0], requiredPermission };
    }
    return deny(
      "The host club runs the scoring for this match. Ask the host to choose you as the scorer.",
      "MATCH_SCORER_NOT_ASSIGNED"
    );
  }

  if (requiredPermission === PERMISSIONS.CREATE_MATCH && teamId) {
    const teamOrg = clubs.get(String(teamId));
    const own = teamOrg && permitted.find(([orgId]) => orgId === teamOrg);
    if (own) {
      return { allowed: true, via: "visiting_club", organization: teamOrg, teamId: String(teamId), requiredPermission };
    }
    return deny("You can set only your own club's team for this match.", "MATCH_TEAM_NOT_YOURS");
  }

  return deny("Only the host club can change this for this match.", "MATCH_HOST_ONLY");
}

export async function resolveMatchAccess(
  req,
  match,
  requiredPermission = PERMISSIONS.SCORE_MATCH,
  { teamId = null } = {}
) {
  if (!req?.user) return { allowed: false, via: "none", reason: "Not signed in" };

  if (isPlatformAdmin(req)) {
    return {
      allowed: true,
      via: "platform_admin",
      organization: match?.organizationRef || null,
      requiredPermission,
    };
  }

  const organizationId = match?.organizationRef || null;
  if (!organizationId) {
    return {
      allowed: false,
      via: "none",
      reason: "This match does not belong to an organization, so only a platform admin can change it.",
      code: "MATCH_PLATFORM_ONLY",
      requiredPermission,
    };
  }

  const access = await resolveOrgAccess({ _id: organizationId }, req.user);
  if (!access.membership || !roleHasPermission(access.roles, requiredPermission)) {
    const visiting = await resolveVisitingClubAccess(req, match, requiredPermission, teamId);
    if (visiting) return visiting;
  }
  if (!access.membership) {
    return {
      allowed: false,
      via: "none",
      reason: "You are not a member of this organization.",
      code: "ORG_MEMBERSHIP_REQUIRED",
      organization: organizationId,
      requiredPermission,
    };
  }

  if (!roleHasPermission(access.roles, requiredPermission)) {
    return {
      allowed: false,
      via: "none",
      reason: requiredPermission === PERMISSIONS.SCORE_MATCH
        ? "Your role in this organization does not allow scoring."
        : "Your role in this organization does not allow setting the squads for a match.",
      code: "ORG_PERMISSION_DENIED",
      requiredPermission,
      organization: organizationId,
    };
  }

  // P2: per-match scorer assignment. When a match names its scorers, only those
  // users (plus the club's own admins/managers and platform admins, who keep
  // supervisory access) may run it. An unassigned match keeps the Phase 9 rule
  // so nothing that worked before this feature changes behaviour.
  const assignedScorers = (match?.assignedScorers || []).map((id) => String(id?._id || id));
  if (requiredPermission === PERMISSIONS.SCORE_MATCH && assignedScorers.length) {
    const userId = String(req.user?._id || req.user?.id || "");
    const isAssigned = assignedScorers.includes(userId);
    const isOrgAdmin = access.roles.some((role) => ["owner", "admin", "manager"].includes(role));
    if (!isAssigned && !isOrgAdmin) {
      return {
        allowed: false,
        via: "none",
        reason: "This match is assigned to a specific scorer. Ask an admin to assign you.",
        code: "MATCH_SCORER_NOT_ASSIGNED",
        organization: organizationId,
        requiredPermission,
      };
    }
  }

  return {
    allowed: true,
    via: "membership",
    organization: organizationId,
    roles: access.roles,
    requiredPermission,
  };
}

/** Back-compat alias: scoring access is the SCORE_MATCH specialization. */
export const resolveMatchScoreAccess = (req, match) =>
  resolveMatchAccess(req, match, PERMISSIONS.SCORE_MATCH);

/**
 * Express guard for match write routes. `idParam` is the route parameter that
 * holds the match id, so the same guard serves `:id` and `:matchId` routes.
 * `roleDeniedMessage` replaces the generic refusal when the caller is a member
 * whose role lacks `permission`, so a route can say what was actually refused.
 *
 * Sets `req.matchAccess` for downstream controllers and auditing.
 */
export function requireMatchAccess(idParam = "matchId", permission = PERMISSIONS.SCORE_MATCH, { roleDeniedMessage, teamScoped = false } = {}) {
  return async (req, res, next) => {
    try {
      if (!req.user) return res.status(401).json({ message: "Not authorized" });

      const matchId = req.params?.[idParam];
      if (!matchId || !mongoose.Types.ObjectId.isValid(matchId)) {
        return res.status(400).json({ message: "Match id is not valid" });
      }

      const match = await Match.findById(matchId).select("organizationRef assignedScorers teams opponentRequest").lean();
      if (!match) return res.status(404).json({ message: "Match not found" });

      // A team-scoped route (the body names one team) lets a visiting club
      // change its own team; every other route stays with the host.
      const teamId = teamScoped && req.body?.teamId ? String(req.body.teamId) : null;
      const access = await resolveMatchAccess(req, match, permission, { teamId });
      req.matchAccess = access;
      if (!access.allowed) {
        return res.status(403).json({
          message: access.code === "ORG_PERMISSION_DENIED" && roleDeniedMessage ? roleDeniedMessage : access.reason,
          code: access.code || "ORG_PERMISSION_DENIED",
          requiredPermission: access.requiredPermission || permission,
        });
      }

      // QA gap 2: a match request is set up and scored only once the other
      // club has accepted it. Checked after access, so a stranger still gets
      // the plain refusal and learns nothing about the request.
      const requestStatus = match.opponentRequest?.status;
      if (requestStatus === "pending") {
        return res.status(409).json({
          message: "The other club has not accepted this match yet. It can be set up and scored once they accept.",
          code: "MATCH_REQUEST_PENDING",
        });
      }
      if (requestStatus === "declined") {
        return res.status(409).json({
          message: "The other club declined this match.",
          code: "MATCH_REQUEST_DECLINED",
        });
      }

      return next();
    } catch (err) {
      return res.status(500).json({ message: "Failed to check match access" });
    }
  };
}

/** Guard for ball-by-ball and innings routes. */
export const requireMatchScoreAccess = (idParam = "matchId") =>
  requireMatchAccess(idParam, PERMISSIONS.SCORE_MATCH);

export default { resolveMatchAccess, resolveMatchScoreAccess, requireMatchAccess, requireMatchScoreAccess };
