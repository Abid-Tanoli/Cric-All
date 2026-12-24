import express from "express";
import { protect, requireAdmin, requireVerifiedEmail, optionalProtect } from "../middleware/authMiddleware.js";
import validateObjectId from "../middleware/validateObjectId.js";
import {
  getMatches,
  getMatch,
  createMatch,
  updateMatch,
  setMatchAiCommentary,
  deleteMatch,
  setMOM,
  setMatchScorers,
  getMatchScorers,
  getMatchScorerCandidates,
  getMatchStats,
  getMatchLiveStats,
  getMatchSummary,
  getMatchPartnershipsSummary,
  getMatchSquads,
  updateMatchStatus,
  setPlayingXI,
  setSuperSub,
  setOpeners,
  updateToss,
  setSquad15,
  setTwelfthMan,
  setImpactPlayer,
  setBowlingXI,
  setTeamRoles,
  toggleMatchFeatured,
  postponeMatch,
  rescheduleMatch,
  abandonMatch
} from "../controllers/matchController.js";
import {
  updateScore,
  resolveTie,
  startSuperOverInnings,
  editCommentary,
  handleFieldClick,
  revertLastBall,
  setBowler,
  generateAICommentary,
  useStrategicTimeout,
  recordDRSReview,
  resetMatch,
  editBall,
  retireBatsman
} from "../controllers/scoreController.js";
import {
  endInnings,
  startNextInnings,
  reduceOvers,
  resetInnings
} from "../controllers/inningsController.js";
import {
  createManualMatch,
  updateManualMatch,
  getManualMatches
} from "../controllers/manualScorecardController.js";
import {
  getMatchPartnerships,
  getActivePartnership,
  getWagonWheelData,
  getMatchAnalytics,
  getMatchGraphData,
  getMatchBoundaries,
  getMatchReviews,
  getMatchCommentary,
  assignMatchOfficial,
  getMatchOfficials,
  updateMatchOfficial,
  triggerUmpireSignal,
  updateMatchStatusOfficial
} from "../controllers/analyticsController.js";

import validate from "../middleware/validate.js";
import rateLimiter from "../middleware/rateLimiter.js";
import { requireMatchAccess, requireMatchScoreAccess } from "../middleware/matchAccess.js";
import { PERMISSIONS } from "../permissions/orgPermissions.js";
import {
  updateScoreSchema,
  editCommentarySchema,
  handleFieldClickSchema,
  revertLastBallSchema,
  setBowlerSchema,
  endInningsSchema,
  reduceOversSchema,
  resetInningsSchema,
  resolveTieSchema,
  startSuperOverInningsSchema,
  editBallSchema,
  recordDRSReviewSchema,
  useStrategicTimeoutSchema,
  retireBatsmanSchema,
} from "../validators/scoreValidators.js";
import Match from "../models/Match.js";
import { updateMatchAiCommentarySchema } from "../validators/matchValidators.js";

const router = express.Router();
const adminOnly = [protect, requireAdmin, requireVerifiedEmail];
// Running a match is a `score_match` job, not a platform-admin one: the tenant
// is Match.organizationRef and the caller's Membership in that organization is
// what grants it. Platform Admins still pass (supervisory, audited). Creating,
// editing and deleting a fixture stays adminOnly.
const scoring = (idParam) => [protect, requireVerifiedEmail, requireMatchScoreAccess(idParam), validateObjectId(idParam)];
// Picking who plays is `create_match`, not `score_match` - same gate the
// org-scoped `PUT /organizations/:id/matches/:matchId/squads` has always used.
// These routes were all `adminOnly` before Phase 9 because they shipped in one
// bulk "Updated structure" commit (6fcb2c8), which left 35 of 51 match routes
// adminOnly, so that grouping carries no intent about who should set a squad. A
// `score_handler` runs the innings and calls the toss; it must not appoint the
// captain, vice-captain or wicket-keepers.
const squad = (idParam) => [protect, requireVerifiedEmail, requireMatchAccess(idParam, PERMISSIONS.CREATE_MATCH), validateObjectId(idParam)];
// The same gate for a route whose body names one team (`teamId`). In a club vs
// club fixture the visiting club's owner/admin/manager may set their own
// team's XI, roles, 12th Man and Super Sub here; the host's team stays the
// host's (see resolveVisitingClubAccess in middleware/matchAccess.js).
const teamSquad = (idParam) => [protect, requireVerifiedEmail, requireMatchAccess(idParam, PERMISSIONS.CREATE_MATCH, { teamScoped: true }), validateObjectId(idParam)];
// Wiping an innings or the whole match is fixture repair, not scoring (B19): a
// score_handler runs the innings but must not be able to erase it. Same
// create_match gate as the squad routes (platform admins plus the club's
// owner/admin/manager), with a refusal that names the action.
const matchRepair = (idParam) => [
  protect,
  requireVerifiedEmail,
  requireMatchAccess(idParam, PERMISSIONS.CREATE_MATCH, {
    roleDeniedMessage: "Only the club owner, admin or manager can reset an innings or a match.",
  }),
  validateObjectId(idParam),
];
const scoringRateLimit = rateLimiter({ windowMs: 1000, max: 12 });

