import Match from "../models/Match.js";
import Player from "../models/Player.js";
import fetch from "node-fetch";
import { getIO, emitBallRecorded, emitScoreUpdate, emitStrikeChanged, emitOverCompleted, emitBallWithCommentary, emitBallUpdate, emitWicketAlert, emitMilestoneAlert, emitInningsComplete, emitInningsEnd, emitMatchEnd, emitFieldClick, emitAICommentary } from "../socket/socket.js";
import { runPostMatchPipeline } from "../services/postMatch.js";
import fieldPositionMapper from "../services/fieldPositionMapper.js";
import aiCommentary, { isAiCommentaryEnabled } from "../services/aiCommentary.js";
import CricketShot from "../models/CricketShot.js";
import Ball from "../models/Ball.js";
import { saveAndEmitCommentary } from "../services/commentaryService.js";
import Delivery from "../models/Delivery.js";
import MatchAnalytics from "../models/MatchAnalytics.js";
import { computeProjectedScore, computeWinProbability, updateMatchAnalytics } from "../services/analyticsService.js";
import { getBallRunText } from "../utils/cricketHelpers.js";
import { processDeliveryWithEngine, computeShouldEndInnings } from "../services/scoring/controllerAdapter.js";
import { normalizeWicketType, calculateWinProbability, populateFullMatch } from "../utils/scoringHelpers.js";
import { computeChaseState } from "../utils/resultHelpers.js";
import { allOutWickets } from "../utils/sideSize.js";
import { getBowlerQuota, getBowlerBalls, isOverInProgress, currentOverNumber, previousCompletedOver, overBowlerMatches } from "../services/scoring/bowlerRules.js";
import { ensureMatchInnings } from "../utils/matchInnings.js";
import { computeBallAccounting, isMaidenOver } from "../services/scoring/ballAccounting.js";
import { strikeAfterEdit, STRIKER_ONLY_DISMISSALS } from "../services/scoring/strike.js";
import { moveToOtherBatter, shotsByBall, layOutShots, syncDeliveries } from "../services/scoring/ballEdits.js";
import { rebuildPartnerships } from "../services/scoring/partnerships.js";
import { resultFigures, settleResultAfterEdit } from "../services/scoring/editResult.js";
import { editedWicketProblem, freeHitsAfterEdit, isFreeHitBall } from "../services/scoring/freeHit.js";
import { inningsOrderProblem, laterInningsProblem } from "../services/scoring/inningsOrder.js";
import { wrongTeamBatterProblem, wrongTeamBowlerProblem } from "../services/scoring/battingTeam.js";

// Match-level AI commentary is opt-in. Documents saved before the field existed
// read as false and keep the deterministic commentary path.
const matchAllowsAiCommentary = (match) => match?.useAiCommentary === true;

// ─── Per-match scoring lock ──────────────────────────────────────────────
// updateScore and revertLastBall are read-modify-write cycles on the whole
// Match document. Two concurrent requests for the same match (a double tap, a
// retried request, a score and an undo racing) would each read the same
// snapshot and the second write would silently drop the first. Hold a tiny
// in-process lock keyed by match id for the duration of the handler and answer
// 409 to the loser instead of interleaving. This is deliberately minimal: a
// single Node process serves the scoring API, and the lock is released in a
// `finally` so a failed request cannot wedge the match.
const scoringLocks = new Map();

export function acquireScoringLock(matchId) {
  const key = String(matchId);
  if (scoringLocks.has(key)) return false;
  scoringLocks.set(key, Date.now());
  return true;
}

export function releaseScoringLock(matchId) {
  scoringLocks.delete(String(matchId));
}

// ─── One ball, one record (B6) ───────────────────────────────────────────
// The scorer app sends the same clientBallId on every retry of one ball, and
// the same clientActionId on every retry of one undo. A weak network can lose
// the answer after the ball was saved; without these ids the retry recorded a
// second ball (or took back a second one). Match.innings[].oversHistory is the
// record of truth, so that is where the ids are looked up.
const REVERTED_ACTION_IDS_KEPT = 20;

function findBallByClientId(innings, clientBallId) {
  const overs = innings?.oversHistory || [];
  for (let o = 0; o < overs.length; o += 1) {
    const balls = overs[o]?.balls || [];
    for (let b = 0; b < balls.length; b += 1) {
      if (balls[b]?.clientBallId === clientBallId) {
        const isLatest = b === balls.length - 1
          && overs.slice(o + 1).every((later) => !later?.balls?.length);
        return { over: overs[o], ball: balls[b], isLatest };
      }
    }
  }
  return null;
}

// The answer the first request would have had, built from what is stored.
// The over/innings flags only apply while the ball is still the latest one.
async function duplicateBallResponse(match, inningsIndex, clientBallId) {
  const found = findBallByClientId(match.innings[inningsIndex], clientBallId);
  const isLegal = !found.ball.isWide && !found.ball.isNoBall;
  const legalBallsInOver = (found.over.balls || []).filter((b) => !b.isWide && !b.isNoBall).length;
  const isOverComplete = found.isLatest && isLegal && legalBallsInOver >= 6;
  const shouldEndInnings = found.isLatest
    && computeShouldEndInnings(match.innings[inningsIndex], match, inningsIndex);

  await populateFullMatch(match);
  const stored = findBallByClientId(match.innings[inningsIndex], clientBallId);
  return {
    match,
    innings: match.innings[inningsIndex],
    currentOver: stored.over,
    ball: stored.ball,
    isOverComplete,
    shouldEndInnings,
    duplicate: true,
    message: "Ball already recorded",
  };
}

