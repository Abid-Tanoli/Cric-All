import { number, idOf, playerName, sameId, teamName, getTeamById, overRunsAndWickets, formatBowlerOvers, economyRate, currentInningsOf } from "../utils/matchHelpers";
import MetricSmall from "./MetricSmall";
import MiniWagonWheel from "./MiniWagonWheel";
import { currentPartnershipOf } from "@shared/scoring/utils/partnership";

export default function ScoreBreakdown({ match }) {
  const innings = match?.innings || [];
  const current = currentInningsOf(match);
  const currentPartnership = currentPartnershipOf(current);
  const currentBatters = [current?.currentBatsman1, current?.currentBatsman2]
    .map((player) => (current?.batting || []).find((row) => sameId(row.player, player)))
    .filter(Boolean);
  const currentBowler = (current?.bowling || []).find((row) => sameId(row.player, current?.currentBowler));
  const phases = [
    { label: "Power Play", start: 0, end: 6 },
    { label: "Middle Overs", start: 6, end: Math.max(number(match?.totalOvers) - 5, 6) },
    { label: "Final Overs", start: Math.max(number(match?.totalOvers) - 5, 0), end: number(match?.totalOvers) || 20 },
  ];

  const phaseScore = (inn, phase) => {
    const overs = inn?.oversHistory || [];
    const selected = overs.filter((over) => number(over.overNumber) >= phase.start && number(over.overNumber) < phase.end);
    if (!selected.length) return "-";
    const runs = selected.reduce((sum, over) => sum + overRunsAndWickets(over).runs, 0);
    const wickets = selected.reduce((sum, over) => sum + overRunsAndWickets(over).wickets, 0);
    return `${runs}/${wickets}`;
  };

  return (
    <div className="bg-card pt-3 sm:pt-4">
      <h3 className="text-base sm:text-lg font-bold text-foreground">Scoring Breakdown</h3>
      <div className="mt-3 sm:mt-4 overflow-hidden rounded-lg border border-border">
        <div className="grid grid-cols-[1fr_repeat(2,minmax(70px,1fr))] bg-background px-2 sm:px-3 py-1.5 sm:py-2 text-sm sm:text-sm font-bold text-foreground">
          <span>Phase</span>
          {innings.slice(0, 2).map((inn, index) => (
            <span key={inn?._id || index} className="text-right">{teamName(getTeamById(match, inn?.team))}</span>
          ))}
        </div>
        <div className="divide-y divide-border">
          {phases.map((phase) => (
            <div key={phase.label} className="grid grid-cols-[1fr_repeat(2,minmax(60px,1fr))] px-2 sm:px-3 py-2 sm:py-3 text-sm sm:text-sm">
              <span className="font-semibold text-foreground">{phase.label}</span>
              {innings.slice(0, 2).map((inn, index) => (
                <span key={`${phase.label}-${inn?._id || index}`} className="text-right font-bold tabular-nums text-foreground">
                  {phaseScore(inn, phase)}
                </span>
              ))}
              {innings.length < 2 && <span className="text-right font-bold text-muted-foreground">-</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 sm:mt-4 grid gap-2 sm:gap-3">
        <div className="rounded-lg border border-border bg-background p-2 sm:p-3">
          <div className="text-sm sm:text-sm font-bold text-muted-foreground">Current Partnership</div>
          <div className="mt-0.5 sm:mt-1 text-lg sm:text-xl font-bold text-foreground">
            {number(currentPartnership?.runs)} <span className="text-sm font-bold text-muted-foreground">runs</span>
          </div>
          <p className="text-sm sm:text-sm font-semibold text-muted-foreground">
            {number(currentPartnership?.balls)} balls · RR {currentPartnership?.balls ? ((number(currentPartnership.runs) / number(currentPartnership.balls)) * 6).toFixed(2) : "0.00"}
          </p>
        </div>
        {currentBatters.length > 0 && (
          <div className="grid gap-2 sm:gap-3 sm:grid-cols-2">
            {currentBatters.map((row) => (
              <div key={idOf(row.player)} className="rounded-lg border border-border bg-card p-2 sm:p-3">
                <div className="text-sm sm:text-sm font-bold capitalize text-muted-foreground">{playerName(row.player)}</div>
                <MiniWagonWheel shots={row.shots || []} />
              </div>
            ))}
          </div>
        )}
        <div className="rounded-lg border border-border bg-card p-2 sm:p-3">
          <div className="text-sm sm:text-sm font-bold text-muted-foreground">Current Bowler Stats</div>
          {currentBowler ? (
            <div className="mt-1.5 sm:mt-2 grid grid-cols-5 gap-1 sm:gap-2 text-center text-sm sm:text-sm">
              <MetricSmall label="O" value={formatBowlerOvers(currentBowler)} />
              <MetricSmall label="M" value={number(currentBowler.maidens)} />
              <MetricSmall label="R" value={number(currentBowler.runs)} />
              <MetricSmall label="W" value={number(currentBowler.wickets)} />
              <MetricSmall label="Econ" value={currentBowler.economy || economyRate(currentBowler.runs, currentBowler.balls)} />
            </div>
          ) : (
            <p className="mt-1.5 sm:mt-2 text-sm sm:text-sm text-muted-foreground">Bowler will appear after scoring starts.</p>
          )}
        </div>
      </div>
    </div>
  );
}
