import { ScoringEngine } from './ScoringEngine.js';
import { buildMatchResult, chaseLead, computeChaseState } from '../../utils/resultHelpers.js';

// What an edited ball does to the innings and to the match result.
//
// An edit can finish an innings (the chase reaches its target, a wide becomes
// the last legal ball). It then ends there by the engine's rules, as if the
// ball had been scored that way.
//
// It can also take away a result that already stands: the winning four edited
// to a dot. That is refused, because rankings, career figures and the points
// table were built on the result; Undo opens the match again first
// (Abid, 21 Dec 2026).

const RESULT_STANDS = new Set(['completed', 'pending_tie_resolution']);

const refusal = (message) => ({ refused: { code: 'EDIT_RESULT_USE_UNDO', message }, inningsEnded: false });

/** The figures a result hangs on. Taken before the edit, and again after it. */
export function resultFigures(match) {
  return {
    matchType: match.matchType,
    totalOvers: match.totalOvers,
    playersPerSide: match.playersPerSide,
    status: match.status,
    currentInnings: match.currentInnings,
    innings: match.innings.map(({ team, status, runs, wickets, balls, target }) => ({
      team, status, runs: runs || 0, wickets: wickets || 0, balls: balls || 0, target: target || 0,
    })),
  };
}

// Who is ahead between the two innings that start at `firstIdx`: 1 the side
// batting second, -1 the side batting first, 0 level.
const ahead = ({ innings }, firstIdx) => Math.sign(chaseLead(innings[firstIdx], innings[firstIdx + 1]));

const resultOf = (figures) => buildMatchResult({
  innings1: figures.innings[0],
  innings2: figures.innings[1],
  match: figures,
  maxWickets: new ScoringEngine(figures).format.maxWickets,
});

/**
 * Settles the match after an edit that changed the runs or the legal balls of
 * innings `inningsIndex`. `match` holds the edited innings, not saved yet;
 * `before` is its `resultFigures` from before the edit.
 *
 * Returns `refused` ({ code, message }) when the edit may not be saved, and
 * whether it ended the innings being played.
 */
export function settleResultAfterEdit(match, inningsIndex, before) {
  const was = before.innings[inningsIndex];
  const innings = match.innings[inningsIndex];
  // Innings come in pairs: the match itself, then each super over.
  const firstIdx = inningsIndex - (inningsIndex % 2);

  // The target is one more than the first innings made, unless the match was
  // shortened and it was set to something else.
  if (inningsIndex === firstIdx) {
    for (const inn of [innings, match.innings[inningsIndex + 1]]) {
      if (inn?.target === was.runs + 1) inn.target = innings.runs + 1;
    }
  }
  const after = resultFigures(match);

  const isOver = (figures) => new ScoringEngine(figures).isInningsOver(inningsIndex);
  if (was.status === 'completed' && after.innings[inningsIndex].balls !== was.balls && isOver(before) && !isOver(after)) {
    return refusal('This innings is over, and this edit would change how many balls it had. Undo its last ball first, then correct the score.');
  }

  const isDecided = !!before.innings[firstIdx + 1]
    && (before.innings.length > firstIdx + 2 || RESULT_STANDS.has(before.status));
  if (isDecided) {
    // A super over is six balls and its margin is kept in two places, so any
    // other score there goes through Undo.
    if (firstIdx > 0 || ahead(before, firstIdx) !== ahead(after, firstIdx)) {
      return refusal('The match is over, and this edit would change its result. Undo the last ball to open the match again, then correct the score.');
    }
    const [old, fresh] = [resultOf(before), resultOf(after)];
    if (match.result?.margin === old.margin && match.result?.description === old.description) {
      match.result.margin = fresh.margin;
      match.result.description = fresh.description;
    }
  }

  const chase = match.innings[1];
  if (chase?.target && chase.status !== 'upcoming') {
    chase.requiredRunRate = computeChaseState(match, chase).requiredRunRate;
  }

  // The innings being played: the edited one, or the chase whose target the
  // edit has moved. A super over's innings are ended by the scorer.
  const playing = match.currentInnings;
  if (match.status !== 'live' || playing > 1 || match.innings[playing]?.status !== 'live') {
    return { refused: null, inningsEnded: false };
  }
  const engine = new ScoringEngine(after);
  if (!engine.endInningsIfOver(playing)) return { refused: null, inningsEnded: false };
  engine.match.innings.forEach(({ status, target }, i) => {
    match.innings[i].status = status;
    match.innings[i].target = target;
  });
  match.status = engine.match.status;
  match.currentInnings = engine.match.currentInnings;
  if (engine.match.result) match.result = engine.match.result;
  return { refused: null, inningsEnded: true };
}
