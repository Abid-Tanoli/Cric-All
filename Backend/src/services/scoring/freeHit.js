import { NON_BOWLER_DISMISSALS } from './ballAccounting.js';

// Free hits, and the wickets that can fall on a no-ball, a wide or a free hit.
// The scoring engine and ball edits share these rules, so they cannot differ.

const LEGAL_BALL_DISMISSALS = new Set([
  'bowled', 'caught', 'lbw', 'runOut', 'stumped', 'hitWicket',
  'retiredOut', 'obstructingField', 'hitTwice', 'handledBall', 'timedOut',
]);

const WIDE_DISMISSALS = new Set(['runOut', 'stumped']);

/**
 * Whether the ball after this one is a free hit. A no-ball gives one; a wide
 * keeps the one it was bowled under; any other ball (byes and leg-byes too)
 * uses it up.
 */
export function freeHitAfter(ball, isFreeHit) {
  if (ball.isNoBall) return true;
  if (ball.isWide) return !!isFreeHit;
  return false;
}

/**
 * Why a batter cannot be out `wicketType` on this ball, or null when they can.
 * On a no-ball or a free hit only the dismissals that are not the bowler's
 * stand (a run-out among them); on a wide, a run-out or a stumping.
 */
export function dismissalRuleBroken(ball, wicketType, isFreeHit) {
  if (ball.isNoBall || isFreeHit) {
    if (NON_BOWLER_DISMISSALS.has(wicketType)) return null;
    return isFreeHit && !ball.isNoBall
      ? 'Free Hit - only run out/obstructing/hit twice allowed'
      : 'No Ball - only run out/obstructing/hit twice allowed';
  }
  if (ball.isWide) return WIDE_DISMISSALS.has(wicketType) ? null : 'Wide - only run out/stumped allowed';
  return LEGAL_BALL_DISMISSALS.has(wicketType) ? null : 'Not a dismissal';
}

/** The innings' balls in the order they were bowled, with where each one is. */
function ballsInOrder(innings) {
  return (innings.oversHistory || []).flatMap((over, oi) =>
    Array.from(over.balls || []).map((ball, bi) => ({ ball, oi, bi })));
}

/** Whether ball `ballIdx` of over `overIdx` was bowled as a free hit. */
export function isFreeHitBall(innings, overIdx, ballIdx) {
  const all = ballsInOrder(innings);
  const at = all.findIndex(({ oi, bi }) => oi === overIdx && bi === ballIdx);
  return at > 0 && !!all[at - 1].ball.freeHitNext;
}

/**
 * The edited ball's own wicket, as it would be bowled now. Returns a refusal
 * ({ code, message }) when the wicket could not fall on it, or null.
 */
export function editedWicketProblem(ball, wicketType, isFreeHit) {
  if (!ball.isWicket || !dismissalRuleBroken(ball, wicketType, isFreeHit)) return null;
  let what = 'This wicket cannot fall on this ball';
  if (ball.isNoBall) what = 'This wicket cannot fall on a no-ball (a run-out can)';
  else if (isFreeHit) what = 'This ball was a free hit, and this wicket cannot fall on one (a run-out can)';
  else if (ball.isWide) what = 'This wicket cannot fall on a wide (a run-out or a stumping can)';
  return { code: 'EDIT_WICKET_USE_UNDO', message: `${what}. To change it, undo back to this ball and score it again.` };
}

/**
 * After ball `ballIdx` of over `overIdx` has been edited: marks again which
 * balls give a free hit, from that ball to the end of the innings, and whether
 * the next ball to be bowled is one.
 *
 * Refuses ({ code, message }) when a later ball becomes a free hit and its
 * wicket could not fall on one: taking a wicket away is Undo's work.
 */
export function freeHitsAfterEdit(innings, overIdx, ballIdx) {
  const all = ballsInOrder(innings);
  const at = all.findIndex(({ oi, bi }) => oi === overIdx && bi === ballIdx);
  if (at < 0) return { refused: null };
  let isFreeHit = at > 0 && !!all[at - 1].ball.freeHitNext;
  let wasFreeHit = isFreeHit;
  const marks = [];
  for (const { ball } of all.slice(at)) {
    const becomesOne = isFreeHit && !wasFreeHit;
    if (becomesOne && ball.isWicket && dismissalRuleBroken(ball, ball.wicketType, true)) {
      return {
        refused: {
          code: 'EDIT_WICKET_USE_UNDO',
          message: 'A later ball would become a free hit, and its wicket cannot fall on one (a run-out can). To change this ball, undo back to it and score it again.',
        },
      };
    }
    wasFreeHit = !!ball.freeHitNext;
    isFreeHit = freeHitAfter(ball, isFreeHit);
    marks.push([ball, isFreeHit]);
  }
  for (const [ball, next] of marks) ball.freeHitNext = next;
  innings.isFreeHit = isFreeHit;
  return { refused: null };
}
