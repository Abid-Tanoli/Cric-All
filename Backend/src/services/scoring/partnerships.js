import { computeBallAccounting } from './ballAccounting.js';

// One stand per wicket. The ball that takes a wicket counts in the stand it
// ends (its runs, and its ball when legal), and the next pair's stand opens on
// the next delivery they face, with that delivery's two batters.
//
// Before 16 Dec 2026 the wicket closed the stand first and the partnership
// step then opened a new stand for the wicket ball's own batters, one of them
// the batter just out: the ended stand lost its last ball and the next pair's
// runs went into the out batter's stand (QA 8 Dec 2026).
//
// `ball` may be an engine ball record or a saved oversHistory ball;
// computeBallAccounting reads either. `wicketsBefore` is the innings' wicket
// count before this ball.
export function addBallToPartnerships(partnerships, ball, wicketsBefore) {
  let p = partnerships[partnerships.length - 1];
  if (!p || p.endedAt) {
    p = {
      runs: 0,
      balls: 0,
      batsman1: ball.batsmanOnStrike ?? null,
      batsman2: ball.batsmanNonStrike ?? null,
      startedAt: wicketsBefore + 1,
      endedAt: null,
      endedBy: null,
    };
    partnerships.push(p);
  }
  const acc = computeBallAccounting(ball);
  p.runs = (p.runs || 0) + acc.totalRuns;
  if (acc.isLegal) p.balls = (p.balls || 0) + 1;
  if (acc.isWicket) {
    p.endedAt = wicketsBefore + 1;
    p.endedBy = ball.dismissedPlayer ?? null;
  }
  return p;
}

// The stands of an innings, replayed from its balls in order. Undo and ball
// edits use this, so they can never disagree with the live scoring path.
export function rebuildPartnerships(oversHistory = []) {
  const partnerships = [];
  let wickets = 0;
  for (const over of oversHistory || []) {
    for (const ball of over?.balls || []) {
      addBallToPartnerships(partnerships, ball, wickets);
      if (ball.isWicket) wickets += 1;
    }
  }
  return partnerships;
}
