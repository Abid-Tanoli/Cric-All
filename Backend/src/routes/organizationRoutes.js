import express from 'express';
import { protect, optionalProtect, requireVerifiedEmail } from '../middleware/authMiddleware.js';
import rateLimiter from '../middleware/rateLimiter.js';
import {
  requireAnyOrgPermission,
  requireOrgAdminType,
  requireOrgMembership,
  requireOrgOwner,
  requireOrgPermission,
  requirePlatformAdminDelete,
  isPlatformAdmin,
} from '../middleware/orgAccess.js';
import { PERMISSIONS } from '../permissions/orgPermissions.js';
import validateObjectId from '../middleware/validateObjectId.js';
import validate from '../middleware/validate.js';
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  verificationDecisionSchema,
  addMemberSchema,
  updateMemberSchema,
  createInvitationSchema,
} from '../validators/orgValidators.js';
import {
  createOrgTeamSchema,
  orgTeamAddPlayersSchema,
  orgTeamPlayerRoleSchema,
  orgTeamPlayersSchema,
  updateOrgTeamSchema,
} from '../validators/teamValidators.js';
import {
  createOrgMatchSchema,
  createOrgEventSchema,
  respondMatchRequestSchema,
  respondTournamentInviteSchema,
  setOrgMatchSquadsSchema,
  updateOrgEventSchema,
  updateOrgMatchSchema,
} from '../validators/matchValidators.js';
import {
  listOrganizations,
  getOrganization,
  getPublicOrganizationBySlug,
  createOrganization,
  updateOrganization,
  deleteOrganization,
  getOrganizationTeams,
  getOrganizationTree,
  getRootOrganizations,
  getOrganizationChildren,
  getOrganizationChain,
  getMyOrganizations,
  requestOrganizationVerification,
  reviewOrganizationVerification,
  resetOrganizationVerification,
} from '../controllers/organizationController.js';
import {
  addOrgTeamPlayers,
  createOrgTeam,
  deleteOrgTeam,
  listOrgTeamAvailablePlayers,
  listOrgTeams,
  removeOrgTeamPlayers,
  updateOrgTeam,
  updateOrgTeamPlayerRole,
} from '../controllers/orgTeamsController.js';
import {
  createOrgEvent,
  createOrgMatch,
  deleteOrgEvent,
  deleteOrgMatch,
  listOrgEvents,
  listOrgMatches,
  respondToMatchRequest,
  searchOpponentTeams,
  setOrgMatchSquads,
  setOrgMatchTwelfthMan,
  updateOrgEvent,
  updateOrgMatch,
} from '../controllers/orgMatchesController.js';
import {
  addOrgTournamentTeams,
  applyOrgTournamentFixtures,
  completeOrgSeries,
  createOrgSeries,
  createOrgTournament,
  createOrgTournamentMatch,
  deleteOrgSeries,
  deleteOrgTournament,
  deleteOrgTournamentSquad,
  getOrgSeries,
  getOrgTournament,
  getOrgTournamentFixtures,
  getOrgTournamentPointsTable,
  getOrgTournamentSquad,
  linkOrgSeriesMatch,
  listOrgTournamentInvites,
  listReceivedTournamentInvites,
  respondToTournamentInvite,
  listOrgSeries,
  listOrgTournaments,
  previewOrgTournamentFixtures,
  recomputeOrgTournamentPoints,
  removeOrgTournamentTeam,
  setOrgTournamentAwards,
  setOrgTournamentGroups,
  setOrgTournamentOfficialAwards,
  setOrgTournamentSquad,
  unlinkOrgSeriesMatch,
  updateOrgSeries,
  updateOrgTournament,
} from '../controllers/orgCompetitionsController.js';
import { requireOrgSeries, requireOrgTournament } from '../middleware/orgCompetition.js';
import {
  addOrgMember,
  getMyOrgAccess,
  getOrgOverview,
  listOrgAuditLog,
  listOrgInvitations,
  listOrgMembers,
  createOrgInvitation,
  removeOrgMember,
  revokeOrgInvitation,
  transferOwnership,
  updateOrgMemberRoles,
} from '../controllers/membershipController.js';
import issueReportRateLimit from '../middleware/issueReportRateLimit.js';
import { sponsorLogoUpload } from '../middleware/sponsorUpload.js';
import { imageUploadSingle } from '../middleware/imageUpload.js';
import {
  deleteOrganizationImage,
  uploadOrganizationImage,
} from '../controllers/orgUploadController.js';
import {
  listOrgSponsors,
  createSponsor,
  updateSponsor,
  deleteSponsor,
  reorderSponsors,
  uploadSponsorLogo,
} from '../controllers/sponsorController.js';
import {
  createOrgSponsorSchema,
  updateOrgSponsorSchema,
  reorderSponsorsSchema,
} from '../validators/sponsorValidators.js';
import {
  createOrganizationIssue,
  deleteOrgInvitation,
  deleteOrgMembership,
  getOrganizationIssue,
  listOrganizationIssues,
  requireIssueReportMember,
} from '../controllers/issueReportController.js';