// Admin list for the Manual Scorecard page. Literal path must be declared
// before `/:id` so "manual" is never parsed as a match id.
router.get("/manual", ...adminOnly, getManualMatches);
router.get("/", optionalProtect, getMatches);
router.get("/:id", optionalProtect, validateObjectId("id"), getMatch);
router.get("/:id/stats", optionalProtect, validateObjectId("id"), getMatchStats);
router.get("/:id/live-stats", optionalProtect, validateObjectId("id"), getMatchLiveStats);
router.get("/:id/summary", optionalProtect, validateObjectId("id"), getMatchSummary);
router.get("/:id/partnerships", optionalProtect, validateObjectId("id"), getMatchPartnershipsSummary);
router.get("/:id/squads", optionalProtect, validateObjectId("id"), getMatchSquads);
router.get("/:id/partnerships/:inning", optionalProtect, validateObjectId("id"), getMatchPartnerships);
router.get("/:id/partnerships/:inning/active", optionalProtect, validateObjectId("id"), getActivePartnership);
router.get("/:id/wagon-wheel/:inning", validateObjectId("id"), getWagonWheelData);
router.get("/:id/wagon-wheel/:inning/:batsmanId", validateObjectId("id"), validateObjectId("batsmanId"), getWagonWheelData);
router.get("/:id/analytics", validateObjectId("id"), getMatchAnalytics);
router.get("/:id/graph-data", validateObjectId("id"), getMatchGraphData);
router.get("/:id/boundaries", validateObjectId("id"), getMatchBoundaries);
router.get("/:id/drs", validateObjectId("id"), getMatchReviews);
router.get("/:id/commentary", validateObjectId("id"), getMatchCommentary);
router.get("/:id/officials", validateObjectId("id"), getMatchOfficials);

router.post("/", ...adminOnly, createMatch);
// Manual (paper) scorecard: admin-only, creates a completed (or draft) match
// whose summary innings feed standings/stats with no special case. Declared
// before the `/:id/...` blocks so the literal path can never be read as an id.
router.post("/manual", ...adminOnly, createManualMatch);
router.put("/:id/manual", ...adminOnly, validateObjectId("id"), updateManualMatch);
router.post("/:matchId/score", ...scoring("matchId"), scoringRateLimit, validate(updateScoreSchema), updateScore);
router.post("/:matchId/end-innings", ...scoring("matchId"), validate(endInningsSchema), endInnings);
router.post("/:matchId/start-next-innings", ...scoring("matchId"), startNextInnings);
router.post("/:matchId/reduce-overs", ...scoring("matchId"), validate(reduceOversSchema), reduceOvers);
router.post("/:matchId/resolve-tie", ...scoring("matchId"), validate(resolveTieSchema), resolveTie);
router.post("/:matchId/start-super-over", ...scoring("matchId"), validate(startSuperOverInningsSchema), startSuperOverInnings);
router.put("/:matchId/edit-commentary", ...scoring("matchId"), validate(editCommentarySchema), editCommentary);
router.post("/:matchId/field-click", ...scoring("matchId"), scoringRateLimit, validate(handleFieldClickSchema), handleFieldClick);
router.post("/:matchId/revert-ball", ...scoring("matchId"), scoringRateLimit, validate(revertLastBallSchema), revertLastBall);
router.post("/:matchId/set-bowler", ...scoring("matchId"), scoringRateLimit, validate(setBowlerSchema), setBowler);
router.post("/:matchId/ai-commentary", ...scoring("matchId"), generateAICommentary);
router.post("/:matchId/timeout", ...scoring("matchId"), validate(useStrategicTimeoutSchema), useStrategicTimeout);
router.post("/:matchId/drs", ...scoring("matchId"), validate(recordDRSReviewSchema), recordDRSReview);
router.post("/:matchId/reset-innings", ...matchRepair("matchId"), scoringRateLimit, validate(resetInningsSchema), resetInnings);
router.post("/:matchId/reset-match", ...matchRepair("matchId"), scoringRateLimit, resetMatch);
router.post("/:matchId/retire-batsman", ...scoring("matchId"), validate(retireBatsmanSchema), retireBatsman);
router.put("/:matchId/edit-ball", ...scoring("matchId"), scoringRateLimit, validate(editBallSchema), editBall);
router.post("/:matchId/officials", ...adminOnly, validateObjectId("matchId"), assignMatchOfficial);
router.put("/:matchId/officials/:userId", ...adminOnly, validateObjectId("matchId"), validateObjectId("userId"), updateMatchOfficial);
router.post("/:matchId/umpire-signal", ...adminOnly, validateObjectId("matchId"), triggerUmpireSignal);
router.put("/:matchId/official-status", ...scoring("matchId"), updateMatchStatusOfficial);

