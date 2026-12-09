// Innings are played in order. A ball may go into an innings only when every
// earlier innings is finished (or it is the innings the match says is being
// played), and never into an innings once a later one has begun. Undo walks
// back in the same order: the later innings' balls come off first.
//
// QA on 8 Dec 2026 found the server taking balls for innings 2 while innings 1
// was still live, then closing the match with a result.

function hasBegun(innings) {
  if (!innings) return false;
  if (Number(innings.balls) > 0) return true;
  return (innings.oversHistory || []).some((over) => (over?.balls || []).length > 0);
}

/**
 * Returns `{ code, message }` when an innings after `inningsIndex` already has
 * balls in it, else null.
 */
export function laterInningsProblem(match, inningsIndex, { undo = false } = {}) {
  const index = Number(inningsIndex);
  const laterOffset = (match?.innings || []).slice(index + 1).findIndex(hasBegun);
  if (laterOffset === -1) return null;
  const later = index + 2 + laterOffset;
  return {
    code: "LATER_INNINGS_STARTED",
    message: undo
      ? `Innings ${later} has already started. Undo the balls of innings ${later} first.`
      : `Innings ${later} has already started, so innings ${index + 1} can no longer be scored.`,
  };
}

/**
 * Returns null when a ball may be recorded in innings `inningsIndex`, or
 * `{ code, message }` explaining why not.
 *
 * `match.currentInnings` alone is not enough: a Test declaration after the
 * second innings does not move it on. So an innings is also open when all the
 * innings before it are completed.
 */
export function inningsOrderProblem(match, inningsIndex) {
  const all = match?.innings || [];
  const index = Number(inningsIndex);
  const current = Number.isInteger(match?.currentInnings) ? match.currentInnings : 0;

  if (index !== current) {
    const unfinished = all.slice(0, index).findIndex((innings) => innings && innings.status !== "completed");
    if (unfinished !== -1) {
      return {
        code: "INNINGS_NOT_STARTED",
        message: `Innings ${index + 1} cannot start while innings ${unfinished + 1} is still being played. Finish or end innings ${unfinished + 1} first.`,
      };
    }
  }

  return laterInningsProblem(match, index);
}