export const updateScore = async (req, res) => {
  const { matchId } = req.params;
  if (!acquireScoringLock(matchId)) {
    return res.status(409).json({ message: "Another scoring update is already in progress for this match", code: "SCORING_IN_PROGRESS" });
  }
  try {
    let {
      inningsIndex,
      runs = 0,
      isWide = false,
      isNoBall = false,
      isBye = false,
      isLegBye = false,
      isWicket = false,
      wicketType = "",
      dismissedPlayerId = null,
      fielderId = null,
      batsmanOnStrikeId,
      batsmanNonStrikeId,
      bowlerId,
      commentaryText = "",
      customCommentary = false,
      // Shot placement data for wagon wheel
      shotPlacement = null,
      fieldingZone = "",
      shotType = "",
      pitchZone = "",
      ballMovement = "none",
      ballOutcome = "played",
      pitchLine = "",
      pitchLength = "",
      pitchShotType = "",
      pitchX = null,
      pitchY = null,
      nextBatsmanId = null,
      didCross,
      wicketDidCross,
      groundZone = "",
      fieldedByPosition = "",
      shotTypeName = "",
      isAppeal = false,
      clientBallId = null
    } = req.body;

    const match = await Match.findById(matchId)
      .populate("teams", "name shortName logo")
      .populate("innings.team", "name shortName")
      .populate("innings.currentBatsman1", "name")
      .populate("innings.currentBatsman2", "name")
      .populate("innings.currentBowler", "name")
      .populate("innings.batting.player", "name")
      .populate("innings.bowling.player", "name");

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    ensureMatchInnings(match);
    if (!match.innings || !match.innings[inningsIndex]) {
      return res.status(400).json({ message: "Invalid innings index" });
    }

    const innings = match.innings[inningsIndex];
    // A retry of a ball this innings already holds: answer from what is stored
    // and write nothing. This runs before the status checks, because the
    // retried ball may be the one that ended the innings or the match.
    if (clientBallId && findBallByClientId(innings, clientBallId)) {
      return res.status(200).json(await duplicateBallResponse(match, inningsIndex, clientBallId));
    }
    if (["completed", "pending_tie_resolution"].includes(match.status)) {
      return res.status(409).json({ message: `Cannot score while match status is ${match.status}`, code: "MATCH_NOT_SCORABLE" });
    }
    if (innings.status === "completed") {
      return res.status(409).json({ message: "Cannot score a completed innings", code: "INNINGS_COMPLETED" });
    }
    // Innings are played in order (see services/scoring/inningsOrder.js).
    const orderProblem = inningsOrderProblem(match, inningsIndex);
    if (orderProblem) {
      return res.status(409).json(orderProblem);
    }
    wicketType = normalizeWicketType(wicketType);

    // Use ScoringEngine via adapter for all scoring computation
    let engineResult;
    try {
      engineResult = processDeliveryWithEngine(match, {
        inningsIndex: inningsIndex ?? match.currentInnings ?? 0,
        runs,
        isWide,
        isNoBall,
        isBye,
        isLegBye,
        isWicket,
        wicketType,
        dismissedPlayerId,
        fielderId,
        batsmanOnStrikeId,
        batsmanNonStrikeId,
        bowlerId,
        commentaryText,
        customCommentary,
        shotPlacement,
        fieldingZone,
        shotType,
        pitchZone,
        ballMovement,
        ballOutcome,
        pitchLine,
        pitchLength,
        pitchShotType,
        pitchX,
        pitchY,
        nextBatsmanId,
        didCross: didCross !== undefined ? didCross : wicketDidCross,
      });
    } catch (engineErr) {
      if (['SAME_BOWLER_CONSECUTIVE', 'BOWLER_QUOTA_REACHED', 'REPLACED_BOWLER_IN_OVER', 'BATTER_NOT_IN_BATTING_TEAM', 'BOWLER_NOT_IN_BOWLING_TEAM'].includes(engineErr.code)) {
        return res.status(400).json({ message: engineErr.message, code: engineErr.code });
      }
      throw engineErr;
    }

    const {
      ball,
      overComplete: isOverComplete,
      currentOver,
      currentOverNumber,
      ballNumberInOver,
      batsmanRuns,
      extraRuns,
      isWicket: engineWicket,
      wicketType: engineWicketType,
      battingStats: batsmanOnStrikeStats,
      strikerBeforeId,
      nonStrikerBeforeId,
      strikerAfterId,
      nonStrikerAfterId,
      freeHitNext,
    } = engineResult;
    // Track wicket cancelled on no-ball (user requested wicket, engine rejected it)
    const wicketCancelled = isNoBall && !engineWicket && isWicket;
    // Reassign to the outer let-declared isWicket so downstream code sees engine's decision
    isWicket = engineWicket;
    batsmanOnStrikeId = strikerBeforeId;
    batsmanNonStrikeId = nonStrikerBeforeId;

    // The engine leaves requiredRunRate untouched, so a chase would otherwise
    // keep broadcasting whatever was last written by updateMatch/reduceOvers.
    // Recompute it (plus the runs/balls inputs) from the post-delivery state
    // before any score event or over summary is emitted.
    const chaseState = (Number(inningsIndex) === 1 && innings.target)
      ? computeChaseState(match, innings)
      : { runsNeeded: null, ballsRemaining: null, requiredRunRate: null };
    if (chaseState.requiredRunRate !== null) {
      innings.requiredRunRate = chaseState.requiredRunRate;
    }

    // Validate fielder for 1/2/3 runs (non-wicket, non-extras)
    const runsValue = parseInt(String(runs), 10);
    if ([1, 2, 3].includes(runsValue) && !isWicket && !isWide && !isNoBall && !isBye && !isLegBye) {
      if (!fielderId) {
        console.warn(`[Scoring] Runs=${runsValue} but no fielderId provided for match ${matchId}`);
      }
    }

    // Get player names for commentary
    const batsmanOnStrike = await Player.findById(batsmanOnStrikeId);
    const bowlerPlayer = await Player.findById(bowlerId);
    const fielderPlayer = fielderId ? await Player.findById(fielderId) : null;

    // Compute bowlerStats and batsmanNonStrikeStats for downstream use
    const bowlerStats = innings.bowling.find(
      b => String(b.player?._id || b.player) === String(bowlerId)
    ) || { overs: 0, balls: 0, maidens: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0, economy: 0, dotBalls: 0, foursScored: 0, sixesScored: 0 };
    const batsmanNonStrikeStats = innings.batting.find(
      b => String(b.player?._id || b.player) === String(batsmanNonStrikeId)
    );

    // Ensure powerplayStatus exists for socket events
    if (!innings.powerplayStatus) {
      innings.powerplayStatus = { isActive: false, isCompleted: true, currentOver: 0 };
    }

    // Track shot data for wagon wheel (not handled by engine)
    if (batsmanOnStrikeStats && !isWide && batsmanOnStrikeStats.shots) {
      batsmanOnStrikeStats.shots.push({
        runs: batsmanRuns,
        angle: shotPlacement?.angle || 0,
        distance: shotPlacement?.distance || 50,
        position: shotPlacement?.position || fieldingZone || "",
        over: currentOverNumber,
        ball: ballNumberInOver,
        bowler: bowlerId
      });
    }

    // Milestone detection (50, 100)
    if (batsmanOnStrikeStats && !isWide) {
      const prevRuns = batsmanOnStrikeStats.runs - batsmanRuns;
      if (prevRuns < 50 && batsmanOnStrikeStats.runs >= 50) {
        if (!match.highlights) match.highlights = [];
        match.highlights.push({
          type: "Milestone",
          description: `${batsmanOnStrike?.name} reached 50!`,
          over: currentOverNumber + (ballNumberInOver / 10),
          timestamp: new Date()
        });
      } else if (prevRuns < 100 && batsmanOnStrikeStats.runs >= 100) {
        if (!match.highlights) match.highlights = [];
        match.highlights.push({
          type: "Milestone",
          description: `${batsmanOnStrike?.name} reached 100!`,
          over: currentOverNumber + (ballNumberInOver / 10),
          timestamp: new Date()
        });
      }
    }

    // Look up shot type name from CricketShot if not provided in request
    if (!shotTypeName && shotType) {
      try {
        const shotDoc = await CricketShot.findById(shotType).select("name").lean();
        if (shotDoc) shotTypeName = shotDoc.name;
      } catch (e) { /* ignore lookup errors */ }
    }

    // Generate AI commentary
    let commentary = commentaryText || ball.commentary || '';
    let aiGeneratedCommentary = null;
    let vividCommentary = ball.vividCommentary || null;

    let commentaryIsAi = false;

    // Commentary generation. The match flag decides whether the provider may
    // be called; the deterministic template always runs so undo/rescore stays
    // byte-for-byte stable.
    if (!customCommentary) {
      const zone = (fieldingZone || (shotPlacement && shotPlacement.position))
        ? fieldPositionMapper.getZoneFromCoordinates(shotPlacement?.x || 50, shotPlacement?.y || 50)
        : { name: "an open area" };

      const distanceCategory = zone.distance ? fieldPositionMapper.getDistanceCategory(zone.distance) : "";

      try {
        aiGeneratedCommentary = await aiCommentary.generateBallCommentary({
          runs: batsmanRuns,
          isWide,
          isNoBall,
          isBye,
          isLegBye,
          isFreeHit: ball.isFreeHit || false,
          isWicket: engineWicket,
          wicketType: engineWicketType,
          wicketCancelled,
          freeHitNext,
          isAppeal,
          batsmanName: batsmanOnStrike?.name || "Batsman",
          bowlerName: bowlerPlayer?.name || "Bowler",
          zone: zone.name || "",
          fieldingZone: fieldingZone || zone.name || "",
          direction: shotPlacement?.position || fieldingZone || "",
          shotDirection: shotPlacement?.position || fieldingZone || "",
          shotName: shotType || "",
          shotType: shotTypeName || "",
          pitchZone,
          ballMovement,
          ballOutcome,
          pitchLine,
          pitchLength,
          pitchShotType,
          side: shotPlacement?.side || "",
          nearestPosition: shotPlacement?.nearestPosition || "",
          distanceCategory,
          overNumber: currentOverNumber,
          ballNumber: ballNumberInOver,
          currentScore: innings.runs || 0,
          currentWickets: innings.wickets || 0,
          matchContext: {
            totalOvers: match.totalOvers,
            target: innings.target,
            requiredRunRate: innings.requiredRunRate
          }
        }, { skipAi: !matchAllowsAiCommentary(match) });

        if (aiGeneratedCommentary && aiGeneratedCommentary.short) {
          commentary = aiGeneratedCommentary.short;
          vividCommentary = aiGeneratedCommentary.vivid;
          commentaryIsAi = true;
        }
      } catch (aiErr) {
        console.error("AI Commentary Error:", aiErr);
      }
    }

    // Fallback template commentary (non-AI) if no commentary was set
    if (!commentary) {
      commentary = generateDetailedCommentary({
        runs: batsmanRuns,
        isWide,
        isNoBall,
        isBye,
        isLegBye,
        isWicket: engineWicket,
        wicketType: engineWicketType,
        wicketCancelled,
        freeHitNext,
        batsmanName: batsmanOnStrike?.name || "Batsman",
        bowlerName: bowlerPlayer?.name || "Bowler",
        currentScore: innings.runs || 0,
        currentWickets: innings.wickets || 0,
        overNumber: currentOverNumber,
        ballNumber: ballNumberInOver,
        extraRuns: runs,
        isAppeal
      });
      vividCommentary = `The delivery was bowled and played toward the ${shotPlacement?.position || fieldingZone || "fielding area"}. ${batsmanOnStrike?.name || "The batsman"} managed to pick up ${runs} run${runs !== 1 ? "s" : ""}.`;
    }

    // Set commentary on the ball record
    ball.commentary = commentary;
    ball.vividCommentary = vividCommentary;
    ball.isAi = commentaryIsAi;
    ball.displayBallNumber = ball.displayBallNumber || ballNumberInOver;
    ball.batsmanName = batsmanOnStrike?.name || "Batsman";
    ball.bowlerName = bowlerPlayer?.name || "Bowler";
    ball.fielderName = fielderPlayer?.name || "";
    ball.extraType = isWide ? "wide" : isNoBall ? "no_ball" : isBye ? "bye" : isLegBye ? "leg_bye" : "";
    ball.extraRuns = extraRuns || 0;
    ball.wicketCancelled = wicketCancelled;
    ball.freeHitNext = freeHitNext;

    // Set shot/fielding data on ball subdocument
    ball.shotType = shotType || "";
    ball.pitchLine = pitchLine || "";
    ball.pitchLength = pitchLength || "";
    ball.ballMovement = ballMovement || "none";
    ball.shotDirection = groundZone || fieldingZone || shotPlacement?.position || "";
    ball.fieldingZone = groundZone || fieldingZone || "";
    ball.shotTypeName = shotTypeName || "";

    const persistedOver = innings.oversHistory?.find(o => o.overNumber === currentOverNumber);
    const persistedBall = persistedOver?.balls?.[persistedOver.balls.length - 1];
    if (persistedBall) {
      persistedBall.commentary = commentary;
      persistedBall.vividCommentary = vividCommentary;
      persistedBall.displayBallNumber = ball.displayBallNumber || ballNumberInOver;
      persistedBall.batsmanName = ball.batsmanName;
      persistedBall.bowlerName = ball.bowlerName;
      persistedBall.fielderName = ball.fielderName;
      persistedBall.runText = ball.runText || getBallRunText(ball);
      persistedBall.extraType = ball.extraType;
      persistedBall.extraRuns = ball.extraRuns;
      persistedBall.shotType = ball.shotType;
      persistedBall.pitchLine = ball.pitchLine;
      persistedBall.pitchLength = ball.pitchLength;
      persistedBall.ballMovement = ball.ballMovement;
      persistedBall.shotDirection = ball.shotDirection;
      persistedBall.fieldingZone = ball.fieldingZone;
      persistedBall.shotTypeName = ball.shotTypeName;
      persistedBall.wicketCancelled = ball.wicketCancelled;
      persistedBall.freeHitNext = ball.freeHitNext;
    }

    // The engine always appends the new ball to the last over, so the id goes
    // on the last ball of the last over.
    if (clientBallId) {
      const lastOver = innings.oversHistory?.[innings.oversHistory.length - 1];
      const newBall = lastOver?.balls?.[lastOver.balls.length - 1];
      if (newBall) newBall.clientBallId = clientBallId;
      ball.clientBallId = clientBallId;
    }

    // Set current bowler on innings
    innings.currentBowler = bowlerId;
    if (innings.status !== "completed") innings.status = "live";
    // The engine may have moved the match on with THIS delivery: ending the
    // innings (-> innings_break) or the match (-> completed). Rewinding both
    // fields back to "the ball just bowled" threw that transition away, which
    // left the public page on "live", hid the innings break, and made
    // /start-next-innings answer "Match is not in innings break".
    const engineMovedMatchOn = ["innings_break", "innings-break", "completed"].includes(match.status);
    if (!engineMovedMatchOn) {
      match.currentInnings = inningsIndex;
      if (!["pending_tie_resolution", "super_over"].includes(match.status)) {
        match.status = "live";
      }
    }

    // Strike rotation for next ball — engine already applied both odd-runs swap
    // AND end-of-over swap to ball.batsmanOnStrike / ball.batsmanNonStrike.
    // Controller must NOT re-apply any ternary — just read engine's result.
    const persistedStrikerAfter = innings.onStrikeBatsman?._id || innings.onStrikeBatsman || strikerAfterId;
    const persistedNonStrikerAfter = innings.currentBatsman2?._id || innings.currentBatsman2 || nonStrikerAfterId;
    const strikeRotationLog = {
      over: currentOverNumber,
      ball: ballNumberInOver,
      runsThisBall: batsmanRuns,
      isOverComplete,
      strikerBefore: String(batsmanOnStrikeId || ""),
      nonStrikerBefore: String(batsmanNonStrikeId || ""),
      strikerAfter: String(persistedStrikerAfter || ""),
      nonStrikerAfter: String(persistedNonStrikerAfter || ""),
    };
    console.log(`[STRIKE_ROTATION] ${JSON.stringify(strikeRotationLog)}`);

    if (isOverComplete && currentOver) {
      currentOver.summary = generateOverSummary(currentOver);
    }

    const shouldEndInnings = computeShouldEndInnings(innings, match, inningsIndex ?? match.currentInnings ?? 0);

    // Update Win Probability History
    const winProb = calculateWinProbability(match);
    match.winProbabilityHistory.push({
      ball: innings.balls,
      over: currentOverNumber,
      team1: winProb.team1,
      team2: winProb.team2,
      timestamp: new Date()
    });

    match.markModified('innings');
    match.markModified('winProbabilityHistory');
    await match.save({ validateModifiedOnly: true });

    await populateFullMatch(match);

    try {
      // ─── BALL RECORDED ──────────────────────────────────────
      const strikerId = persistedStrikerAfter;
      const nonStrikerId = persistedNonStrikerAfter;

      emitBallRecorded(matchId, {
        inningsIndex,
        ball,
        currentOver: currentOver.overNumber,
        ballNumber: ballNumberInOver,
        displayBallNumber: ball.displayBallNumber || ballNumberInOver,
        isOverComplete,
        runs: batsmanRuns,
        extraRuns,
        isWicket: engineWicket,
        wicketType: engineWicketType,
        wicketCancelled,
        freeHitNext,
        strikerId,
        nonStrikerId,
        strikerBeforeId: batsmanOnStrikeId,
        nonStrikerBeforeId: batsmanNonStrikeId,
        commentary: aiGeneratedCommentary || null,
        batsmanName: batsmanOnStrike?.name || "",
        bowlerName: bowlerPlayer?.name || "",
      });

      // ─── SCORE UPDATE ───────────────────────────────────────
      emitScoreUpdate(matchId, {
        inningsIndex,
        runs: innings.runs,
        wickets: innings.wickets,
        overs: innings.overs,
        balls: innings.balls,
        runRate: innings.runRate,
        requiredRunRate: innings.requiredRunRate,
        runsNeeded: chaseState.runsNeeded,
        ballsRemaining: chaseState.ballsRemaining,
        powerplayStatus: innings.powerplayStatus,
        powerplayConfig: match.powerplayConfig,
        currentInnings: match.currentInnings,
        strikerId,
        nonStrikerId,
      });

      // ─── STRIKE CHANGED ─────────────────────────────────────
      const prevStrikerId = batsmanOnStrikeId;
      if (String(strikerId || "") !== String(prevStrikerId || "")) {
        emitStrikeChanged(matchId, {
          strikerId,
          nonStrikerId,
          previousStrikerId: prevStrikerId,
          inningsIndex,
        });
      }

      // ─── OVER COMPLETED ─────────────────────────────────────
      if (isOverComplete) {
        const overExtras = currentOver.balls.filter(b => b.isWide || b.isNoBall).length;
        const overSummary = aiCommentary && matchAllowsAiCommentary(match)
          ? await aiCommentary.generateOverSummary({
              overNumber: currentOverNumber,
              bowlerName: bowlerPlayer?.name || "Bowler",
              bowlingStyle: bowlerPlayer?.bowlingStyle || "",
              oversFigures: `${bowlerStats.overs}-${bowlerStats.maidens}-${bowlerStats.runs}-${bowlerStats.wickets}`,
              runsThisOver: currentOver.runsScored,
              wicketsThisOver: currentOver.wickets,
              extrasThisOver: overExtras > 0 ? `${overExtras} extra(s)` : "",
              ballsSummary: currentOver.balls,
              score: innings.runs,
              wickets: innings.wickets,
              totalOvers: match.totalOvers,
              target: innings.target,
              remainingRuns: chaseState.runsNeeded,
              remainingBalls: chaseState.ballsRemaining,
              rrr: innings.requiredRunRate,
              crr: innings.runRate,
              batter1: batsmanOnStrikeStats || {},
              batter2: batsmanNonStrikeStats || {}
            })
          : null;

        if (overSummary) {
          currentOver.summary = overSummary;
          Match.findByIdAndUpdate(matchId, { $set: { [`innings.${inningsIndex}.oversHistory.${innings.oversHistory.length - 1}.summary`]: overSummary } })
            .exec()
            .catch(err => console.error("Error updating over summary:", err));
        }

        emitOverCompleted(matchId, {
          overNumber: currentOverNumber,
          over: currentOver,
          summary: overSummary,
          inningsIndex,
          strikerId,
          nonStrikerId,
        });
      }

      // ─── INNINGS / MATCH END ────────────────────────────────
      if (shouldEndInnings) {
        // Only the last innings ends the match. An earlier innings ends with an
        // innings break (by which point the engine may already have advanced
        // currentInnings, so that is not a reliable test).
        const isMatchEnd = inningsIndex >= match.innings.length - 1;
        const eventData = {
          inningsIndex,
          runs: innings.runs,
          wickets: innings.wickets,
          suggestion: "End innings?",
        };
        if (isMatchEnd) {
          emitMatchEnd(matchId, { ...eventData, result: match.result });
        } else {
          emitInningsEnd(matchId, eventData);
        }
      }

      // ─── LEGACY: match:updateList for match-list pages ──────
      getIO().emit("match:updateList");
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    // The engine can end the match with this delivery (last ball, chase
    // complete). That is a completion path even before the scorer presses
    // end-innings, so the derived tables are refreshed here too. The pipeline
    // is idempotent, so a later /end-innings call is harmless.
    if (shouldEndInnings && match.status === "completed") {
      await runPostMatchPipeline(match._id, { reason: "ball:match-ended" });
    }

    // Create Delivery record for wagon wheel
    try {
      const delivery = new Delivery({
        matchId: match._id,
        inning: inningsIndex + 1,
        overNumber: currentOverNumber,
        ballNumber: ballNumberInOver,
        rawBall: innings.balls + 1,
        batsmanId: batsmanOnStrikeId,
        bowlerId: bowlerId,
        nonStrikerId: batsmanNonStrikeId,
        batsmanName: batsmanOnStrike?.name || "Batsman",
        bowlerName: bowlerPlayer?.name || "Bowler",
        fielderName: fielderPlayer?.name || "",
        runsOffBat: batsmanRuns,
        extras: extraRuns,
        extraType: isWide ? 'wide' : isNoBall ? 'no_ball' : isBye ? 'bye' : isLegBye ? 'leg_bye' : null,
        isWicket: isWicket,
        wicketType: wicketType || null,
        wicketCancelled,
        fielderId: fielderId,
        shotType: shotType || null,
        shotDirection: shotPlacement?.angle || 0,
        shotDistance: shotPlacement?.distance > 80 ? 'boundary' : shotPlacement?.distance > 50 ? 'outfield' : 'infield',
        isFour: batsmanRuns === 4 && !isWide && !isNoBall,
        isSix: batsmanRuns === 6 && !isWide && !isNoBall,
        commentary: ball?.commentary || "",
        drsInvolved: false
      });
      await delivery.save();
    } catch (e) { console.log("Delivery save error:", e.message); }

    // Create standalone Ball document for commentary/shots/fielding
    try {
      const ballDoc = new Ball({
        matchId: match._id,
        over: currentOverNumber,
        ball: ballNumberInOver,
        batsman: batsmanOnStrikeId,
        bowler: bowlerId,
        batsmanName: batsmanOnStrike?.name || "",
        bowlerName: bowlerPlayer?.name || "",
        runs: batsmanRuns,
        extraType: isWide ? "wide" : isNoBall ? "no_ball" : isBye ? "bye" : isLegBye ? "leg_bye" : null,
        extraRuns,
        isWide,
        isNoBall,
        isBye,
        isLegBye,
        isWicket,
        wicketType: wicketType || null,
        wicketCancelled,
        fielderName: fielderPlayer?.name || "",
        shotType: shotType || null,
        shotTypeName: shotTypeName || "",
        pitchLine: pitchLine || "",
        pitchLength: pitchLength || "",
        groundZone: groundZone || fieldingZone || "",
        fieldedBy: fielderId || null,
        fieldedByPosition: fieldedByPosition || "",
        commentary: ball?.commentary || "",
        vividCommentary: ball?.vividCommentary || "",
        displayBallNumber: ball.displayBallNumber || ballNumberInOver,
        commentaryGeneratedAt: new Date(),
        freeHitNext,
      });
      const savedBall = await ballDoc.save();
      if (savedBall) {
        saveAndEmitCommentary(savedBall._id, ball?.commentary || "", {
          matchId: match._id,
          bowlerName: bowlerPlayer?.name || "",
          batsmanName: batsmanOnStrike?.name || "",
          batsmanRuns,
          runs: batsmanRuns,
          isWicket,
          overNumber: currentOverNumber,
          ballNumber: ballNumberInOver,
          currentOver: `${currentOverNumber}.${ballNumberInOver}`,
          displayBallNumber: ball.displayBallNumber || ballNumberInOver,
          fieldedByName: fielderPlayer?.name || "",
          fieldedByPosition: fieldedByPosition || "",
        }).catch(e => console.warn("Commentary emit error:", e.message));
      }
    } catch (e) { console.log("Ball document creation error:", e.message); }

    // Update analytics
    try {
      await updateMatchAnalytics(match, inningsIndex, { isFour: batsmanRuns === 4 && !isWide && !isNoBall, isSix: batsmanRuns === 6 && !isWide && !isNoBall });
    } catch (e) { console.log("Analytics update error:", e.message); }

    res.status(200).json({
      match,
      innings: match.innings[inningsIndex],
      currentOver,
      ball,
      isOverComplete,
      shouldEndInnings,
      message: "Score updated successfully"
    });
  } catch (error) {
    console.error("Error updating score:", error);
    res.status(400).json({
      message: "Failed to update score",
      error: error.message
    });
  } finally {
    releaseScoringLock(matchId);
  }
};


// endInnings moved to inningsController.js

// reduceOvers, startNextInnings moved to inningsController.js

function generateDetailedCommentary({
  runs,
  isWide,
  isNoBall,
  isBye,
  isLegBye,
  isWicket,
  wicketType,
  wicketCancelled,
  freeHitNext,
  batsmanName,
  bowlerName,
  currentScore,
  currentWickets,
  overNumber,
  ballNumber,
  extraRuns = 0,
  isAppeal = false
}) {
  const appealPrefix = isAppeal
    ? (["Huge appeal! ", "Loud shout! ", "The fielders appeal! ", "Appeal from the bowling side! "])[Math.floor(Math.random() * 4)]
    : "";

  if (wicketCancelled) {
    const freeHitLine = freeHitNext ? " Free Hit is coming next ball." : "";
    const nbCancelled = [
      `${appealPrefix}NO BALL! ${batsmanName} looked out but the umpire calls it a no ball — wicket cancelled! Just the one extra run from the no-ball.${freeHitLine}`,
      `${appealPrefix}No ball called — ${batsmanName} survives! The wicket is cancelled due to the front foot no-ball. One extra run added.${freeHitLine}`,
      `${appealPrefix}Big moment! It looked like ${batsmanName} was gone, but the no-ball saves them! Wicket cancelled. One run added.${freeHitLine}`
    ];
    return nbCancelled[Math.floor(Math.random() * nbCancelled.length)];
  }

  if (isWide) {
    const wideComments = [
      `Wide! ${bowlerName} strays down the leg side.`,
      `WIDE! That's way outside the tramline.`,
      `Wide ball! ${bowlerName} loses his line.`
    ];
    let comment = wideComments[Math.floor(Math.random() * wideComments.length)];
    if (runs > 0) {
      comment += ` They run ${runs} additional ${runs === 1 ? 'run' : 'runs'}${runs === 4 ? ' - it goes to the boundary!' : '.'}`;
    }
    return comment;
  }

  if (isNoBall) {
    const freeHitLine = freeHitNext ? " Free Hit coming next ball!" : "";
    const noballs = [
      `No ball! ${bowlerName} oversteps.${freeHitLine}`,
      `NO BALL! That's a big overstep from ${bowlerName}.${freeHitLine}`,
      `No ball! ${bowlerName} will have to bowl that again.${freeHitLine}`
    ];
    let comment = noballs[Math.floor(Math.random() * noballs.length)];
    if (extraRuns > 0) {
      const runComments = {
        1: " They take a single.",
        2: " They scamper back for two.",
        3: " Excellent running, they get three!",
        4: " FOUR! He's punished that no ball to the fence!",
        6: " SIX! MASSIVE! Smashed it out of the park on a no ball!"
      };
      comment += runComments[extraRuns] || ` ${extraRuns} runs taken.`;
    } else {
      comment += " Just the one run from the extra.";
    }
    return comment;
  }

  if (isBye) {
    return `${runs} ${runs === 1 ? 'bye' : 'byes'}! The keeper couldn't collect. ${bowlerName} won't be happy.`;
  }

  if (isLegBye) {
    return `${runs} leg ${runs === 1 ? 'bye' : 'byes'}! Off the pads and away.`;
  }

  if (isWicket) {
    const wicketTypeNorm = (wicketType || "").toLowerCase().replace(/[_-]/g, " ");
    const wicketFallbacks = {
      bowled: `Bowled him! ${bowlerName} knocks over ${batsmanName}'s stumps. What a delivery!`,
      caught: `CAUGHT! ${batsmanName} is out! The fielder takes a clean catch. ${bowlerName} strikes!`,
      lbw: `LBW! ${batsmanName} is struck in front. The umpire raises the finger. ${bowlerName} celebrates!`,
      "run out": `RUN OUT! Direct hit and ${batsmanName} is short of the crease!`,
      stumped: `STUMPED! ${batsmanName} steps out and the keeper whips the bails off in a flash!`,
      "hit wicket": `HIT WICKET! ${batsmanName} steps back and dislodges the bails! Unlucky!`,
    };
    let fallback = wicketFallbacks[wicketTypeNorm] || `OUT! ${batsmanName} is dismissed. ${wicketType || "Wicket"} for ${bowlerName}!`;
    if (runs > 0) fallback += ` ${runs} run${runs !== 1 ? 's' : ''} scored on the ball.`;
    return appealPrefix + fallback;
  }

  const runCommentaries = {
    0: [
      `Dot ball. Solid defense from ${batsmanName}.`,
      `No run. Good bowling from ${bowlerName}, ${batsmanName} respects it.`,
      `DOT! ${bowlerName} beats ${batsmanName} outside off. Good ball.`,
      `Defended solidly by ${batsmanName}. No run.`
    ],
    1: [
      `Single taken. ${batsmanName} rotates the strike nicely.`,
      `One run. Good running between the wickets.`,
      `They take a quick single. Alert running from ${batsmanName}.`,
      `Pushed into the gap for a single.`
    ],
    2: [
      `Two runs! Good running between the wickets from ${batsmanName}.`,
      `They scamper back for the second. Excellent running.`,
      `TWO! ${batsmanName} places it well and comes back for two.`,
      `A couple of runs. Well run.`
    ],
    3: [
      `THREE RUNS! Excellent running from the batsmen!`,
      `They run three! ${batsmanName} pushes for the third and makes it.`,
      `Three runs! Superb fitness on display.`
    ],
    4: [
      `FOUR! Beautiful shot from ${batsmanName}! That raced away to the boundary!`,
      `BOUNDARY! ${batsmanName} finds the gap perfectly! Four runs!`,
      `FOUR! What a stroke! ${batsmanName} is in fine form!`,
      `FOUR! Cracking shot from ${batsmanName}! ${bowlerName} under pressure now.`,
      `BOUNDARY! ${batsmanName} leans into it and sends it racing past the fielder!`
    ],
    6: [
      `SIX! MASSIVE! ${batsmanName} launches it into the stands! What a shot!`,
      `MAXIMUM! ${batsmanName} goes big and clears the boundary with ease!`,
      `SIX! That's huge! ${batsmanName} is taking on ${bowlerName} here!`,
      `BANG! SIX! ${batsmanName} smashes it out of the park!`,
      `SIX! Clean strike from ${batsmanName}! That went a long way!`
    ]
  };

  const comments = runCommentaries[runs] || [`${runs} runs scored.`];

  const getRunLabel = () => {
    if (isWicket) return "out!";
    if (isWide) return "wide";
    if (isNoBall) return "no ball";
    if (runs === 0) return "no run";
    if (runs === 1) return "1 run";
    if (runs === 4) return "4 runs (FOUR)";
    if (runs === 6) return "6 runs (SIX)";
    return `${runs} runs`;
  };

  const summary = `${bowlerName} to ${batsmanName}, ${getRunLabel()}`;
  return summary;
}

function generateOverSummary(over) {
  const runs = over.runsScored;
  const wickets = over.wickets;

  let summary = `${runs} ${runs === 1 ? 'run' : 'runs'}`;

  if (wickets > 0) {
    summary += `, ${wickets} ${wickets === 1 ? 'wicket' : 'wickets'}`;
  }

  if (over.maidenOver) {
    summary = `Maiden over!`;
  }

  const ballsStr = over.balls.map(b => {
    if (b.isWicket) return 'W';
    if (b.isWide) return 'Wd';
    if (b.isNoBall) return 'Nb';
    return b.runs.toString();
  }).join(' ');

  return `${summary} (${ballsStr})`;
}

export const resolveTie = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { resolution } = req.body; // "declared_tie" or "super_over"

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    if (match.status !== "pending_tie_resolution") {
      return res.status(400).json({ message: "Match is not pending tie resolution" });
    }

    let postMatch = null;
    if (resolution === "declared_tie") {
      match.status = "completed";
      match.tieResolution = "declared_tie";
      match.result.description = "Match ended in a tie";
      await match.save({ validateModifiedOnly: true });
      // Completion changes rankings, career figures and the points table.
      postMatch = await runPostMatchPipeline(match._id, { reason: "tie:declared" });
      await populateFullMatch(match);
    } else if (resolution === "super_over") {
      match.tieResolution = "super_over";
      // We don't change match status yet, it stays pending until players are selected or startSuperOver is called
      await match.save({ validateModifiedOnly: true });
      await populateFullMatch(match);
    } else {
      return res.status(400).json({ message: "Invalid resolution type" });
    }

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:tieResolved", { matchId, resolution });
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (tieResolved):", err.message); }

    res.status(200).json({ match, message: `Tie resolved as ${resolution}`, postMatch });
  } catch (error) {
    res.status(400).json({ message: "Failed to resolve tie", error: error.message });
  }
};

