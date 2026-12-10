import { formatOvers, idOf, inningsOfTeam, longTeamName, sameId, startedInnings } from "./matchHelpers";

// What a match looks like in a list (MatchRow) or in the match page's score
// band, in one place: Home, Matches and the match page say the same words.

/** MatchRow's status, and its badge when it is not plain "Live" / "Upcoming". */
export function matchRowStatus(match) {
  const status = String(match?.status || "");
  if (status.startsWith("innings")) return { status: "live", label: "Innings break" };
  if (status === "super_over") return { status: "live", label: "Super over" };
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

/** MatchRow's team lines: a side that has not batted has no score (never 0/0). */
export function matchRowTeams(match, finished = isFinished(match)) {
  const winner = finished ? idOf(match?.result?.winner || match?.winner) : "";
  return (match?.teams || []).slice(0, 2).map((team, index) => {
    const innings = startedInnings(inningsOfTeam(match, team, index));
    const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
    return {
      name: longTeamName(team),
      logo: team?.logo,
      score: innings ? `${innings.runs || 0}/${innings.wickets ?? 0}` : undefined,
      overs: overs ? `${overs} ov` : undefined,
      won: winner ? sameId(team, winner) : undefined,
    };
  });
}
