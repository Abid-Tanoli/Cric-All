import { cn } from "@shared/ui/shadcn";
import { longTeamName, formatOvers, number } from "../utils/matchHelpers";
import { matchBandLabel, matchRowStatus } from "../utils/matchRow";

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "Batting against X" only while they are batting. */
function sideText(match, bowlingTeam) {
  const against = longTeamName(bowlingTeam);
  const { status, label } = matchRowStatus(match);
  if (label === "Innings break") return `Batting next, against ${against}`;
  return status === "live" && label !== "Toss done" ? `Batting against ${against}` : `Against ${against}`;
}

// The Live tab's score. A finished match has no Live tab; this follows the
// match status, so an innings break or a match still to start says so.
export default function ScoreSummary({ match, innings, battingTeam, bowlingTeam, crr, chase, totalOvers, partnership }) {
  const live = matchRowStatus(match).status === "live";

  return (
    <div className="@container pb-1 sm:pb-2">
      <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className={cn("flex items-center gap-1.5 text-sm font-bold", live ? "text-destructive" : "text-muted-foreground")}>
            {live && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-destructive" />}
            {matchBandLabel(match)}
          </div>
          <h2 className="mt-2 text-lg sm:text-2xl font-bold break-words">{longTeamName(battingTeam)}</h2>
          <p className="text-sm sm:text-sm text-muted-foreground">{sideText(match, bowlingTeam)}</p>
          {chase?.rrr && (
            <p className="mt-2 text-sm sm:text-base font-semibold text-foreground">
              Need {count(chase.runsNeeded, "run")} from {count(chase.ballsLeft, "ball")}.
            </p>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="font-display text-score font-bold tabular-nums text-foreground">{number(innings?.runs)}/{number(innings?.wickets)}</div>
          <div className="text-sm sm:text-sm font-bold text-muted-foreground">
            ({formatOvers(innings?.balls)}/{totalOvers || 0} ov{chase ? `, target ${chase.target}` : ""})
          </div>
        </div>
      </div>
      <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm sm:text-sm text-muted-foreground">
        <span>CRR: <strong className="text-foreground">{crr}</strong></span>
        {chase?.rrr && <span>RRR: <strong className="text-foreground">{chase.rrr}</strong></span>}
        <span>Part: <strong className="text-foreground">{number(partnership?.runs)} ({number(partnership?.balls)}b)</strong></span>
      </div>
    </div>
  );
}