export const startSuperOverInnings = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { batsmenIds, bowlerId } = req.body;

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    if (match.status !== "pending_tie_resolution" || match.tieResolution !== "super_over") {
      return res.status(400).json({ message: "Match is not ready for Super Over selection" });
    }

    // Determine which SO number and innings this is
    const totalInnings = match.innings.length;
    const isFirstInnOfSO = totalInnings % 2 === 0;
    const superOverNumber = Math.floor((totalInnings - 2) / 2) + 1;

    // The team that batted second in the main match bats FIRST in every super over
    const team1Id = match.innings[0].team;
    const team2Id = match.innings[1].team;

    let battingTeamId, bowlingTeamId;
    if (isFirstInnOfSO) {
      battingTeamId = team2Id; // Team that batted second in main match
      bowlingTeamId = team1Id;
    } else {
      battingTeamId = team1Id; // Team that batted first in main match
      bowlingTeamId = team2Id;
    }

    const teamProblem = wrongTeamBatterProblem(match, { team: battingTeamId }, batsmenIds)
      || wrongTeamBowlerProblem(match, { team: battingTeamId }, bowlerId);
    if (teamProblem) return res.status(400).json(teamProblem);

    // Check bowler restriction for repeat Super Overs
    if (superOverNumber > 1 && isFirstInnOfSO) {
      const prevSO = match.superOvers.find(so => so.superOverNumber === superOverNumber - 1);
      if (prevSO) {
        const prevBowler = prevSO.bowlers.find(b => b.team.toString() === bowlingTeamId.toString());
        if (prevBowler && prevBowler.bowler.toString() === bowlerId.toString()) {
          return res.status(400).json({ message: "This bowler cannot bowl consecutive Super Overs" });
        }
      }
    }
    // If it's the second innings of the current SO, we also need to check the bowler for the bowling team
    if (!isFirstInnOfSO) {
       const prevSO = match.superOvers.find(so => so.superOverNumber === superOverNumber - 1);
       if (prevSO) {
         const prevBowler = prevSO.bowlers.find(b => b.team.toString() === bowlingTeamId.toString());
         if (prevBowler && prevBowler.bowler.toString() === bowlerId.toString()) {
           return res.status(400).json({ message: "This bowler cannot bowl consecutive Super Overs" });
         }
       }
    }

    // Initialize the new SO innings
    const newInnings = {
      team: battingTeamId,
      battingOrder: batsmenIds,
      status: "live",
      runs: 0,
      wickets: 0,
      overs: 0,
      balls: 0,
      currentBatsman1: batsmenIds[0],
      currentBatsman2: batsmenIds[1],
      onStrikeBatsman: batsmenIds[0],
      currentBowler: bowlerId,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 },
      batting: batsmenIds.map(id => ({ player: id, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, isOut: false })),
      bowling: [{ player: bowlerId, overs: 0, balls: 0, maidens: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0, economy: 0 }]
    };

    match.innings.push(newInnings);
    match.status = "live";
    match.currentInnings = match.innings.length - 1;
    match.totalOvers = 1;
    match.result.resultType = "super_over";

    // Track super over data
    let currentSO = match.superOvers.find(so => so.superOverNumber === superOverNumber);
    if (!currentSO) {
      currentSO = {
        superOverNumber,
        battingFirst: team2Id,
        battingSecond: team1Id,
        innings: [],
        bowlers: [],
        batsmen: []
      };
      match.superOvers.push(currentSO);
      currentSO = match.superOvers[match.superOvers.length - 1];
    }

    currentSO.bowlers.push({ team: bowlingTeamId, bowler: bowlerId });
    currentSO.batsmen.push({ team: battingTeamId, players: batsmenIds });

    if (isFirstInnOfSO) {
      match.result.description = `Super Over ${superOverNumber}: 1st Innings in progress`;
    } else {
      match.result.description = `Super Over ${superOverNumber}: 2nd Innings in progress`;
      // Set target for 2nd SO innings (the innings immediately before this one)
      match.innings[match.currentInnings].target = match.innings[match.currentInnings - 1].runs + 1;
    }

    await match.save({ validateModifiedOnly: true });
    await populateFullMatch(match);

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:superOverStarted", { matchId, inningsIndex: match.currentInnings, superOverNumber });
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (superOverStarted):", err.message); }

    res.status(200).json({ match, message: `Super Over ${superOverNumber} Innings ${isFirstInnOfSO ? 1 : 2} started` });
  } catch (error) {
    console.error("Error starting Super Over innings:", error);
    res.status(400).json({ message: "Failed to start Super Over innings", error: error.message });
  }
};