const router = express.Router();
// Self-service: verified platform admins OR verified User accounts. Which one
// may act is decided per-organization by requireOrgPermission.
const manage = [protect, requireVerifiedEmail];
// Owner/manager/coach/captain (manage_players) and content roles
// (publish_content) may attach photos; player/staff may not. Per org + user.
const orgImageUploadRateLimit = rateLimiter({ windowMs: 60_000, max: 10 });

// NOTE: /my must be registered before /:id, otherwise "my" matches the
// ObjectId parameter route and gets rejected by validateObjectId.
router.get('/my', ...manage, getMyOrganizations);
// Fix B: the directory endpoints below are public reads whose *content* is now
// viewer-dependent (fixtures and hidden branches are withheld unless the caller
// is a platform admin, or manages the organization for `/:id`), so each one
// identifies a token when present and continues anonymously when not.
router.get('/', optionalProtect, listOrganizations);
router.get('/tree', optionalProtect, getOrganizationTree);
router.get('/roots', optionalProtect, getRootOrganizations);
// Public club page by human-readable slug. Registered before `/:id`, otherwise
// "public" could be read as an id (and rejected by validateObjectId). No auth
// middleware: this is the anonymous read, and the controller returns a strict
// public projection. Private/inactive/unknown slugs all answer 404.
router.get('/public/:slug', getPublicOrganizationBySlug);

router.post('/', ...manage, requireOrgAdminType, validate(createOrganizationSchema), createOrganization);
router.put('/:id', ...manage, validateObjectId('id'), requireOrgPermission(PERMISSIONS.MANAGE_ORG), validate(updateOrganizationSchema), updateOrganization);
router.delete('/:id', ...manage, validateObjectId('id'), requirePlatformAdminDelete, requireOrgPermission(PERMISSIONS.MANAGE_ORG), deleteOrganization);

// --- verification -----------------------------------------------------------
// Owners ask for a review; only a platform admin can decide. The request route
// is rate limited so a rejected org cannot spam the review queue.
const verificationRequestRateLimit = rateLimiter({ windowMs: 60_000, max: 5 });
const withDecision = (decision) => (req, res, next) => {
  req.params.decision = decision;
  return reviewOrganizationVerification(req, res, next);
};
const reviewVerification = withDecision("approve");
const rejectVerification = withDecision("reject");

