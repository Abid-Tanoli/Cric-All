import React from "react";
import { cn } from "@shared/ui/shadcn";
import { formatOvers, getResultLine, getTeamById, number, teamName } from "../utils/matchHelpers";

// Brand refresh step 3.6: once the match hero has scrolled away, a slim score
// row hangs under the match tabs so the score never leaves the screen. It
// repeats what the hero says, so screen readers skip it (aria-hidden).

const IN_PLAY = new Set(["live", "in_progress", "innings_break", "innings-break", "super_over"]);

/**
 * @param {object}  props.match           the match
 * @param {object}  props.currentInnings  the innings in play (bold)
 * @param {number}  props.target          chase target, as the hero shows it
 * @param {string}  props.rrr             required run rate, as the hero shows it
 */
export default function MatchMiniScore({ match, currentInnings, target, rrr, className }) {
  if (!match) return null;
  // The last two innings: both sides in a limited-overs match.
  const shown = (match.innings || []).slice(-2);
  const live = IN_PLAY.has(match.status);
  const result = getResultLine(match);

  let aside = null;
  if (live && target > 0) aside = `Target ${target}${rrr ? ` · RRR ${rrr}` : ""}`;
  else if (result) aside = result;

  return (
    <div
      aria-hidden="true"
      data-testid="mini-scoreboard"
      className={cn(
        "border-b border-border bg-card/95 text-card-foreground backdrop-blur supports-[backdrop-filter]:bg-card/90",
        className,
      )}
    >
      <div className="page-container flex h-11 items-center gap-3 overflow-hidden whitespace-nowrap text-sm">
        {live && <span className="shrink-0 rounded-full bg-live px-2 py-0.5 font-bold text-live-foreground">Live</span>}
        {shown.length === 0 ? (
          <span className="min-w-0 truncate font-semibold">
            {teamName(match.teams?.[0])} vs {teamName(match.teams?.[1])}
          </span>
        ) : (
          shown.map((inn, i) => (
            <span
              key={inn?._id || i}
              className={cn(
                "flex min-w-0 items-baseline gap-1.5",
                inn === currentInnings ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <span className="truncate font-semibold">{teamName(getTeamById(match, inn?.team))}</span>
              <span className="font-display text-lg font-bold tabular-nums">
                {number(inn?.runs)}/{number(inn?.wickets)}
              </span>
              <span className="tabular-nums">({formatOvers(inn?.balls)})</span>
            </span>
          ))
        )}
        {aside && <span className="ml-auto hidden min-w-0 truncate tabular-nums text-muted-foreground sm:inline">{aside}</span>}
      </div>
    </div>
  );
}