export const editCommentary = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { inningsIndex, overNumber, ballNumber, newCommentary } = req.body;

    if (!matchId || inningsIndex === undefined || overNumber === undefined || ballNumber === undefined) {
      return res.status(400).json({ message: "Missing required parameters" });
    }

    const match = await Match.findById(matchId);
    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const innings = match.innings[inningsIndex];
    if (!innings || !innings.oversHistory) {
      return res.status(400).json({ message: "Invalid innings index" });
    }

    const over = innings.oversHistory.find(o => o.overNumber === overNumber);
    if (!over || !over.balls) {
      return res.status(400).json({ message: "Over not found" });
    }

    const ball = over.balls.find(b => b.ballNumber === ballNumber);
    if (!ball) {
      return res.status(400).json({ message: "Ball not found" });
    }

    ball.commentary = newCommentary;
    await match.save({ validateModifiedOnly: true });
    await populateFullMatch(match);

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:commentaryUpdated", {
        matchId,
        inningsIndex,
        overNumber,
        ballNumber,
        newCommentary
      });
      io.emit("match:updated", match);
    } catch (socketError) {
      console.log("Socket not available:", socketError.message);
    }

    res.status(200).json({
      match,
      message: "Commentary updated successfully"
    });
  } catch (error) {
    console.error("Error editing commentary:", error);
    res.status(400).json({
      message: "Failed to edit commentary",
      error: error.message
    });
  }
};

