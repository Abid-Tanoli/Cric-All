import { howOutText, normalizeWicketType } from "../../../Shared/scoring/utils/plainCommentary.js";

export const PRIMARY_TABS = [
  { id: "live", label: "Live" },
  { id: "scorecard", label: "Scorecard" },
  { id: "commentary", label: "Commentary" },
  { id: "partnerships", label: "Partnerships" },
  { id: "graphs", label: "Graphs" },
  { id: "info", label: "Info" },
];

export const MORE_TABS = [
  { id: "playing-xi", label: "Playing XI" },
  { id: "overs", label: "Overs" },
  { id: "live-stats", label: "Live Stats" },
  { id: "wagon", label: "Wagon Wheel" },
  { id: "stats", label: "Analytics" },
  { id: "summary", label: "Summary" },
];

export const TABS = [...PRIMARY_TABS, ...MORE_TABS];

export const idOf = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return String(value._id || value.id || "");
};

export const sameId = (a, b) => idOf(a) && idOf(a) === idOf(b);

export const teamName = (team) => team?.shortName || team?.name || "Team";

export const longTeamName = (team) => team?.name || team?.shortName || "Team";

export const playerName = (player, players = []) => {
  if (!player) return "Unknown";
  if (typeof player === "object" && (player.name || player.fullName)) {
    return player.name || player.fullName;
  }
  const found = players.find((candidate) => sameId(candidate, player));
  return found?.name || found?.fullName || "Unknown";
};

export const number = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const formatOvers = (balls = 0) => `${Math.floor(number(balls) / 6)}.${number(balls) % 6}`;

// Fall-of-wickets `overs` is already a printed over figure (2.1 = two overs and
// one ball), not a ball count, so print it as-is. Nothing to show means "".
export const formatOverFigure = (value) => {
  const figure = number(value);
  return figure > 0 ? figure.toFixed(1) : "";
};

export const isIllegalDelivery = (ball) => !!(ball?.isWide || ball?.isNoBall);

export const withDisplayBallNumbers = (balls = []) => {
  let legalBalls = 0;
  return balls.map((ball) => {
    const displayBall = ball?.displayBallNumber || ball?.legalBallNumber || legalBalls + 1;
    if (!isIllegalDelivery(ball)) legalBalls += 1;
    return { ...ball, displayBall };
  });
};

export const formatBowlerOvers = (bowler) => {
  if (!bowler) return "0.0";
  if (number(bowler.balls) > 0) return formatOvers(bowler.balls);
  return `${number(bowler.overs)}.0`;
};

export const strikeRate = (runs, balls) => {
  if (!balls) return "0.00";
  return ((number(runs) / number(balls)) * 100).toFixed(2);
};

export const economyRate = (runs, balls) => {
  const legalOvers = number(balls) / 6;
  if (!legalOvers) return "0.00";
  return (number(runs) / legalOvers).toFixed(2);
};

export const formatDate = (value) => {
  if (!value) return "TBC";
  try {
    return new Date(value).toLocaleDateString("en-US", {
      weekday: "short", year: "numeric", month: "short", day: "numeric",
    });
  } catch { return "Invalid Date"; }
};

export const getTeamById = (match, teamId) => {
  if (!match?.teams) return null;
  return match.teams.find((t) => sameId(t, teamId)) || null;
};

// The innings a team batted. Innings are stored in batting order, which is not
// always the order of `teams` (the side that bats first can be teams[1]). Fall
// back to the position only when the innings do not say which team batted.
export const inningsOfTeam = (match, team, index) => {
  const innings = Array.isArray(match?.innings) ? match.innings : [];
  if (!innings.some((inn) => inn?.team)) return innings[index] || null;
  return innings.find((inn) => sameId(inn?.team, team)) || null;
};

// The innings only once it has begun: a ball bowled, a run or a wicket. Matches
// carry empty innings for a side still to bat (and for both sides before the
// first ball); score lists show those as "Yet to bat", never 0/0.
export const startedInnings = (innings) =>
  innings && (Number(innings.balls) > 0 || Number(innings.runs) > 0 || Number(innings.wickets) > 0) ? innings : null;