router.post(
  '/:id/verification/request',
  ...manage,
  validateObjectId('id'),
  requireOrgPermission(PERMISSIONS.MANAGE_ORG),
  verificationRequestRateLimit,
  requestOrganizationVerification
);
router.post(
  '/:id/verification/approve',
  ...manage,
  validateObjectId('id'),
  (req, res, next) =>
    isPlatformAdmin(req) ? next() : res.status(403).json({ message: "Platform admin required", code: "ORG_ADMIN_REQUIRED" }),
  validate(verificationDecisionSchema),
  reviewVerification
);
router.post(
  '/:id/verification/reject',
  ...manage,
  validateObjectId('id'),
  (req, res, next) =>
    isPlatformAdmin(req) ? next() : res.status(403).json({ message: "Platform admin required", code: "ORG_ADMIN_REQUIRED" }),
  validate(verificationDecisionSchema),
  rejectVerification
);
router.post(
  '/:id/verification/reset',
  ...manage,
  validateObjectId('id'),
  (req, res, next) =>
    isPlatformAdmin(req) ? next() : res.status(403).json({ message: "Platform admin required", code: "ORG_ADMIN_REQUIRED" }),
  validate(verificationDecisionSchema),
  resetOrganizationVerification
);

router.get('/:id', optionalProtect, validateObjectId('id'), getOrganization);
router.get('/:id/children', optionalProtect, validateObjectId('id'), getOrganizationChildren);
router.get('/:id/chain', optionalProtect, validateObjectId('id'), getOrganizationChain);
// Round 5: public by design (organization profile pages read it), but the teams
// it returns are sanitized, and the response shape depends on whether the caller
// manages the owning organization. `optionalProtect` identifies them when it can
// and never rejects an anonymous reader.
router.get('/:id/teams', optionalProtect, validateObjectId('id'), getOrganizationTeams);

// --- members -----------------------------------------------------------------
// Read: any active member. Write: manage_members (or invite_members to add).
router.get('/:id/members', ...manage, validateObjectId('id'), requireOrgMembership, listOrgMembers);
router.post('/:id/members', ...manage, validateObjectId('id'), requireOrgPermission(PERMISSIONS.INVITE_MEMBERS), validate(addMemberSchema), addOrgMember);
router.patch('/:id/members/:userId', ...manage, validateObjectId('id'), validateObjectId('userId'), requireOrgPermission(PERMISSIONS.MANAGE_MEMBERS), validate(updateMemberSchema), updateOrgMemberRoles);
router.delete('/:id/members/:userId', ...manage, validateObjectId('id'), requirePlatformAdminDelete, requireOrgPermission(PERMISSIONS.MANAGE_MEMBERS), validateObjectId('userId'), deleteOrgMembership);
router.post('/:id/members/:userId/unlink', ...manage, validateObjectId('id'), validateObjectId('userId'), requireOrgPermission(PERMISSIONS.MANAGE_MEMBERS), removeOrgMember);
router.post('/:id/leave', ...manage, validateObjectId('id'), requireOrgMembership, (req, res, next) => {
  req.params.userId = String(req.user._id);
  return removeOrgMember(req, res, next);
});

// Ownership transfer is a distinct, owner-only operation: it can neither be
// self-granted nor handed out by invitation.
router.post('/:id/members/:userId/owner', ...manage, validateObjectId('id'), validateObjectId('userId'), requireOrgOwner, transferOwnership);

import { invitationCreateRateLimit } from '../middleware/invitationRateLimit.js';

// --- invitations -------------------------------------------------------------
router.get('/:id/invitations', ...manage, validateObjectId('id'), requireOrgPermission(PERMISSIONS.INVITE_MEMBERS), listOrgInvitations);
router.post('/:id/invitations', ...manage, validateObjectId('id'), requireOrgPermission(PERMISSIONS.INVITE_MEMBERS), invitationCreateRateLimit(), validate(createInvitationSchema), createOrgInvitation);
router.delete('/:id/invitations/:invitationId', ...manage, validateObjectId('id'), requirePlatformAdminDelete, requireOrgPermission(PERMISSIONS.INVITE_MEMBERS), validateObjectId('invitationId'), deleteOrgInvitation);
router.post('/:id/invitations/:invitationId/revoke', ...manage, validateObjectId('id'), requireOrgPermission(PERMISSIONS.INVITE_MEMBERS), validateObjectId('invitationId'), revokeOrgInvitation);