// Handle admin field click and generate AI commentary
export const handleFieldClick = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { x, y, runs, isWicket, wicketType, overNumber, ballNumber, isAppeal = false } = req.body;

    const match = await Match.findById(matchId)
      .populate("teams", "name shortName logo")
      .populate("innings.team", "name shortName")
      .populate("innings.currentBatsman1", "name")
      .populate("innings.currentBatsman2", "name")
      .populate("innings.currentBowler", "name");

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const innings = match.innings[match.currentInnings];
    if (!innings) {
      return res.status(400).json({ message: "No active innings" });
    }

    // Get field zone from coordinates
    const zone = fieldPositionMapper.getZoneFromCoordinates(x, y);
    const distanceCategory = fieldPositionMapper.getDistanceCategory(zone.distance);

    // Get player names
    const bowlerName = innings.currentBowler?.name || "Bowler";
    const batsmanName = innings.onStrikeBatsman?.name ||
      innings.currentBatsman1?.name ||
      "Batsman";

    // The match flag decides whether the provider may be called. The
    // deterministic template still runs, so the payload shape is unchanged.
    const commentary = await aiCommentary.generateBallCommentary({
      runs: runs || 0,
      isWide: false,
      isNoBall: false,
      isBye: false,
      isLegBye: false,
      isFreeHit: false,
      isWicket: isWicket || false,
      wicketType: wicketType || "",
      batsmanName,
      bowlerName,
      isAppeal,
      zone: zone.name,
      distanceCategory,
      overNumber: overNumber || Math.floor(innings.balls / 6) + 1,
      ballNumber: ballNumber || (innings.balls % 6) + 1,
      currentScore: innings.runs,
      currentWickets: innings.wickets,
      matchContext: {
        totalOvers: match.totalOvers,
        target: innings.target,
        requiredRunRate: innings.requiredRunRate
      }
    }, { skipAi: !matchAllowsAiCommentary(match) });

    // Emit field click event with generated commentary
    const io = getIO();

    emitFieldClick(matchId, {
      matchId,
      x,
      y,
      zone: zone.name,
      angle: zone.angle,
      distance: zone.distance,
      distanceCategory,
      runs,
      isWicket,
      wicketType,
      commentary,
      timestamp: new Date().toISOString()
    });

    emitAICommentary(matchId, {
      matchId,
      commentary,
      zone: zone.name,
      batsman: batsmanName,
      bowler: bowlerName,
      runs,
      isWicket,
      timestamp: new Date().toISOString()
    });

    res.status(200).json({
      success: true,
      zone: zone.name,
      distanceCategory,
      commentary,
      angle: zone.angle
    });
  } catch (error) {
    console.error("Error handling field click:", error);
    res.status(400).json({
      message: "Failed to process field click",
      error: error.message
    });
  }
};

export const revertLastBall = async (req, res) => {
  const { matchId } = req.params;
  if (!acquireScoringLock(matchId)) {
    return res.status(409).json({ message: "Another scoring update is already in progress for this match", code: "SCORING_IN_PROGRESS" });
  }
  try {
    const { inningsIndex, clientActionId = null } = req.body;

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    const innings = match.innings[inningsIndex];
    // A retry of an undo already applied: answer with the current match and
    // take nothing back. Checked first, because that undo may have taken the
    // last ball and "No balls to revert" would read as a failure.
    if (clientActionId && innings?.revertedActionIds?.includes(clientActionId)) {
      await populateFullMatch(match);
      return res.status(200).json({ match, message: "Ball already reverted", duplicate: true, postMatch: null });
    }
    if (!innings || !innings.oversHistory || innings.oversHistory.length === 0) {
      return res.status(400).json({ message: "No balls to revert" });
    }
    // Undoing the last ball of an innings reopens it, so an earlier innings
    // can only be undone once every later innings is empty again.
    const laterProblem = laterInningsProblem(match, inningsIndex, { undo: true });
    if (laterProblem) {
      return res.status(409).json(laterProblem);
    }

    // Walk back over any empty overs left behind by an earlier revert.
    let lastOver = innings.oversHistory[innings.oversHistory.length - 1];
    while (lastOver && (!lastOver.balls || lastOver.balls.length === 0)) {
      innings.oversHistory.pop();
      if (innings.oversHistory.length === 0) {
        return res.status(400).json({ message: "No balls to revert" });
      }
      lastOver = innings.oversHistory[innings.oversHistory.length - 1];
    }

    const ball = lastOver.balls.pop();
    if (!ball) return res.status(400).json({ message: "No ball found to revert" });

    const getSafeId = (p) => {
      if (!p) return null;
      return (p._id || p).toString();
    };

    // The exact effect this delivery had, as the engine applied it. Extras come
    // from the stored ball data (ball.extraRuns), NOT from ball.runs — a wide's
    // runs are all extras and ball.runs is 0, so reading runs under-counted the
    // undo and left the innings total too high.
    const acc = computeBallAccounting(ball);

    // 1. Innings total.
    innings.runs = Math.max(0, (innings.runs || 0) - acc.totalRuns);

    // 2. Extras breakdown (penalties are persisted as `penalties`).
    if (!innings.extras) innings.extras = {};
    const extras = innings.extras;
    extras.wides = Math.max(0, (extras.wides || 0) - acc.extras.wides);
    extras.noBalls = Math.max(0, (extras.noBalls || 0) - acc.extras.noBalls);
    extras.byes = Math.max(0, (extras.byes || 0) - acc.extras.byes);
    extras.legByes = Math.max(0, (extras.legByes || 0) - acc.extras.legByes);
    extras.penalties = Math.max(0, (extras.penalties || 0) - acc.extras.penalties);
    extras.total = (extras.wides || 0) + (extras.noBalls || 0) + (extras.byes || 0)
      + (extras.legByes || 0) + (extras.penalties || 0);

    // 3. Batter figures.
    const strikerId = getSafeId(ball.batsmanOnStrike);
    const batsmanStats = (innings.batting || []).find(b => getSafeId(b.player) === strikerId);
    if (batsmanStats) {
      batsmanStats.runs = Math.max(0, (batsmanStats.runs || 0) - acc.batting.runs);
      batsmanStats.balls = Math.max(0, (batsmanStats.balls || 0) - acc.batting.balls);
      batsmanStats.dotBalls = Math.max(0, (batsmanStats.dotBalls || 0) - acc.batting.dotBalls);
      batsmanStats.fours = Math.max(0, (batsmanStats.fours || 0) - acc.batting.fours);
      batsmanStats.sixes = Math.max(0, (batsmanStats.sixes || 0) - acc.batting.sixes);
      batsmanStats.strikeRate = batsmanStats.balls > 0
        ? ((batsmanStats.runs / batsmanStats.balls) * 100).toFixed(2)
        : 0;
      // A wide never pushes a wagon-wheel shot, so only pop when one was added.
      if (!acc.isWide && batsmanStats.shots && batsmanStats.shots.length > 0) {
        batsmanStats.shots.pop();
      }
    }

    // 4. Bowler figures. Byes/leg-byes are not charged to the bowler, so
    // acc.bowling.runs is 0 for them.
    const bowlerId = getSafeId(ball.bowler);
    const bowlerStats = (innings.bowling || []).find(b => getSafeId(b.player) === bowlerId);
    if (bowlerStats) {
      bowlerStats.runs = Math.max(0, (bowlerStats.runs || 0) - acc.bowling.runs);
      bowlerStats.balls = Math.max(0, (bowlerStats.balls || 0) - acc.bowling.balls);
      bowlerStats.dotBalls = Math.max(0, (bowlerStats.dotBalls || 0) - acc.bowling.dotBalls);
      bowlerStats.wides = Math.max(0, (bowlerStats.wides || 0) - acc.bowling.wides);
      bowlerStats.noBalls = Math.max(0, (bowlerStats.noBalls || 0) - acc.bowling.noBalls);
      bowlerStats.wickets = Math.max(0, (bowlerStats.wickets || 0) - acc.bowling.wickets);
      bowlerStats.overs = Math.floor(bowlerStats.balls / 6);
      const bowlerOvers = bowlerStats.overs + (bowlerStats.balls % 6) / 6;
      bowlerStats.economy = bowlerOvers > 0 ? (bowlerStats.runs / bowlerOvers).toFixed(2) : 0;
    }

    // 5. Fielding figures (defensive: only present on documents that keep them).
    if (ball.isWicket && ball.fielder && Array.isArray(innings.fielding)) {
      const fielderStats = innings.fielding.find(f => getSafeId(f.player) === getSafeId(ball.fielder));
      if (fielderStats) {
        if (ball.wicketType === "caught") fielderStats.catches = Math.max(0, (fielderStats.catches || 0) - 1);
        if (ball.wicketType === "stumped") fielderStats.stumpings = Math.max(0, (fielderStats.stumpings || 0) - 1);
        if (ball.wicketType === "runOut") {
          fielderStats.runOuts = Math.max(0, (fielderStats.runOuts || 0) - 1);
          if (ball.isDirectHitRunOut) fielderStats.directHitRunOuts = Math.max(0, (fielderStats.directHitRunOuts || 0) - 1);
          if (ball.isAssistedRunOut) fielderStats.assistedRunOuts = Math.max(0, (fielderStats.assistedRunOuts || 0) - 1);
        }
      }
    }

    // 6. Over state: the over is no longer complete, so it can no longer be a
    // maiden; give the bowler's maiden back and re-derive the over figures.
    // Asked of the balls: matches scored before 21 Dec 2026 lost `maidenOver` on
    // the next ball.
    const wasMaiden = isMaidenOver([...lastOver.balls, ball]);
    if (wasMaiden && bowlerStats) bowlerStats.maidens = Math.max(0, (bowlerStats.maidens || 0) - 1);
    lastOver.maidenOver = false;
    lastOver.isComplete = false;
    lastOver.summary = "";
    lastOver.runsScored = lastOver.balls.reduce((s, b) => s + (b.runs || 0) + (b.extraRuns || 0) + (b.penaltyRuns || 0), 0);
    lastOver.wickets = lastOver.balls.filter(b => b.isWicket).length;

    // 7. Wicket totals, fall of wickets and the dismissed batter's card.
    if (ball.isWicket) {
      innings.wickets = Math.max(0, (innings.wickets || 0) - 1);
      if (innings.fallOfWickets && innings.fallOfWickets.length) innings.fallOfWickets.pop();
      const dismissedId = getSafeId(ball.dismissedPlayer) || strikerId;
      const dismissedBatsman = (innings.batting || []).find(b => getSafeId(b.player) === dismissedId);
      if (dismissedBatsman) {
        dismissedBatsman.isOut = false;
        dismissedBatsman.dismissalType = "";
        dismissedBatsman.dismissedBy = null;
        dismissedBatsman.fielder = null;
      }
    }

    // 8. Legal-ball / over counters.
    if (acc.isLegal) innings.balls = Math.max(0, (innings.balls || 0) - 1);
    innings.overs = Math.floor((innings.balls || 0) / 6);

    // 9. Partnerships (the engine's innings-level array), replayed from the
    // balls left with the engine's own rule: a wicket's stand reopens, and a
    // stand whose only ball this was goes.
    innings.partnerships = rebuildPartnerships(innings.oversHistory);

    // 10. Free-hit state is whatever the previous delivery left behind. The
    // persisted `freeHitNext` flag captures that after the previous ball (a
    // wide during a free hit keeps it alive), whereas checking `isNoBall` alone
    // would wrongly clear a free hit extended by a wide.
    let prevBall = lastOver.balls.length ? lastOver.balls[lastOver.balls.length - 1] : null;
    if (!prevBall && innings.oversHistory.length > 1) {
      const prevOver = innings.oversHistory[innings.oversHistory.length - 2];
      if (prevOver && prevOver.balls && prevOver.balls.length) prevBall = prevOver.balls[prevOver.balls.length - 1];
    }
    innings.isFreeHit = !!(prevBall && prevBall.freeHitNext);

    // 11. Restore who is at the crease / bowling, so scoring can continue.
    innings.onStrikeBatsman = ball.batsmanOnStrike;
    innings.currentBatsman1 = ball.batsmanOnStrike;
    innings.currentBatsman2 = ball.batsmanNonStrike;
    innings.currentBowler = ball.bowler;

    // 12. Status restore: if this ball ended the innings or the match, put the
    // statuses (and result) back so the scorer is not locked out at 409.
    const inningsWasCompleted = innings.status === "completed";
    const matchWasEnded = ["completed", "pending_tie_resolution"].includes(match.status);
    const wasInningsBreak = ["innings_break", "innings-break"].includes(match.status);
    if (inningsWasCompleted || matchWasEnded || wasInningsBreak) {
      innings.status = "live";
      match.status = "live";
      match.currentInnings = inningsIndex;
      if (matchWasEnded) match.result = null;
      if (matchWasEnded && inningsIndex > 1) {
        // Still a super over. Without this, ending it again went back to the
        // main match's tie.
        const superOverNumber = Math.floor((inningsIndex - 2) / 2) + 1;
        match.result = {
          winner: null,
          resultType: "super_over",
          description: `Super Over ${superOverNumber}: ${inningsIndex % 2 ? "2nd" : "1st"} Innings in progress`,
        };
        match.tieResolution = "super_over";
        const superOver = match.superOvers?.find((so) => so.superOverNumber === superOverNumber);
        if (superOver) superOver.result = undefined;
      }
      if (inningsIndex === 0) {
        // The end of the first innings auto-set a target and advanced the match.
        innings.target = 0;
        const nextInnings = match.innings[inningsIndex + 1];
        if (nextInnings) {
          nextInnings.status = "upcoming";
          nextInnings.target = 0;
        }
      }
    }

    // 13. Re-derive run rates.
    const totalOvers = (innings.balls || 0) / 6;
    innings.runRate = totalOvers > 0 ? (innings.runs / totalOvers).toFixed(2) : "0.00";
    if (inningsIndex === 1 && innings.target) {
      const remainingRuns = innings.target - innings.runs;
      const remainingOvers = (match.totalOvers || 0) - totalOvers;
      innings.requiredRunRate = remainingOvers > 0 ? (remainingRuns / remainingOvers).toFixed(2) : "0.00";
    }

    // 14. Undo the controller-side per-ball history it recorded with the ball.
    if (match.winProbabilityHistory && match.winProbabilityHistory.length) {
      match.winProbabilityHistory.pop();
    }
    if (match.highlights && match.highlights.length) {
      const highlightOver = lastOver.overNumber + (ball.displayBallNumber || ball.ballNumber || 0) / 10;
      const lastHighlight = match.highlights[match.highlights.length - 1];
      if (lastHighlight && Math.abs((lastHighlight.over || 0) - highlightOver) < 1e-9) {
        match.highlights.pop();
      }
    }

    // Remember this undo, so its retry is answered without a second one.
    if (clientActionId) {
      innings.revertedActionIds = [...(innings.revertedActionIds || []), clientActionId]
        .slice(-REVERTED_ACTION_IDS_KEPT);
    }

    match.markModified("innings");
    match.markModified("winProbabilityHistory");
    match.markModified("highlights");
    await match.save({ validateModifiedOnly: true });
    await populateFullMatch(match);

    // Undoing the ball that completed the match reopens it, so the match's
    // contribution has to come back out of rankings, career figures and the
    // points table.
    const postMatch = matchWasEnded
      ? await runPostMatchPipeline(match._id, { reason: "ball:reverted" })
      : null;

    // 15. Roll back the per-ball documents so undo-then-rescore does not
    // duplicate commentary / wagon-wheel / analytics rows.
    try {
      const latestDelivery = await Delivery.findOne({
        matchId: match._id,
        inning: inningsIndex + 1,
        overNumber: lastOver.overNumber,
      }).sort({ createdAt: -1, _id: -1 });
      if (latestDelivery) await Delivery.deleteOne({ _id: latestDelivery._id });

      const latestBallDoc = await Ball.findOne({
        matchId: match._id,
        over: lastOver.overNumber,
      }).sort({ createdAt: -1, _id: -1 });
      if (latestBallDoc) await Ball.deleteOne({ _id: latestBallDoc._id });
    } catch (docErr) {
      console.log("Revert document cleanup error:", docErr.message);
    }

    try {
      const analytics = await MatchAnalytics.findOne({ matchId: match._id });
      if (analytics) {
        const inningKey = inningsIndex === 0 ? "1" : "2";
        if (inningsIndex === 0) {
          if (analytics.inning1ProjectionHistory && analytics.inning1ProjectionHistory.length) {
            analytics.inning1ProjectionHistory.pop();
          }
        } else if (inningsIndex === 1 && innings.target) {
          if (analytics.winProbHistory && analytics.winProbHistory.length) {
            analytics.winProbHistory.pop();
          }
        }
        const four = acc.isLegal && acc.batting.fours;
        const six = acc.isLegal && acc.batting.sixes;
        if (four) {
          analytics[`totalFoursInning${inningKey}`] = Math.max(0, (analytics[`totalFoursInning${inningKey}`] || 0) - 1);
          analytics[`totalBoundariesInning${inningKey}`] = Math.max(0, (analytics[`totalBoundariesInning${inningKey}`] || 0) - 1);
          analytics[`boundaryRunsInning${inningKey}`] = Math.max(0, (analytics[`boundaryRunsInning${inningKey}`] || 0) - 4);
        }
        if (six) {
          analytics[`totalSixesInning${inningKey}`] = Math.max(0, (analytics[`totalSixesInning${inningKey}`] || 0) - 1);
          analytics[`totalBoundariesInning${inningKey}`] = Math.max(0, (analytics[`totalBoundariesInning${inningKey}`] || 0) - 1);
          analytics[`boundaryRunsInning${inningKey}`] = Math.max(0, (analytics[`boundaryRunsInning${inningKey}`] || 0) - 6);
        }
        const totalBalls = (match.totalOvers || 0) * 6;
        if (inningsIndex === 0) {
          const projection = computeProjectedScore(innings.runs, innings.balls, totalBalls, innings.wickets);
          analytics.inning1ProjectedScore = (projection && projection.projected) || 0;
          analytics.inning1ProjectedRangeLow = (projection && projection.rangeLow) || 0;
          analytics.inning1ProjectedRangeHigh = (projection && projection.rangeHigh) || 0;
        } else if (inningsIndex === 1 && innings.target) {
          const winProb = computeWinProbability(innings.target, innings.runs, innings.balls, totalBalls, innings.wickets, allOutWickets(match));
          analytics.inning2WinProbBattingTeam = winProb.battingTeam;
          analytics.inning2WinProbBowlingTeam = winProb.bowlingTeam;
        }
        analytics.updatedAt = new Date();
        await analytics.save();
      }
    } catch (analyticsErr) {
      console.log("Revert analytics error:", analyticsErr.message);
    }

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:ballReverted", { matchId, inningsIndex });
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (ballReverted):", err.message); }

    res.status(200).json({ match, message: "Last ball reverted successfully", postMatch });
  } catch (error) {
    console.error("Revert Error:", error);
    res.status(400).json({ message: "Failed to revert ball", error: error.message });
  } finally {
    releaseScoringLock(matchId);
  }
};

