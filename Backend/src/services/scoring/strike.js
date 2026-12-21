// Who is on strike for the next ball, and what an edited ball changes there.
// The scoring engine and ball edits share these rules, so they cannot differ.

// Dismissals where the batters may have crossed before the wicket fell, so the
// scorer can tell us which end the surviving batter finished at.
export const CROSSING_DISMISSALS = new Set(['runOut', 'obstructingField']);

// Dismissals only the batter on strike can have.
export const STRIKER_ONLY_DISMISSALS = new Set([
  'bowled', 'caught', 'lbw', 'stumped', 'hitWicket', 'hitTwice'
]);

const idOf = (value) => (value ? String(value._id || value) : '');

/** An odd number of completed runs puts the other batter on strike. */
export function runsSwapStrike(ball = {}) {
  // Only runs the batters ran count: the 1 for a wide or a no-ball itself does
  // not take them to the other end.
  let ran = ball.batsmanRuns ?? ball.runs ?? 0;
  if (ball.isWide) ran = (ball.extraRuns || 0) - 1;
  else if (!ball.isNoBall) ran += ball.extraRuns || 0;
  return ran > 0 && ran % 2 === 1;
}

const sixBowled = (balls) => balls.filter((b) => !b.isWide && !b.isNoBall).length >= 6;

// The batters the next ball should show after this one: [striker, non-striker].
// The batter coming in after a wicket is not known from the ball, so that place
// is null. `eitherWay` is set after a run-out: the scorer said which end the
// batters finished at, and the saved ball does not keep that.
function battersAfter(ball, overEnds) {
  let pair = [idOf(ball.batsmanOnStrike), idOf(ball.batsmanNonStrike)];
  if (runsSwapStrike(ball) !== overEnds) pair.reverse();
  if (ball.isWicket) {
    const out = idOf(ball.dismissedPlayer) || idOf(ball.batsmanOnStrike);
    pair = pair.map((id) => (id === out ? null : id));
  }
  return { pair, eitherWay: !!ball.isWicket && pair.includes(null) && !STRIKER_ONLY_DISMISSALS.has(ball.wicketType) };
}

function isExpected({ pair, eitherWay }, striker, nonStriker) {
  const now = [idOf(striker), idOf(nonStriker)];
  if (!now[0] || !now[1]) return false;
  const fits = (ids) => pair.every((id, i) => id === null || id === ids[i]);
  return fits(now) || (eitherWay && fits([now[1], now[0]]));
}

/**
 * What an edit of one ball does to the strike of the balls after it.
 *
 * A run more or less, or an over that is now complete (or no longer is), puts
 * the other batter on strike for the next ball, and so on for every ball after
 * it. It stops where the scorer said who was where: at the next wicket (an edit
 * never changes who was out) and where the batters were set by hand.
 *
 * `innings` already holds the edited ball; `oldBall` is the ball before it.
 * Returns the balls the other batter faced (still unchanged) and whether the
 * batters at the crease now swap too.
 */
export function strikeAfterEdit(innings, overIdx, ballIdx, oldBall) {
  const overs = innings.oversHistory;
  const lastIdx = overs.length - 1;
  // An over with another one after it did end, whatever an edit makes its count.
  const isOver = (oi, balls) => oi < lastIdx || sixBowled(balls);
  const deliveries = [];
  for (let oi = overIdx; oi <= lastIdx; oi += 1) {
    const balls = Array.from(overs[oi].balls || []);
    const ballsBefore = oi === overIdx ? balls.map((b, bi) => (bi === ballIdx ? oldBall : b)) : balls;
    for (let bi = oi === overIdx ? ballIdx : 0; bi < balls.length; bi += 1) {
      const isLast = bi === balls.length - 1;
      deliveries.push({
        ball: balls[bi],
        before: ballsBefore[bi],
        overEnds: isLast && isOver(oi, balls),
        overEnded: isLast && isOver(oi, ballsBefore),
      });
    }
  }

  const [edited, ...later] = deliveries;
  let swapped = runsSwapStrike(edited.before) !== runsSwapStrike(edited.ball);
  if (edited.overEnds !== edited.overEnded) swapped = !swapped;
  let expected = battersAfter(edited.before, edited.overEnded);
  const moved = [];
  for (const { ball, overEnds, overEnded } of later) {
    if (!isExpected(expected, ball.batsmanOnStrike, ball.batsmanNonStrike)) return { moved, creaseSwaps: false };
    if (swapped) {
      if (ball.isWicket) return { moved, creaseSwaps: false };
      moved.push(ball);
    }
    if (overEnds !== overEnded) swapped = !swapped;
    expected = battersAfter(ball, overEnded);
  }

  const striker = innings.onStrikeBatsman;
  const nonStriker = idOf(innings.currentBatsman1) === idOf(striker) ? innings.currentBatsman2 : innings.currentBatsman1;
  return { moved, creaseSwaps: swapped && isExpected(expected, striker, nonStriker) };
}
