// Pure helpers for the one-tap scoring screen (Brief 4).
// Nothing here talks to the server or knows scoring rules: simple adding for
// the optimistic score, words for the last-ball bar, and the 250 ms tap guard.

export const TAP_GUARD_MS = 250;

/**
 * One ball per tap. A second tap inside 250 ms of an accepted tap is ignored,
 * even when the first answer already came back. A failed send resets the guard
 * so the scorer can tap the same ball again and reuse its clientBallId.
 */
export function createTapGuard(now = () => Date.now(), gapMs = TAP_GUARD_MS) {
  let lastAt = -Infinity;
  return {
    accept() {
      const at = now();
      if (at - lastAt < gapMs) return false;
      lastAt = at;
      return true;
    },
    reset() {
      lastAt = -Infinity;
    },
  };
}

/** The score as simple adding: runs + the extra run, and one legal ball. */
export function optimisticScore(innings, { runs = 0, extra = null } = {}) {
  const illegal = extra === 'WIDE' || extra === 'NO BALL';
  const extraRuns = illegal ? 1 : 0;
  return {
    runs: (Number(innings?.runs) || 0) + (Number(runs) || 0) + extraRuns,
    balls: (Number(innings?.balls) || 0) + (illegal ? 0 : 1),
  };
}

export const EXTRA_LABELS = {
  WIDE: 'Wide',
  'NO BALL': 'No ball',
  BYE: 'Bye',
  'LEG BYE': 'Leg bye',
};

export const EXTRA_CHOICES = {
  WIDE: [0, 1, 2, 3, 4],
  // No-ball with byes cannot be recorded separately today (Brief 4), so the
  // sheet asks only for runs off the bat.
  'NO BALL': [0, 1, 2, 3, 4, 6],
  BYE: [1, 2, 3, 4],
  'LEG BYE': [1, 2, 3, 4],
};

export function playerName(players = [], ref) {
  if (ref && typeof ref === 'object' && ref.name) return ref.name;
  const id = ref?._id || ref;
  if (!id) return '';
  const found = players.find((player) => String(player?._id || player) === String(id));
  return found?.name || '';
}

/** Words for a ball without the batter's name, e.g. FOUR, Wide +1, 2 byes. */
export function ballWords(ball) {
  if (!ball) return '';
  if (ball.isWicket) return 'OUT';
  const runs = Number(ball.runs) || 0;
  if (ball.isWide) return runs ? `Wide +${runs}` : 'Wide';
  if (ball.isNoBall) return runs ? `No ball +${runs}` : 'No ball';
  if (ball.isBye) return `${runs} ${runs === 1 ? 'bye' : 'byes'}`;
  if (ball.isLegBye) return `${runs} leg ${runs === 1 ? 'bye' : 'byes'}`;
  if (runs === 4) return 'FOUR';
  if (runs === 6) return 'SIX';
  if (runs === 0) return 'Dot';
  return `${runs} ${runs === 1 ? 'run' : 'runs'}`;
}

/** "Ali: FOUR" for the last-ball bar. */
export function lastBallText(ball, battingXI = []) {
  if (!ball) return '';
  const strikerRef = ball.batsmanOnStrike ?? ball.batsmanOnStrikeId ?? ball.strikerId ?? ball.batsman;
  const name = playerName(battingXI, strikerRef) || 'Batter';
  return `${name}: ${ballWords(ball)}`;
}

/** Short accessible words for a "This over" mark. */
export function ballAriaLabel(ball) {
  if (!ball) return '';
  if (ball.isWicket) return ball.wicketType ? `Wicket, ${ball.wicketType}` : 'Wicket';
  return ballWords(ball);
}

/** The marks in "This over": short text, tone key and full spoken label. */
export function thisOverMarks(balls = []) {
  return (balls || []).map((ball, index) => {
    const runs = Number(ball.runs) || 0;
    let text;
    if (ball.isWicket) text = 'W';
    else if (ball.isWide) text = `${runs}wd`;
    else if (ball.isNoBall) text = `${runs}nb`;
    else if (ball.isBye) text = `${runs}b`;
    else if (ball.isLegBye) text = `${runs}lb`;
    else text = runs === 0 ? '\u2022' : String(runs);

    let tone = 'run';
    if (ball.isWicket) tone = 'wicket';
    else if (ball.isWide || ball.isNoBall || ball.isBye || ball.isLegBye) tone = 'extra';
    else if (runs === 6) tone = 'six';
    else if (runs === 4) tone = 'four';
    else if (runs === 0) tone = 'dot';

    return {
      key: ball._id || `${index}-${text}`,
      text,
      tone,
      label: ballAriaLabel(ball),
    };
  });
}

export const OVER_MARK_TONES = {
  wicket: 'bg-ball-wicket text-ball-wicket-foreground',
  six: 'bg-ball-six text-ball-six-foreground',
  four: 'bg-ball-four text-ball-four-foreground',
  extra: 'bg-ball-extra text-ball-extra-foreground',
  dot: 'bg-ball-dot text-ball-dot-foreground',
  run: 'bg-ball-run text-ball-run-foreground border border-border',
};