export const setBowler = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { inningsIndex, bowlerId, completeOverReplacement = false } = req.body;

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    ensureMatchInnings(match);
    const innings = match.innings[inningsIndex];
    if (!innings) return res.status(400).json({ message: "Invalid innings index" });

    const teamProblem = wrongTeamBowlerProblem(match, innings, bowlerId);
    if (teamProblem) return res.status(400).json(teamProblem);

    const inProgress = isOverInProgress(innings);
    const overNumber = currentOverNumber(innings);

    // 12th Man: a player swapped in mid-over on the fielding side may not bowl
    // the remainder of that over.
    const bowlBlock = innings.twelfthManBowlBlock;
    if (bowlBlock && bowlBlock.overNumber === overNumber && String(bowlBlock.player) === String(bowlerId)) {
      return res.status(400).json({
        message: "The 12th Man cannot bowl the rest of this over.",
        code: "TWELFTH_MAN_CANNOT_BOWL_OVER",
      });
    }

    // A bowler replaced mid-over (injury/removal) may not return in that over.
    const replacedBlock = innings.replacedBowlerBlock;
    if (inProgress && replacedBlock && Number(replacedBlock.overNumber) === Number(overNumber)
      && String(replacedBlock.player) === String(bowlerId)) {
      return res.status(400).json({
        message: "The replaced bowler cannot bowl again in this over.",
        code: "REPLACED_BOWLER_IN_OVER",
      });
    }

    const quota = getBowlerQuota(match);
    const bowlerBalls = getBowlerBalls(innings, bowlerId);
    if (bowlerBalls >= quota * 6) {
      return res.status(400).json({
        message: `This bowler has reached the ${quota}-over quota for this match.`,
        code: "BOWLER_QUOTA_REACHED",
      });
    }

    const currentBowlerId = innings.currentBowler?._id || innings.currentBowler;
    const isBowlerChange = String(currentBowlerId || "") !== String(bowlerId);
    const previousOver = previousCompletedOver(innings);
    if ((!inProgress || isBowlerChange) && overBowlerMatches(previousOver, bowlerId)) {
      return res.status(400).json({
        message: "Same bowler cannot bowl consecutive overs.",
        code: "SAME_BOWLER_CONSECUTIVE",
      });
    }

    if (inProgress && isBowlerChange && !completeOverReplacement) {
      return res.status(400).json({
        message: "A bowler can only be changed between overs. Set completeOverReplacement when the bowler is injured or has been removed mid-over.",
        code: "MID_OVER_BOWLER_CHANGE",
      });
    }

    if (inProgress && isBowlerChange && completeOverReplacement) {
      // The replacement finishes this over; the old bowler is barred from it.
      innings.replacedBowlerBlock = { overNumber, player: currentBowlerId };
    }

    innings.currentBowler = bowlerId;
    await match.save({ validateModifiedOnly: true });

    await populateFullMatch(match);

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:bowlerSet", { matchId, inningsIndex, bowlerId });
    } catch (err) { console.error("Socket emit error (bowlerSet):", err.message); }

    res.status(200).json({ match, message: "Bowler set successfully" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const generateAICommentary = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { batsman, bowler, runs, extras, wicket, fieldPosition, ballNotation } = req.body;
    const match = await Match.findById(matchId).select("useAiCommentary");

    const prompt = `You are an expert cricket commentator. Generate ONE line of short cricket commentary (like TV/radio broadcast). Format: '[runs] [batsman] to [bowler], [description]'. Then on a new line, generate a longer vivid commentary sentence (1-2 sentences) describing where the ball went based on the field position '${fieldPosition}'. Be dramatic and engaging. Respond in this exact format:
LINE1: [short summary line]
LINE2: [vivid detailed commentary]

Context: Batsman: ${batsman}, Bowler: ${bowler}, Runs: ${runs}, Extras: ${extras}, Wicket: ${wicket}, Field Position: ${fieldPosition}, Ball info: ${ballNotation}`;

    if (!matchAllowsAiCommentary(match) || !process.env.ANTHROPIC_API_KEY || !(await isAiCommentaryEnabled())) {
      // Per-match opt-in and Terminal A's platform kill switch both cover this
      // on-demand endpoint. It degrades to the deterministic line, never a paid call.
      return res.status(200).json({
        line1: `${ballNotation} ${batsman} to ${bowler}, ${runs} runs`,
        line2: `The ball was played towards ${fieldPosition}.`
      });
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20240620",
        max_tokens: 300,
        messages: [{ role: "user", content: prompt }]
      })
    });

    const data = await response.json();
    if (!data.content || !data.content[0]) {
      throw new Error("Invalid response from Anthropic");
    }

    const content = data.content[0].text;
    const lines = content.split('\n');
    let line1 = "";
    let line2 = "";

    lines.forEach(l => {
      if (l.toUpperCase().startsWith("LINE1:")) line1 = l.substring(6).trim();
      if (l.toUpperCase().startsWith("LINE2:")) line2 = l.substring(6).trim();
    });

    res.status(200).json({ line1, line2 });
  } catch (error) {
    console.error("AI Commentary Error:", error);
    res.status(200).json({
      line1: `${req.body.runs} runs to ${req.body.batsman}`,
      line2: `The ball was played towards ${req.body.fieldPosition}.`
    });
  }
};