// --- teams owned by this organization (Phase 4) ------------------------------
// GET /:id/teams above stays public (organization profile pages read it); the
// write endpoints below are member-gated, and the controller scopes every team
// lookup to this organization so another org's team is a 404, never a hit.
// Reading the org's own team list is a prerequisite of two different jobs: the
// Teams tab (manage_teams) and the fixture form, which needs team names and
// rosters to pick two sides and name a XI (create_match). Today every role that
// holds create_match also holds manage_teams, so either is accepted for
// symmetry; the point is that a future fixture-only role does not 403 on a
// screen it is otherwise allowed to open. Writes below still require
// manage_teams, and requireOrgPermission is unchanged for every other route.
const teamRead = [
  ...manage,
  validateObjectId('id'),
  requireAnyOrgPermission(PERMISSIONS.MANAGE_TEAMS, PERMISSIONS.CREATE_MATCH),
];
const teamWrite = [
  ...manage,
  validateObjectId('id'),
  requireOrgPermission(PERMISSIONS.MANAGE_TEAMS),
];
const squadWrite = [
  ...manage,
  validateObjectId('id'),
  validateObjectId('teamId'),
  requireOrgPermission(PERMISSIONS.MANAGE_PLAYERS),
];

router.get('/:id/teams/manage', ...teamRead, listOrgTeams);
router.post('/:id/teams', ...teamWrite, validate(createOrgTeamSchema), createOrgTeam);
router.patch('/:id/teams/:teamId', ...teamWrite, validateObjectId('teamId'), validate(updateOrgTeamSchema), updateOrgTeam);
router.delete(
  '/:id/teams/:teamId',
  ...manage,
  validateObjectId('id'),
  requirePlatformAdminDelete,
  requireOrgPermission(PERMISSIONS.MANAGE_TEAMS),
  validateObjectId('teamId'),
  deleteOrgTeam
);

// The picker behind "Add existing player": same manage_players guard as the
// write it feeds. Registered before the playerId routes so the literal segment
// can never be read as an id.
router.get('/:id/teams/:teamId/players/available', ...squadWrite, listOrgTeamAvailablePlayers);
router.post('/:id/teams/:teamId/players', ...squadWrite, validate(orgTeamAddPlayersSchema), addOrgTeamPlayers);
router.delete('/:id/teams/:teamId/players', ...squadWrite, validate(orgTeamPlayersSchema), removeOrgTeamPlayers);
router.put(
  '/:id/teams/:teamId/players/:playerId',
  ...squadWrite,
  validateObjectId('playerId'),
  validate(orgTeamPlayerRoleSchema),
  updateOrgTeamPlayerRole
);

// --- organization-owned photos (content-hashed WebP + thumbnail) -----------
// Same tenancy model as the squad routes: req.org is resolved by the guard,
// and the controller never trusts an organization id from the body. DELETE is
// offered so replacing/removing a photo can return its quota bytes.
const orgImageWrite = [
  ...manage,
  validateObjectId('id'),
  requireAnyOrgPermission(PERMISSIONS.MANAGE_PLAYERS, PERMISSIONS.PUBLISH_CONTENT),
  orgImageUploadRateLimit,
];
router.post('/:id/uploads/image', ...orgImageWrite, imageUploadSingle('image'), uploadOrganizationImage);
router.delete('/:id/uploads/image/:filename', ...orgImageWrite, deleteOrganizationImage);

// --- matches and events this organization runs (Phase 6) --------------------
// Reading needs membership; scheduling needs create_match. Writing a ball or a
// result needs score_match and is served by the match routes in matchRoutes.js
// through requireMatchScoreAccess, which resolves the tenant from
// Match.organizationRef — so an organization can schedule, score and call off
// its own fixture without going through the platform Admin app.
const orgScoped = [...manage, validateObjectId('id')];
const matchRead = [...orgScoped, requireOrgMembership];
const matchWrite = [...orgScoped, validateObjectId('matchId'), requireOrgPermission(PERMISSIONS.CREATE_MATCH)];
const eventWrite = [...orgScoped, validateObjectId('eventId'), requireOrgPermission(PERMISSIONS.CREATE_MATCH)];

