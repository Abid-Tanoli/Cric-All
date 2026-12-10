import { longTeamName, formatOvers, number } from "../utils/matchHelpers";

export default function ScoreSummary({ innings, battingTeam, bowlingTeam, crr, rrr, target, totalOvers, partnership }) {
  const required = target ? Math.max(target - number(innings?.runs), 0) : 0;
  const remainingBalls = target ? Math.max(number(totalOvers) * 6 - number(innings?.balls), 0) : 0;

  return (
    <div className="@container pb-1 sm:pb-2">
      <div className="flex flex-wrap items-end justify-between gap-2 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm sm:text-sm font-bold capitalize text-destructive">
            <span className="h-1.5 w-1.5 rounded-full bg-destructive" />
            Live
          </div>
          <h2 className="mt-2 text-lg sm:text-2xl font-bold break-words">{longTeamName(battingTeam)}</h2>
          <p className="text-sm sm:text-sm text-muted-foreground">Batting against {longTeamName(bowlingTeam)}</p>
          {target > 0 && (
            <p className="mt-2 text-sm sm:text-base font-semibold text-foreground">
              Need {required} runs from {remainingBalls} balls.
            </p>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="font-display text-score font-bold tabular-nums text-foreground">{number(innings?.runs)}/{number(innings?.wickets)}</div>
          <div className="text-sm sm:text-sm font-bold text-muted-foreground">
            ({formatOvers(innings?.balls)}/{totalOvers || 0} ov{target > 0 ? `, T:${target}` : ""})
          </div>
        </div>
      </div>
      <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm sm:text-sm text-muted-foreground">
        <span>CRR: <strong className="text-foreground">{crr}</strong></span>
        {rrr && <span>RRR: <strong className="text-foreground">{rrr}</strong></span>}
        <span>Part: <strong className="text-foreground">{number(partnership?.runs)} ({number(partnership?.balls)}b)</strong></span>
      </div>
    </div>
  );
}