// Match-level AI commentary. Same score_match gate as /score so a score_handler
// can flip it for their match; viewers/players have no score_match permission.
router.patch("/:matchId/ai-commentary", ...scoring("matchId"), validate(updateMatchAiCommentarySchema), setMatchAiCommentary);
router.patch("/:id/featured", ...adminOnly, validateObjectId("id"), toggleMatchFeatured);
router.post("/:id/postpone", ...adminOnly, validateObjectId("id"), postponeMatch);
router.post("/:id/reschedule", ...adminOnly, validateObjectId("id"), rescheduleMatch);
router.post("/:id/abandon", ...adminOnly, validateObjectId("id"), abandonMatch);
router.put("/:id", ...adminOnly, validateObjectId("id"), updateMatch);
router.put("/:id/status", ...scoring("id"), updateMatchStatus);
router.put("/:id/mom", ...scoring("id"), setMOM);
// P2: who may score this match. Assigning a scorer is a fixture-management
// action, so it uses the same gate as the squad routes (create_match: platform
// admins plus the club's owner/admin/manager). The consequence of the
// assignment is enforced by the score_match guard.
router.get("/:id/scorers", ...squad("id"), getMatchScorers);
router.get("/:id/scorer-candidates", ...squad("id"), getMatchScorerCandidates);
router.put("/:id/scorers", ...squad("id"), setMatchScorers);
router.put("/:matchId/playing-xi", ...teamSquad("matchId"), setPlayingXI);
// Who is at the crease, not who plays: the scorer sets it at every innings
// break, after a retirement and to put a wrong name right.
router.put("/:matchId/openers", ...scoring("matchId"), setOpeners);
router.put("/:matchId/format", ...adminOnly, validateObjectId("matchId"), async (req, res) => {
  try {
    const { matchId } = req.params;
    const { matchFormat, totalOvers, powerplayEnabled, powerplayOvers } = req.body;
    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });
    match.matchType = matchFormat;
    match.totalOvers = totalOvers;
    if (!match.powerplayConfig) match.powerplayConfig = {};
    match.powerplayConfig.enabled = powerplayEnabled;
    match.powerplayConfig.overs = powerplayOvers || 0;
    await match.save();
    res.json({ match, message: "Match format updated" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
router.put("/:matchId/toss", ...scoring("matchId"), updateToss);
router.put("/:matchId/squad15", ...squad("matchId"), setSquad15);
router.put("/:matchId/twelfth-man", ...teamSquad("matchId"), setTwelfthMan);
router.put("/:matchId/super-sub", ...teamSquad("matchId"), setSuperSub);
router.put("/:matchId/impact-player", ...squad("matchId"), setImpactPlayer);
router.put("/:matchId/bowling-xi", ...squad("matchId"), setBowlingXI);
router.put("/:matchId/team-roles", ...teamSquad("matchId"), setTeamRoles);

router.delete("/:id", ...adminOnly, validateObjectId("id"), deleteMatch);

export default router;