// Product rule: only the platform admin may hard-delete a match, event,
// tournament or series. The guard runs before the permission check so *every*
// org role (owner included) gets the same ADMIN_ONLY_DELETE refusal and is told
// to request the deletion instead. Cancelling/abandoning a match through status
// and removing a player from a team roster stay allowed and are untouched below.
const matchDelete = [...orgScoped, requirePlatformAdminDelete, validateObjectId('matchId'), requireOrgPermission(PERMISSIONS.CREATE_MATCH)];
const eventDelete = [...orgScoped, requirePlatformAdminDelete, validateObjectId('eventId'), requireOrgPermission(PERMISSIONS.CREATE_MATCH)];

// Issue reports are available to active members who manage matches or
// competitions, or who hold the dedicated score-handler role.
const issueReportAccess = requireAnyOrgPermission(
  PERMISSIONS.CREATE_MATCH,
  PERMISSIONS.MANAGE_COMPETITIONS,
  PERMISSIONS.SCORE_MATCH
);
router.post(
  '/:id/issues',
  ...manage,
  validateObjectId('id'),
  issueReportAccess,
  requireIssueReportMember,
  issueReportRateLimit,
  createOrganizationIssue
);
router.get('/:id/issues', ...manage, validateObjectId('id'), issueReportAccess, requireIssueReportMember, listOrganizationIssues);
router.get('/:id/issues/:issueId', ...manage, validateObjectId('id'), validateObjectId('issueId'), issueReportAccess, requireIssueReportMember, getOrganizationIssue);

router.get('/:id/matches', ...matchRead, listOrgMatches);
router.post('/:id/matches', ...orgScoped, requireOrgPermission(PERMISSIONS.CREATE_MATCH), validate(createOrgMatchSchema), createOrgMatch);
// QA gap 2: a club asks another club's team for a match; that club answers.
router.get('/:id/opponent-teams', ...orgScoped, requireOrgPermission(PERMISSIONS.CREATE_MATCH), searchOpponentTeams);
router.post('/:id/matches/:matchId/respond', ...matchWrite, validate(respondMatchRequestSchema), respondToMatchRequest);
router.patch('/:id/matches/:matchId', ...matchWrite, validate(updateOrgMatchSchema), updateOrgMatch);
router.delete('/:id/matches/:matchId', ...matchDelete, deleteOrgMatch);
router.put('/:id/matches/:matchId/squads', ...matchWrite, validate(setOrgMatchSquadsSchema), setOrgMatchSquads);

// Phase 2: the per-match "12th Man" switch belongs to the competition owner, not
// to whoever sets a XI, so it needs manage_competitions rather than create_match.
router.put(
  '/:id/matches/:matchId/twelfth-man',
  ...orgScoped,
  validateObjectId('matchId'),
  requireOrgPermission(PERMISSIONS.MANAGE_COMPETITIONS),
  setOrgMatchTwelfthMan
);

router.get('/:id/events', ...matchRead, listOrgEvents);
router.post('/:id/events', ...orgScoped, requireOrgPermission(PERMISSIONS.CREATE_MATCH), validate(createOrgEventSchema), createOrgEvent);
router.patch('/:id/events/:eventId', ...eventWrite, validate(updateOrgEventSchema), updateOrgEvent);
router.delete('/:id/events/:eventId', ...eventDelete, deleteOrgEvent);

// --- competitions this organization owns (Phase 2) --------------------------
// Tournaments and series used to be a platform-Admin-only surface. An
// organization now runs its own: creating/editing/deleting a competition and
// its housekeeping (teams, groups, points, honours) needs manage_competitions,
// while match setup inside one (fixtures, matches, squads) needs create_match,
// so a manager can run the day without being able to mint a competition.
//
// Every by-id route resolves the document WITH organizationRef:
// requireOrgTournament/requireOrgSeries make another tenant's competition a 404
// (never a 403 — whether it exists is not this caller's business), and re-point
// `req.params.id`/`tournamentId`/`seriesId` at the verified document so the
// reused Admin handler can never act on an unscoped id.
const competitionRead = [...orgScoped, requireOrgMembership];
const competitionWrite = [...orgScoped, requireOrgPermission(PERMISSIONS.MANAGE_COMPETITIONS)];
const competitionFixture = [...orgScoped, requireOrgPermission(PERMISSIONS.CREATE_MATCH)];