// The team that batted an innings: the one the innings names, else the team at
// the same position for innings that do not say.
export const teamOfInnings = (match, innings, index) =>
  getTeamById(match, innings?.team) ||
  (innings?.team && typeof innings.team === "object" ? innings.team : null) ||
  match?.teams?.[index] ||
  null;

export const collectPlayers = (match) => {
  if (!match?.teams) return [];
  const all = [];
  match.teams.forEach((team) => {
    if (team?.players) {
      team.players.forEach((p) => {
        if (!all.some((existing) => sameId(existing, p))) {
          all.push(p);
        }
      });
    }
  });
  return all;
};

export const getPlayingXI = (match, teamId) => {
  if (!match?.playingXI) return [];
  const entry = match.playingXI.find((p) => sameId(p.team, teamId));
  return entry?.players || [];
};

// An innings that is over: its own status says so, or the whole match ended.
const FINISHED_INNINGS = new Set(["completed", "innings-break", "innings_break"]);
const FINISHED_MATCH = new Set(["completed", "abandoned"]);
export const inningsFinished = (match, innings) =>
  FINISHED_INNINGS.has(innings?.status) || FINISHED_MATCH.has(match?.status);

/**
 * An innings' batting rows: every batter with a stored row, then the batters
 * at the crease who have no row yet. A batter gets a row only when a ball is
 * scored to them, so the non-striker who has not faced and a new batter were
 * missing from the scorecard, listed under "Did not bat", and missing from the
 * Live tab (QA 15 Dec 2026). At the crease they are "not out 0 (0)", the way a
 * scorebook writes them.
 */
export const battingRowsWithCrease = (innings) => {
  const rows = [...(innings?.batting || [])];
  const listed = new Set(rows.map((row) => idOf(row.player)));
  [innings?.onStrikeBatsman, innings?.currentBatsman1, innings?.currentBatsman2]
    .filter(Boolean)
    .forEach((player) => {
      const id = idOf(player);
      if (!id || listed.has(id)) return;
      listed.add(id);
      rows.push({ player, runs: 0, balls: 0, fours: 0, sixes: 0, isOut: false });
    });
  return rows;
};

/**
 * The match with nobody at the crease of an innings that has not begun when the
 * pair saved there batted for the other side. Until 24 Dec 2026 the ball that
 * ended an innings wrote its batters into the next one, and a match saved at
 * its break still holds them.
 */
export const withOwnCrease = (match) => {
  const all = match?.innings || [];
  const batsForOtherSide = (innings, player) =>
    all.some((other) => other !== innings && !sameId(other?.team, innings.team) && (other?.batting || []).some((row) => sameId(row.player, player)));
  const wrong = all.map((innings) =>
    Boolean(innings) && !startedInnings(innings) &&
    [innings.onStrikeBatsman, innings.currentBatsman1, innings.currentBatsman2].some((player) => batsForOtherSide(innings, player)));
  if (!wrong.includes(true)) return match;
  return {
    ...match,
    innings: all.map((innings, index) =>
      wrong[index] ? { ...innings, onStrikeBatsman: null, currentBatsman1: null, currentBatsman2: null } : innings),
  };
};

export const currentInningsOf = (match) => {
  if (!match?.innings) return null;
  const idx = match.currentInnings;
  return match.innings[idx] || null;
};

export const statusLabel = (match) => {
  if (!match) return "";
  if (match.status === "live") return "LIVE";
  if (match.status === "completed") return "COMPLETED";
  if (match.status === "innings_break" || match.status === "innings-break") return "INNINGS BREAK";
  return (match.status || "UPCOMING").toUpperCase();
};

export const statusKey = (match) => {
  if (!match) return "default";
  if (match.status === "live") return "live";
  if (match.status === "completed") return "completed";
  if (match.status?.startsWith("innings")) return "innings_break";
  return "default";
};

export const currentInningsNumber = (match) => {
  if (!match?.innings) return 1;
  const inningsIndex = match.currentInnings ?? 0;
  return inningsIndex + 1;
};

export const countdownText = (startAt) => {
  if (!startAt) return "";
  try {
    const diff = new Date(startAt).getTime() - Date.now();
    if (diff <= 0) return "";
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (d > 0) return `Starts in ${d}d ${h}h`;
    return `Starts in ${h}h`;
  } catch { return ""; }
};

