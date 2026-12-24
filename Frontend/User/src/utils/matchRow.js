import { currentInningsOf, formatOvers, idOf, inningsOfTeam, longTeamName, sameId, startedInnings } from "./matchHelpers";

// What a match looks like in a list (MatchRow) or in the match page's score
// band, in one place: Home, Matches and the match page say the same words.

/** MatchRow's status, and its badge when it is not plain "Live" / "Upcoming". */
export function matchRowStatus(match) {
  const status = String(match?.status || "");
  if (status.startsWith("innings")) return { status: "live", label: "Innings break" };
  if (status === "super_over") return { status: "live", label: "Super over" };
  // Scores level: the match waits for a super over, or for its next innings.
  if (status === "pending_tie_resolution") {
    return { status: "live", label: match.result?.resultType === "super_over" ? "Super over" : "Match tied" };
  }
  if (status === "toss_done") return { status: "live", label: "Toss done" };
  if (status === "live" || status === "in_progress") return { status: "live" };
  if (status === "completed") return { status: "result", label: "Result" };
  if (status === "abandoned") return { status: "result", label: "Abandoned" };
  return { status: "upcoming" };
}

/** The badge text of the score band: a live state always starts with "Live". */
export function matchBandLabel(match) {
  const { status, label } = matchRowStatus(match);
  if (status === "live") return label ? `Live · ${label}` : "Live";
  if (status === "result") return label;
  return "Upcoming";
}

/** True once the match is over: only then is a result line shown (a live one may carry a stale draft). */
export const isFinished = (match) => match?.status === "completed" || match?.status === "abandoned";

const scoreText = (innings) => `${innings.runs || 0}/${innings.wickets ?? 0}`;
const oversText = (innings) => {
  const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
  return overs ? `${overs} ov` : undefined;
};

/** MatchRow's team lines: a side that has not batted has no score (never 0/0). */
export function matchRowTeams(match, finished = isFinished(match)) {
  const winner = finished ? idOf(match?.result?.winner || match?.winner) : "";
  return (match?.teams || []).slice(0, 2).map((team, index) => {
    const innings = startedInnings(inningsOfTeam(match, team, index));
    return {
      name: longTeamName(team),
      logo: team?.logo,
      score: innings ? scoreText(innings) : undefined,
      overs: oversText(innings),
      won: winner ? sameId(team, winner) : undefined,
    };
  });
}

/**
 * The two sides in the match page's score band, in batting order. A super over
 * shows its own pair of innings while it is on and the match's own scores once
 * it is over (the result line names the super over); a Test shows every
 * innings. `batting` marks the side at bat now, which has a score from 0/0 on.
 */
export function matchBandRows(match) {
  const all = match?.innings || [];
  const finished = isFinished(match);
  const isTest = match?.matchType === "Test";
  const from = finished || isTest ? 0 : Math.floor((Number(match?.currentInnings) || 0) / 2) * 2;
  const shown = isTest ? all : all.slice(from, from + 2);
  const atBat = ["live", "in_progress", "super_over"].includes(match?.status) ? currentInningsOf(match) : null;
  const winner = finished ? idOf(match?.result?.winner || match?.winner) : "";

  const teams = (match?.teams || []).slice(0, 2);
  if (shown[0]?.team && sameId(shown[0].team, teams[1])) teams.reverse();
  const named = shown.some((innings) => innings?.team);

  return teams.map((team, index) => {
    const own = shown
      .filter((innings, i) => (named ? sameId(innings?.team, team) : i === index))
      .filter((innings) => innings && (innings === atBat || startedInnings(innings)));
    return {
      key: idOf(team) || String(index),
      name: longTeamName(team),
      score: own.length ? own.map(scoreText).join(" & ") : undefined,
      overs: own.length ? oversText(own[own.length - 1]) : undefined,
      batting: Boolean(atBat) && own.includes(atBat),
      won: winner ? sameId(team, winner) : undefined,
    };
  });
}