const tournamentRead = [...competitionRead, requireOrgTournament()];
const tournamentWrite = [...competitionWrite, requireOrgTournament()];
const tournamentFixture = [...competitionFixture, requireOrgTournament()];
const tournamentDelete = [
  ...orgScoped,
  requirePlatformAdminDelete,
  requireOrgPermission(PERMISSIONS.MANAGE_COMPETITIONS),
  requireOrgTournament(),
];

// Tournaments
router.get('/:id/tournaments', ...competitionRead, listOrgTournaments);
router.post('/:id/tournaments', ...competitionWrite, createOrgTournament);
router.get('/:id/tournaments/:tournamentId', ...tournamentRead, getOrgTournament);
router.put('/:id/tournaments/:tournamentId', ...tournamentWrite, updateOrgTournament);
router.delete('/:id/tournaments/:tournamentId', ...tournamentDelete, deleteOrgTournament);

// Teams entered in a tournament. The host's own teams join at once; another
// club's team is invited and joins when that club accepts (QA gap 6).
router.post('/:id/tournaments/:tournamentId/teams', ...tournamentWrite, addOrgTournamentTeams);
router.get('/:id/tournaments/:tournamentId/invites', ...tournamentRead, listOrgTournamentInvites);

// Invites this club received for its teams, and its answer. Answering enters
// the club's team in somebody else's tournament, so it needs the same
// permission as running a competition (owner/admin).
router.get('/:id/tournament-invites', ...competitionRead, listReceivedTournamentInvites);
router.post(
  '/:id/tournament-invites/:tournamentId/respond',
  ...competitionWrite,
  validateObjectId('tournamentId'),
  validate(respondTournamentInviteSchema),
  respondToTournamentInvite
);
router.delete(
  '/:id/tournaments/:tournamentId/teams/:teamId',
  ...tournamentWrite,
  validateObjectId('teamId'),
  removeOrgTournamentTeam
);

// Draw / bracket / groups and the points table.
router.put('/:id/tournaments/:tournamentId/groups', ...tournamentWrite, setOrgTournamentGroups);
router.get('/:id/tournaments/:tournamentId/points-table', ...tournamentRead, getOrgTournamentPointsTable);
router.post(
  '/:id/tournaments/:tournamentId/points-table/recompute',
  ...tournamentWrite,
  recomputeOrgTournamentPoints
);

// Fixtures (draw generation plus a single scheduled match) are match setup.
router.get('/:id/tournaments/:tournamentId/fixtures', ...tournamentRead, getOrgTournamentFixtures);
router.post(
  '/:id/tournaments/:tournamentId/fixtures/preview',
  ...tournamentFixture,
  previewOrgTournamentFixtures
);
router.post(
  '/:id/tournaments/:tournamentId/fixtures/apply',
  ...tournamentFixture,
  applyOrgTournamentFixtures
);
router.post('/:id/tournaments/:tournamentId/matches', ...tournamentFixture, createOrgTournamentMatch);

// Squads are part of naming a XI, so create_match — the same gate as the org
// match squads above.
router.get('/:id/tournaments/:tournamentId/squad', ...tournamentRead, getOrgTournamentSquad);
router.get(
  '/:id/tournaments/:tournamentId/squad/:teamId',
  ...tournamentRead,
  validateObjectId('teamId'),
  getOrgTournamentSquad
);
router.post('/:id/tournaments/:tournamentId/squad', ...tournamentFixture, setOrgTournamentSquad);
router.delete(
  '/:id/tournaments/:tournamentId/squad/:teamId',
  ...tournamentFixture,
  validateObjectId('teamId'),
  deleteOrgTournamentSquad
);