export const getMatchBanner = (match) => {
  if (!match) return "";
  const status = match.status;
  if (status === "live") return "This match is currently in progress";
  if (status === "completed") return "This match has ended";
  if (status === "innings_break") return "Innings Break";
  return "Match has not started yet";
};

// Overs as a decimal number. The two fields are the SAME quantity in different
// units (`balls` is the legal-ball count, `overs` its floor), so adding them
// double-counted every innings: a 199/4 innings saved as overs:15, balls:90 was
// treated as 30 overs and the scorecard printed RR 6.63 instead of 13.27.
// Prefer `balls` (exact, no rounding) and fall back to `overs` when it is absent.
export const overValue = (innings) => {
  if (!innings) return 0;
  const balls = number(innings.balls);
  if (balls > 0) return balls / 6;
  return number(innings.overs);
};

export const getCrr = (innings) => {
  if (!innings) return "0.00";
  const ov = overValue(innings);
  return ov > 0 ? (number(innings.runs) / ov).toFixed(2) : "0.00";
};

/**
 * The chase in `innings`, or null when there is none: the target, the runs
 * still needed, the balls left and the required rate, counted as the server
 * counts them (Backend utils/resultHelpers.js). Only the side batting second
 * chases: the engine also writes a target on the finished first innings, and
 * the second innings of a Test is not a chase.
 */
export const chaseOf = (match, innings) => {
  const target = number(innings?.target);
  const index = (match?.innings || []).indexOf(innings);
  if (target <= 0 || index % 2 !== 1 || match.matchType === "Test") return null;
  const runsNeeded = Math.max(0, target - number(innings.runs));
  const ballsLeft = Math.max(0, Math.round(number(match.totalOvers) * 6) - number(innings.balls));
  const rrr = runsNeeded > 0 && ballsLeft > 0 ? ((runsNeeded / ballsLeft) * 6).toFixed(2) : null;
  return { target, runsNeeded, ballsLeft, rrr };
};

export const getResultLine = (match) => {
  if (!match?.result?.description) return "";
  return match.result.description;
};

export const getTossLine = (match) => {
  if (!match?.tossWinner) return "";
  const winner =
    typeof match.tossWinner === "object"
      ? match.tossWinner.shortName || match.tossWinner.name
      : getTeamById(match, match.tossWinner)?.shortName ||
        getTeamById(match, match.tossWinner)?.name ||
        "Unknown";
  return `${winner} won the toss & chose to ${match.tossDecision || "bat"}`;
};

export const ballRuns = (ball) => {
  if (ball.isWide || ball.isNoBall) return 1;
  return number(ball.runs);
};

export const ballLabel = (ball) => {
  if (ball?.wicketCancelled) return "Nb";
  if (ball?.isWicket) return "W";
  if (ball?.isWide) return "Wd";
  if (ball?.isNoBall) return "Nb";
  if (ball?.runs === 0) return "\u2022";
  if (ball?.runs === 4) return "4";
  if (ball?.runs === 6) return "6";
  return String(ball?.runs || 0);
};

export const ballClass = (ball) => {
  if (ball?.wicketCancelled) return "bg-primary text-primary-foreground ring-2 ring-destructive";
  if (ball?.isWicket) return "bg-destructive text-destructive-foreground";
  if (ball?.isWide || ball?.isNoBall) return "bg-primary text-primary-foreground";
  if (ball?.runs === 6) return "bg-ball-six text-ball-six-foreground";
  if (ball?.runs === 4) return "bg-link text-link-foreground";
  if ((ball?.runs || 0) > 0) return "bg-ball-run text-ball-run-foreground";
  return "bg-border text-muted-foreground";
};

export const ballResultText = (ball) => {
  if (ball?.runText) return ball.runText;
  if (ball?.wicketCancelled) return "no ball, wicket cancelled";
  if (ball?.isWicket) return "OUT!";
  if (ball?.isWide) return "wide";
  if (ball?.isNoBall) return "no ball";
  if (ball?.runs === 0) return "no run";
  if (ball?.runs === 4) return "FOUR";
  if (ball?.runs === 6) return "SIX";
  return `${ball?.runs || 0} runs`;
};

export const labelize = (value) =>
  String(value || "")
    .replace(/_/g, "-")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const TAG_COLORS = {
  "line-length": "bg-link/10 text-link border-link/30",
  movement: "bg-link/10 text-link border-link/30 ",
  shot: "bg-success/5 text-success border-success/40",
  direction: "bg-warning-soft text-warning border-warning/40",
  default: "bg-muted text-muted-foreground border-border",
};

