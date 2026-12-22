import Delivery from '../../models/Delivery.js';
import { computeBallAccounting } from './ballAccounting.js';

// The records a ball edit has to carry along with the ball itself.

const idOf = (value) => (value ? String(value._id || value) : '');
const rowOf = (rows, playerId) => (rows || []).find((row) => idOf(row.player) === playerId);
const FIGURES = ['runs', 'balls', 'fours', 'sixes', 'dotBalls'];

function addToRow(row, figures, sign) {
  for (const key of FIGURES) row[key] = Math.max(0, (row[key] || 0) + sign * figures[key]);
  row.strikeRate = row.balls > 0 ? ((row.runs / row.balls) * 100).toFixed(2) : 0;
}

// Swaps one name for another in a saved line. The other names in it are matched
// too, so the bowler "Hassan Ali" stays when the batter "Ali" is swapped.
function renameIn(text, from, to, others) {
  if (!text || !from || !to) return text;
  const names = [from, to, ...others].filter(Boolean).sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return text.replace(new RegExp(names.join('|'), 'g'), (name) => (name === from ? to : name));
}

/**
 * Gives each ball to the batter who was at the other end: the two batters on
 * the ball, its text and their batting figures. `names` maps a player id to a
 * name.
 */
export function moveToOtherBatter(innings, balls, names) {
  for (const ball of balls) {
    const from = idOf(ball.batsmanOnStrike);
    const to = idOf(ball.batsmanNonStrike);
    const figures = computeBallAccounting(ball).batting;

    const fromRow = rowOf(innings.batting, from);
    if (!rowOf(innings.batting, to)) {
      // Not faced a ball until now, so no row yet.
      innings.batting.splice(innings.batting.indexOf(fromRow) + 1, 0, { player: to });
    }
    if (fromRow) addToRow(fromRow, figures, -1);
    addToRow(rowOf(innings.batting, to), figures, 1);

    const others = [ball.bowlerName, ball.fielderName];
    ball.commentary = renameIn(ball.commentary, names[from], names[to], others);
    ball.vividCommentary = renameIn(ball.vividCommentary, names[from], names[to], others);
    ball.batsmanName = names[to] || ball.batsmanName;
    ball.batsmanOnStrike = to;
    ball.batsmanNonStrike = from;
  }
}

// ─── Wagon wheel shots ───────────────────────────────────────────────────
// A batter's row keeps one shot for each ball they faced except wides, in the
// order they faced them. The shot does not say which ball it was, so pair them
// up before the edit and lay them out again after it.

const ballsFaced = (innings, playerId) => (innings.oversHistory || []).flatMap((over, oi) =>
  Array.from(over.balls || [])
    .map((ball, bi) => ({ key: `${oi}.${bi}`, over, ball }))
    .filter(({ ball }) => !ball.isWide && idOf(ball.batsmanOnStrike) === playerId));

/** Each ball's shot, or null when a batter's shots do not match their balls. */
export function shotsByBall(innings, playerIds) {
  const shots = new Map();
  for (const playerId of playerIds) {
    const faced = ballsFaced(innings, playerId);
    const saved = Array.from(rowOf(innings.batting, playerId)?.shots || []);
    if (faced.length !== saved.length) return null;
    faced.forEach(({ key }, i) => shots.set(key, saved[i].toObject ? saved[i].toObject() : saved[i]));
  }
  return shots;
}

export function layOutShots(innings, playerIds, shots) {
  if (!shots) return;
  for (const playerId of playerIds) {
    const row = rowOf(innings.batting, playerId);
    if (!row) continue;
    row.shots = ballsFaced(innings, playerId).map(({ key, over, ball }) => ({
      ...(shots.get(key) || { bowler: ball.bowler }),
      runs: computeBallAccounting(ball).batsmanRuns,
      over: over.overNumber,
      ball: ball.displayBallNumber || ball.ballNumber,
    }));
  }
}

// ─── Delivery records ────────────────────────────────────────────────────

/**
 * The wagon wheel reads one Delivery record for each ball. Brings those of the
 * given overs in line with their balls. An over whose records do not match its
 * balls one to one is left alone: there is no telling which is which.
 */
export async function syncDeliveries(matchId, inningsIndex, overs) {
  for (const over of overs) {
    const records = await Delivery.find({ matchId, inning: inningsIndex + 1, overNumber: over.overNumber })
      .sort({ createdAt: 1, _id: 1 }).select('_id').lean();
    const balls = Array.from(over.balls || []);
    if (!balls.length || records.length !== balls.length) continue;
    await Delivery.bulkWrite(balls.map((ball, i) => {
      const acc = computeBallAccounting(ball);
      return {
        updateOne: {
          filter: { _id: records[i]._id },
          update: {
            $set: {
              ballNumber: ball.displayBallNumber || ball.ballNumber,
              batsmanId: ball.batsmanOnStrike,
              nonStrikerId: ball.batsmanNonStrike,
              batsmanName: ball.batsmanName,
              runsOffBat: acc.batsmanRuns,
              extras: acc.extraRuns,
              extraType: ball.extraType || null,
              wicketType: ball.wicketType || null,
              isFour: acc.isLegal && !!acc.batting.fours,
              isSix: acc.isLegal && !!acc.batting.sixes,
              commentary: ball.commentary,
            },
          },
        },
      };
    }));
  }
}