export const useStrategicTimeout = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId } = req.body;

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    const innings = match.innings[match.currentInnings];
    const overNumber = Math.floor(innings.balls / 6);

    match.timeouts.push({
      team: teamId,
      over: overNumber,
      timestamp: new Date()
    });

    match.highlights.push({
      type: "Timeout",
      description: "Strategic Timeout",
      over: overNumber,
      timestamp: new Date()
    });

    await match.save({ validateModifiedOnly: true });

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:timeout", { matchId, teamId, over: overNumber });
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (timeout):", err.message); }

    res.status(200).json({ match, message: "Strategic Timeout recorded" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const recordDRSReview = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { teamId, result, type, over, ball } = req.body;

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    match.drsReviews.push({
      team: teamId,
      result,
      type,
      over,
      ball,
      timestamp: new Date()
    });

    match.highlights.push({
      type: "DRS",
      description: `DRS Review (${type}): ${result.toUpperCase()}`,
      over: over + (ball / 10),
      timestamp: new Date()
    });

    await match.save({ validateModifiedOnly: true });

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:drsUpdate", { matchId, drs: match.drsReviews[match.drsReviews.length - 1] });
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (drs):", err.message); }

    res.status(200).json({ match, message: "DRS Review recorded" });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// resetInnings moved to inningsController.js

export const retireBatsman = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { inningsIndex, playerId, type } = req.body; // type: "retired_hurt" or "retired"

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    const innings = match.innings[inningsIndex];
    if (!innings) return res.status(400).json({ message: "Invalid innings index" });

    const batsmanStats = innings.batting.find(
      b => (b.player?._id || b.player).toString() === playerId.toString()
    );

    if (!batsmanStats) {
      return res.status(400).json({ message: "Batsman not found in innings" });
    }

    if (type === "retired_hurt") {
      batsmanStats.isRetiredHurt = true;
    } else {
      batsmanStats.isRetired = true;
    }

    // Remove from active strikers
    if (String(innings.currentBatsman1) === String(playerId)) {
      innings.currentBatsman1 = null;
    } else if (String(innings.currentBatsman2) === String(playerId)) {
      innings.currentBatsman2 = null;
    }

    if (String(innings.onStrikeBatsman) === String(playerId)) {
      innings.onStrikeBatsman = null;
    }

    await match.save({ validateModifiedOnly: true });
    await populateFullMatch(match);

    try {
      const io = getIO();
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (retire):", err.message); }

    res.status(200).json({ match, message: `Batsman ${type.replace('_', ' ')} successfully` });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const resetMatch = async (req, res) => {
  try {
    const { matchId } = req.params;

    const match = await Match.findById(matchId);
    if (!match) return res.status(404).json({ message: "Match not found" });

    // Reset both innings
    match.innings.forEach(innings => {
      innings.runs = 0;
      innings.wickets = 0;
      innings.balls = 0;
      innings.overs = 0;
      innings.extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 };
      innings.batting = [];
      innings.bowling = [];
      innings.oversHistory = [];
      innings.fallOfWickets = [];
      innings.partnerships = [];
      innings.battingOrder = [];
      innings.runRate = 0;
      innings.status = "upcoming";
      innings.onStrikeBatsman = null;
      innings.currentBatsman1 = null;
      innings.currentBatsman2 = null;
      innings.currentBowler = null;
    });

    const wasCompleted = match.status === "completed";
    match.currentInnings = 0;
    match.status = "upcoming";
    match.tossWinner = null;
    match.tossDecision = null;
    match.result = { winner: null, resultType: "normal", description: "" };
    match.highlights = [];
    match.winProbabilityHistory = [];

    await match.save({ validateModifiedOnly: true });
    await populateFullMatch(match);

    const postMatch = wasCompleted
      ? await runPostMatchPipeline(match._id, { reason: "match:reset" })
      : null;

    try {
      const io = getIO();
      io.to(`match-${matchId}`).emit("match:reset", { matchId, isMatchReset: true });
      io.emit("match:updated", match);
    } catch (err) { console.error("Socket emit error (reset):", err.message); }

    res.status(200).json({ match, message: "Match reset successfully", postMatch });
  } catch (error) {
    console.error("Reset Match Error:", error);
    res.status(400).json({ message: error.message });
  }
};
export const editBall = async (req, res) => {
  const { matchId } = req.params;
  // An edit writes who is on strike, as a ball and an undo do, so it takes its
  // turn with them.
  if (!acquireScoringLock(matchId)) {
    return res.status(409).json({ message: "Another scoring update is already in progress for this match", code: "SCORING_IN_PROGRESS" });
  }
  try {
    let { inningsIndex, overNumber, ballNumber, runs = 0, isWide = false, isNoBall = false, isBye = false, isLegBye = false, isWicket = false, wicketType = '', commentary: manualSummary, vividCommentary: manualVivid } = req.body;
    // The teams' names are for the result, if the edit ends the match.
    const match = await Match.findById(matchId).populate("innings.team", "name shortName");
    if (!match) return res.status(404).json({ message: 'Match not found' });
    const innings = match.innings[inningsIndex];
    if (!innings) return res.status(400).json({ message: 'Invalid innings index' });
    const figuresBefore = resultFigures(match);
    const over = innings.oversHistory.find(o => o.overNumber === overNumber);
    if (!over) return res.status(404).json({ message: 'Over not found' });
    const ballIdx = over.balls.findIndex(b => b.ballNumber === ballNumber);
    if (ballIdx === -1) return res.status(404).json({ message: 'Ball not found' });
    const oldBall = over.balls[ballIdx];
    // An edit fixes a ball's runs, its extra or how a batter was out. Adding
    // or taking away a wicket also changes who is out, the fall of wickets and
    // who is at the crease, which only Undo and a fresh ball keep right
    // (Abid, 17 Dec 2026).
    if (!!isWicket !== !!oldBall.isWicket) {
      return res.status(409).json({
        code: "EDIT_WICKET_USE_UNDO",
        message: oldBall.isWicket
          ? "To take this wicket away, undo back to this ball and score it again."
          : "To add a wicket, undo back to this ball and score it again.",
      });
    }
    // Saved the way scoring saves it ("run out" becomes "runOut"), so the
    // bowler's credit and the scorecard read it the same way.
    const oldWicketType = normalizeWicketType(oldBall.wicketType || "");
    wicketType = isWicket ? normalizeWicketType(wicketType || oldBall.wicketType || "") : "";
    const idOf = (value) => String(value?._id || value || "");
    // (Scoring saves the striker as the dismissed batter when the scorer names
    // none, and so does this.)
    const outIdOf = (b) => idOf(b.dismissedPlayer) || idOf(b.batsmanOnStrike);
    // Only the striker can be caught, bowled and so on. For a run-out of the
    // non-striker that would be another batter out, which is Undo's work too.
    if (isWicket && wicketType !== oldWicketType && STRIKER_ONLY_DISMISSALS.has(wicketType)
      && outIdOf(oldBall) !== idOf(oldBall.batsmanOnStrike)) {
      return res.status(409).json({
        code: "EDIT_WICKET_USE_UNDO",
        message: "The non-striker was out on this ball, and only the batter on strike can be out that way. To change who was out, undo back to this ball and score it again.",
      });
    }
    // Nor can a wicket stand on a ball it could not fall on: a batter bowled
    // off a no-ball, or stumped on a free hit.
    if (isWicket && (wicketType !== oldWicketType || !!isWide !== !!oldBall.isWide || !!isNoBall !== !!oldBall.isNoBall)) {
      const onFreeHit = isFreeHitBall(innings, innings.oversHistory.indexOf(over), ballIdx);
      const problem = editedWicketProblem({ isWicket, isWide, isNoBall }, wicketType, onFreeHit);
      if (problem) return res.status(409).json(problem);
    }

    // The ball as scoring stores it: runs off the bat in `runs`, the extra's
    // own runs in `extraRuns` (a wide's 1 included).
    const newBatsmanRuns = (isWide || isBye || isLegBye) ? 0 : runs;
    const newExtraRuns = isWide ? 1 + runs : isNoBall ? 1 : (isBye || isLegBye) ? runs : 0;
    let newNotation = '';
    if (isWicket) newNotation = 'W';
    else if (isWide) newNotation = `${1 + runs}w`;
    else if (isNoBall) newNotation = runs > 0 ? `NB+${runs}` : 'NB';
    else if (isBye) newNotation = `${runs}b`;
    else if (isLegBye) newNotation = `${runs}lb`;
    else newNotation = runs === 0 ? '•' : runs.toString();
    const newBall = {
      ...((oldBall.toObject) ? oldBall.toObject() : oldBall),
      runs: newBatsmanRuns,
      isWide,
      isNoBall,
      isBye,
      isLegBye,
      isWicket,
      wicketType,
      // The edited ball's own extras, so anything that replays the balls (the
      // partnerships below, a later undo) reads this delivery, not the old one.
      extraRuns: newExtraRuns,
      extraType: isWide ? "wide" : isNoBall ? "no_ball" : isBye ? "bye" : isLegBye ? "leg_bye" : "",
      notation: newNotation,
      commentary: manualSummary !== undefined ? manualSummary : oldBall.commentary,
      vividCommentary: manualVivid !== undefined ? manualVivid : oldBall.vividCommentary,
      editedAt: new Date()
    };

    // What a ball changes has one definition, the one scoring and Undo use:
    // take the old ball's effect off and put the new ball's on. Working it
    // out from `runs` alone left a bye's runs in the total, charged byes to
    // the bowler, counted a wide's runs twice and never moved dot balls.
    const oldAcc = computeBallAccounting(oldBall);
    const newAcc = computeBallAccounting({ ...newBall, batsmanRuns: newBatsmanRuns });
    const shift = (value, key, from, to) => Math.max(0, (value || 0) - (from[key] || 0) + (to[key] || 0));
    const runsDelta = newAcc.totalRuns - oldAcc.totalRuns;
    const legalDelta = (newAcc.isLegal ? 1 : 0) - (oldAcc.isLegal ? 1 : 0);
    innings.runs = Math.max(0, (innings.runs || 0) + runsDelta);
    over.runsScored = Math.max(0, (over.runsScored || 0) + runsDelta);
    for (const key of ["wides", "noBalls", "byes", "legByes"]) {
      innings.extras[key] = shift(innings.extras[key], key, oldAcc.extras, newAcc.extras);
    }
    innings.extras.total = (innings.extras.wides || 0) + (innings.extras.noBalls || 0) + (innings.extras.byes || 0) + (innings.extras.legByes || 0);

    const oldBatId = (oldBall.batsmanOnStrike?._id || oldBall.batsmanOnStrike)?.toString();
    const oldBowlId = (oldBall.bowler?._id || oldBall.bowler)?.toString();
    const batStats = innings.batting.find(b => (b.player?._id || b.player)?.toString() === oldBatId);
    if (batStats) {
      for (const key of ["runs", "balls", "fours", "sixes", "dotBalls"]) {
        batStats[key] = shift(batStats[key], key, oldAcc.batting, newAcc.batting);
      }
      batStats.strikeRate = batStats.balls > 0 ? ((batStats.runs / batStats.balls) * 100).toFixed(2) : 0;
    }
    const bowlStats = innings.bowling.find(b => (b.player?._id || b.player)?.toString() === oldBowlId);
    if (bowlStats) {
      for (const key of ["runs", "balls", "wides", "noBalls", "dotBalls", "wickets"]) {
        bowlStats[key] = shift(bowlStats[key], key, oldAcc.bowling, newAcc.bowling);
      }
      bowlStats.overs = Math.floor(bowlStats.balls / 6);
      const bOv = bowlStats.overs + (bowlStats.balls % 6) / 6;
      bowlStats.economy = bOv > 0 ? (bowlStats.runs / bOv).toFixed(2) : 0;
    }

    // A new way out for the same batter: their card and the fall of wicket
    // say how.
    const fowPlayerOf = (f) => idOf(f.player);
    if (isWicket && wicketType !== oldWicketType) {
      const outId = outIdOf(oldBall);
      const outBat = innings.batting.find(b => (b.player?._id || b.player)?.toString() === outId);
      if (outBat) outBat.dismissalType = wicketType;
      const fow = (innings.fallOfWickets || []).find(f => fowPlayerOf(f) === outId);
      if (fow) fow.wicketType = wicketType;
    }

    // Every wicket from this ball on fell at a score, and on a ball of the
    // over, that the edit has moved.
    const overIdx = innings.oversHistory.indexOf(over);
    if (runsDelta || legalDelta) {
      const fallen = new Set();
      innings.oversHistory.forEach((ov, oi) => (ov.balls || []).forEach((b, bi) => {
        if (b.isWicket && (oi > overIdx || (oi === overIdx && bi >= ballIdx))) fallen.add(outIdOf(b));
      }));
      for (const fow of innings.fallOfWickets || []) {
        if (!fallen.has(fowPlayerOf(fow))) continue;
        if (fow.runs != null) fow.runs = Math.max(0, fow.runs + runsDelta);
        if (legalDelta && fow.overs != null) {
          const ballsAt = Math.max(0, Math.floor(fow.overs) * 6 + Math.round((fow.overs % 1) * 10) + legalDelta);
          fow.overs = Number(`${Math.floor(ballsAt / 6)}.${ballsAt % 6}`);
        }
      }
    }

    // The two batters whose balls the edit can touch, and their shots so far.
    const pairIds = [idOf(oldBall.batsmanOnStrike), idOf(oldBall.batsmanNonStrike)].filter(Boolean);
    if (isWicket) {
      // After a wicket the pair is the batter left and the one who came in.
      const next = over.balls[ballIdx + 1] || innings.oversHistory[overIdx + 1]?.balls?.[0];
      for (const id of [idOf(next?.batsmanOnStrike), idOf(next?.batsmanNonStrike)]) {
        if (id && !pairIds.includes(id)) pairIds.push(id);
      }
    }
    const shots = shotsByBall(innings, pairIds);
    const wasMaiden = isMaidenOver(over.balls);

    over.balls[ballIdx] = newBall;

    // A no-ball gives the next ball a free hit, and a ball that is no longer
    // one takes it away.
    const freeHits = freeHitsAfterEdit(innings, overIdx, ballIdx);
    if (freeHits.refused) return res.status(409).json(freeHits.refused);

    // An odd run more or less puts the other batter on strike, so the balls
    // after this one are theirs.
    const { moved, creaseSwaps } = strikeAfterEdit(innings, overIdx, ballIdx, oldBall);
    if (moved.length) {
      const players = await Player.find({ _id: { $in: pairIds } }).select("name").lean();
      moveToOtherBatter(innings, moved, Object.fromEntries(players.map((p) => [String(p._id), p.name])));
    }
    if (creaseSwaps) {
      const striker = innings.onStrikeBatsman;
      const other = idOf(innings.currentBatsman1) === idOf(striker) ? innings.currentBatsman2 : innings.currentBatsman1;
      innings.onStrikeBatsman = other;
      innings.currentBatsman1 = other;
      innings.currentBatsman2 = striker;
    }

    // The over again: whether it is a maiden, and the line that sums it up. An
    // edit of the ball's text alone leaves that line as it is.
    const isMaiden = isMaidenOver(over.balls);
    if (isMaiden !== wasMaiden) {
      const overBowler = innings.bowling.find((b) => idOf(b.player) === idOf(over.bowler));
      if (overBowler) overBowler.maidens = Math.max(0, (overBowler.maidens || 0) + (isMaiden ? 1 : -1));
    }
    over.maidenOver = isMaiden;
    if (["runs", "extraRuns", "isWide", "isNoBall", "isBye", "isLegBye"].some((key) => (oldBall[key] || 0) !== (newBall[key] || 0))) {
      const overIsDone = overIdx < innings.oversHistory.length - 1
        || over.balls.filter((b) => !b.isWide && !b.isNoBall).length >= 6;
      over.summary = overIsDone ? generateOverSummary(over) : "";
    }

    innings.oversHistory.forEach(ov => {
      let legalBalls = 0;
      (ov.balls || []).forEach(b => {
        b.displayBallNumber = legalBalls + 1;
        if (!b.isWide && !b.isNoBall) legalBalls += 1;
      });
    });
    let totalLegal = 0;
    innings.oversHistory.forEach(ov => { (ov.balls || []).forEach(b => { if (!b.isWide && !b.isNoBall) totalLegal++; }); });
    innings.balls = totalLegal; innings.overs = Math.floor(totalLegal / 6);
    // The edit can change a stand's runs or balls, or move where a wicket
    // ends one: replay the stands from the edited balls.
    innings.partnerships = rebuildPartnerships(innings.oversHistory);
    layOutShots(innings, pairIds, shots);
    const totOvFloat = innings.overs + (innings.balls % 6) / 6;
    innings.runRate = totOvFloat > 0 ? (innings.runs / totOvFloat).toFixed(2) : 0;

    // Another score can finish the innings or the match, or take away a result
    // that already stands. Nothing is saved yet, so a refused edit leaves the
    // match as it was.
    const { refused, inningsEnded } = runsDelta || legalDelta
      ? settleResultAfterEdit(match, inningsIndex, figuresBefore)
      : { refused: null, inningsEnded: false };
    if (refused) return res.status(409).json(refused);
    await match.save({ validateModifiedOnly: true });

    try {
      // The edited over, and each over a ball moved in.
      await syncDeliveries(match._id, inningsIndex, innings.oversHistory.filter(
        (ov) => ov === over || Array.from(ov.balls).some((b) => moved.includes(b))
      ));
    } catch (e) { console.log("Delivery sync error (edit):", e.message); }

    await populateFullMatch(match);

    // Editing a delivery in a completed match changes the result figures, so
    // rebuild the derived tables from the edited scorecard.
    const postMatch = match.status === "completed"
      ? await runPostMatchPipeline(match._id, { reason: "ball:edited" })
      : null;

    try { const io = getIO(); io.to(`match-${matchId}`).emit('match:ballEdited', { matchId, inningsIndex, overNumber, ballNumber }); io.emit('match:updated', match); } catch (err) { console.error("Socket emit error (ballEdited):", err.message); }
    if (inningsEnded) {
      // The same news a ball that ends the innings sends.
      const endedIndex = figuresBefore.currentInnings;
      const { runs: endedRuns, wickets } = match.innings[endedIndex];
      const ended = { inningsIndex: endedIndex, runs: endedRuns, wickets };
      if (match.status === "completed") emitMatchEnd(matchId, { ...ended, result: match.result });
      else emitInningsEnd(matchId, ended);
    }
    // The scorer should look up from the screen when the strike has moved, and
    // when the edit has finished the innings.
    const strikeChanged = creaseSwaps || moved.length > 0;
    let message = "Ball updated successfully";
    if (inningsEnded) {
      message = match.status === "completed"
        ? `Ball updated. The match is over: ${match.result.description}.`
        : "Ball updated. The innings is over.";
    } else if (creaseSwaps && innings.status !== "completed") {
      message = "Ball updated. The strike has changed: check who is facing.";
    } else if (moved.length) {
      message = `Ball updated. ${moved.length} later ${moved.length === 1 ? "ball" : "balls"} moved to the other batter.`;
    }
    res.status(200).json({ match, message, strikeChanged, inningsEnded, postMatch });

    // Fire off async task to regenerate commentary for the edited ball only when
    // this match has AI commentary on and no manual summary was provided.
    if (manualSummary === undefined && matchAllowsAiCommentary(match)) {
      setImmediate(async () => {
        try {
          const m = await Match.findById(matchId).populate("innings.batting.player innings.bowling.player");
          const inn = m.innings[inningsIndex];
          const ov = inn.oversHistory.find(o => o.overNumber === overNumber);
          const b = ov.balls.find(x => x.ballNumber === ballNumber);

          const oldBatId = oldBall.batsmanOnStrike?._id || oldBall.batsmanOnStrike;
          const oldBatName = m.innings[inningsIndex].batting.find(x => x.player?._id?.toString() === oldBatId?.toString())?.player?.name || "Batsman";
          const oldBowlId = oldBall.bowler?._id || oldBall.bowler;
          const oldBowlName = m.innings[inningsIndex].bowling.find(x => x.player?._id?.toString() === oldBowlId?.toString())?.player?.name || "Bowler";

          const aiComm = await aiCommentary.regenerateEditedBallCommentary({
            overNumber, ballNumber,
            oldType: oldBall.isWide ? 'wide' : oldBall.isNoBall ? 'no_ball' : oldBall.isBye ? 'bye' : oldBall.isLegBye ? 'leg_bye' : 'normal',
            oldRuns: oldBall.runs,
            oldDirection: oldBall.shotPlacement?.position || oldBall.fieldingZone || '',
            newType: b.isWide ? 'wide' : b.isNoBall ? 'no_ball' : b.isBye ? 'bye' : b.isLegBye ? 'leg_bye' : 'normal',
            newRuns: b.runs,
            newDirection: b.shotPlacement?.position || b.fieldingZone || '',
            bowlerName: oldBowlName,
            batsmanName: oldBatName,
            isWide: b.isWide,
            isNoBall: b.isNoBall,
            isWicket: b.isWicket,
            wicketType: b.wicketType
          });

          if (aiComm && aiComm.short) {
            b.commentary = aiComm.short;
            b.vividCommentary = aiComm.vivid || "";
            await m.save({ validateModifiedOnly: true });
            try {
              const io = getIO();
              io.to(`match-${matchId}`).emit("match:ballEdited", {
                matchId, inningsIndex, overNumber, ballNumber,
                newCommentary: aiComm.short,
                newVividCommentary: aiComm.vivid
              });
              io.emit("match:updated", m);
            } catch (e) { console.error("Socket emit error (ballEdited async):", e.message); }
          }
        } catch (e) {
          console.error("Async Commentary Regen Error:", e);
        }
      });
    }

  } catch (error) {
    console.error('Edit Ball Error:', error);
    res.status(400).json({ message: error.message });
  } finally {
    releaseScoringLock(matchId);
  }
};