export const ballDataPoints = (ball) => {
  const points = [];
  const lineLen = (ball?.pitchLength || ball?.pitchZone) || ball?.pitchLine
    ? `${ball.pitchLength || ball.pitchZone || ""}${(ball.pitchLength || ball.pitchZone) && ball.pitchLine ? " \u2022 " : ""}${ball.pitchLine || ""}`
    : "";
  if (lineLen) points.push({ label: labelize(lineLen), type: "line-length" });
  if (ball?.ballMovement && ball.ballMovement !== "none")
    points.push({ label: labelize(ball.ballMovement), type: "movement" });
  const shot = ball?.shotTypeName || ball?.shotType || ball?.pitchShotType || "";
  if (shot) points.push({ label: labelize(shot), type: "shot" });
  const dir = ball?.shotDirection || ball?.fieldingZone || ball?.nearestPosition || ball?.regionName || ball?.zone || "";
  if (dir) points.push({ label: labelize(dir), type: "direction" });
  return points;
};

export const overRunsAndWickets = (over) => {
  const balls = over?.balls || [];
  const runs = balls.reduce((sum, ball) => sum + (ball.runs || 0) + (ball.isWide || ball.isNoBall ? 1 : 0), 0);
  const wickets = balls.filter(ball => ball.isWicket).length;
  return { runs, wickets };
};

// Dismissals the bowler is credited with, so the Bowler column names them.
const BOWLER_DISMISSALS = new Set(["bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket"]);

/**
 * The How Out and Bowler cells of a batting row. QA (8 Dec 2026) found only
 * the bare type ("caught") with no fielder or bowler: this gives the scorebook
 * line ("c Fielder b Bowler", "run out (Fielder)") and the bowler's name.
 * A manual scorecard's own words (`dismissalText`) win; a batter still in
 * says "not out". Names come from the row itself or from the match's players.
 */
export const dismissalParts = (dismissal, players = []) => {
  if (!dismissal) return { how: "", bowler: "" };
  if (typeof dismissal === "string") return { how: dismissal, bowler: "" };
  const nameOf = (player) => {
    if (!player) return "";
    const name = playerName(player, players);
    return name === "Unknown" ? "" : name;
  };
  const type = normalizeWicketType(dismissal.dismissalType || dismissal.wicketType || dismissal.type);
  const bowlerName = nameOf(dismissal.dismissedBy || dismissal.bowler);
  const bowler = BOWLER_DISMISSALS.has(type) ? bowlerName : "";
  if (dismissal.dismissalText) return { how: dismissal.dismissalText, bowler };
  if (dismissal.isRetiredHurt) return { how: "retired hurt", bowler: "" };
  if (dismissal.isRetired && !type) return { how: "retired out", bowler: "" };
  if (!dismissal.isOut && !type) return { how: "not out", bowler: "" };
  const how = howOutText({
    wicketType: type === "caught and bowled" ? "caught" : type,
    bowlerName,
    fielderName: type === "caught and bowled" ? bowlerName : nameOf(dismissal.fielder),
  });
  return { how, bowler };
};

export const ordinal = (n) => {
  if (!n) return "";
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

export const flattenCommentary = (match) => {
  const allBalls = [];
  if (!match?.innings) return allBalls;
  match.innings.forEach((innings) => {
    innings?.oversHistory?.forEach((over) => {
      const overNum = over.overNumber;
      let legalBalls = 0;
      (over.balls || []).forEach((ball) => {
        const displayBall = ball.displayBallNumber || ball.legalBallNumber || legalBalls + 1;
        allBalls.push({
          overNumber: overNum,
          ballNumber: displayBall,
          over: `${overNum}.${displayBall}`,
          ...ball,
        });
        if (!isIllegalDelivery(ball)) legalBalls += 1;
      });
    });
  });
  allBalls.sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
  return allBalls;
};

/** "Custom · 7 overs" for a Custom match, the type itself otherwise. */
export const matchTypeLabel = (match) =>
  match?.matchType === "Custom" && match.totalOvers ? `Custom · ${match.totalOvers} overs` : match?.matchType || "";