// Honours: winner/runner-up and the player awards.
router.put('/:id/tournaments/:tournamentId/awards', ...tournamentWrite, setOrgTournamentAwards);
router.put(
  '/:id/tournaments/:tournamentId/official-awards',
  ...tournamentWrite,
  setOrgTournamentOfficialAwards
);

// Local sponsors: unlike competitions/matches/teams, an owner MAY delete a
// sponsor. The controller writes an audit entry for every deletion. An
// organization can only ever manage tournament-scoped sponsors of its own
// verified tournament; the tenant/scope fields are pinned here, not trusted
// from the request body.
const sponsorWrite = [...tournamentWrite];
const orgSponsorBody = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    const { scope, tournamentRef, organizationRef, ...rest } = req.body;
    req.body = rest;
  }
  return next();
};
router.get(
  '/:id/tournaments/:tournamentId/sponsors',
  ...tournamentRead,
  listOrgSponsors
);
router.post(
  '/:id/tournaments/:tournamentId/sponsors',
  ...sponsorWrite,
  orgSponsorBody,
  validate(createOrgSponsorSchema),
  createSponsor
);
router.post(
  '/:id/tournaments/:tournamentId/sponsors/logo',
  ...sponsorWrite,
  sponsorLogoUpload,
  uploadSponsorLogo
);
router.put(
  '/:id/tournaments/:tournamentId/sponsors/reorder',
  ...sponsorWrite,
  validate(reorderSponsorsSchema),
  reorderSponsors
);
router.put(
  '/:id/tournaments/:tournamentId/sponsors/:sponsorId',
  ...sponsorWrite,
  validateObjectId('sponsorId'),
  orgSponsorBody,
  validate(updateOrgSponsorSchema),
  updateSponsor
);
router.delete(
  '/:id/tournaments/:tournamentId/sponsors/:sponsorId',
  ...sponsorWrite,
  validateObjectId('sponsorId'),
  deleteSponsor
);

// Series
const seriesRead = [...competitionRead, requireOrgSeries()];
const seriesWrite = [...competitionWrite, requireOrgSeries()];
const seriesFixture = [...competitionFixture, requireOrgSeries()];
const seriesDelete = [
  ...orgScoped,
  requirePlatformAdminDelete,
  requireOrgPermission(PERMISSIONS.MANAGE_COMPETITIONS),
  requireOrgSeries(),
];

router.get('/:id/series', ...competitionRead, listOrgSeries);
router.post('/:id/series', ...competitionWrite, createOrgSeries);
router.get('/:id/series/:seriesId', ...seriesRead, getOrgSeries);
router.put('/:id/series/:seriesId', ...seriesWrite, updateOrgSeries);
router.delete('/:id/series/:seriesId', ...seriesDelete, deleteOrgSeries);

// Fixtures inside a series are match setup, not a competition edit: a manager
// can create/link/unlink the games they run. Completion is the competition
// edit, so it stays behind manage_competitions.
router.post(
  '/:id/series/:seriesId/matches/:matchId',
  ...seriesFixture,
  validateObjectId('matchId'),
  linkOrgSeriesMatch
);
router.delete(
  '/:id/series/:seriesId/matches/:matchId',
  ...seriesFixture,
  validateObjectId('matchId'),
  unlinkOrgSeriesMatch
);
router.post('/:id/series/:seriesId/complete', ...seriesWrite, completeOrgSeries);

// --- dashboard support -------------------------------------------------------
router.get('/:id/access', ...manage, validateObjectId('id'), getMyOrgAccess);
router.get('/:id/overview', ...manage, validateObjectId('id'), requireOrgMembership, getOrgOverview);
router.get('/:id/audit-log', ...manage, validateObjectId('id'), requireOrgPermission(PERMISSIONS.MANAGE_ORG), listOrgAuditLog);

export default router;
