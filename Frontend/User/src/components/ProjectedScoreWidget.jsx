import React from 'react';
import { formatOversFromBalls } from '@shared/scoring/utils/overs';

// A history entry carries only the overs completed when it was taken
// (floor(balls / 6)), so a bar can say which over it falls in, not the ball.
const projectionLabel = ({ over, projectedScore }) => {
  const done = Number(over) || 0;
  const when = done < 1 ? 'First over' : `After ${done} ${done === 1 ? 'over' : 'overs'}`;
  return `${when}: projected ${projectedScore}`;
};

const ProjectedScoreWidget = ({
  currentScore = 0,
  currentWickets = 0,
  // Legal balls in the whole innings (the engine's innings.balls).
  currentBalls = 0,
  projectedScore = 0,
  rangeLow = 0,
  rangeHigh = 0,
  projectionHistory = []
}) => {
  const oversText = formatOversFromBalls(currentBalls) || '0.0';
  const runRate = currentBalls > 0 ? ((currentScore * 6) / currentBalls).toFixed(2) : "0.00";

  return (
    <div className="bg-card rounded-3xl p-6 border border-border">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-link text-sm font-black mb-2">Projected Score</h3>
          <p className="text-muted-foreground text-sm tabular-nums">
            {currentScore}/{currentWickets} ({oversText} ov)
          </p>
        </div>
        <div className="text-right">
          <span className="text-sm text-muted-foreground">CRR</span>
          <p className="text-xl font-black text-foreground">{runRate}</p>
        </div>
      </div>

      <div className="bg-muted rounded-2xl p-4 mb-4 border border-link/30">
        <div className="text-center">
          <span className="text-sm text-muted-foreground font-black">Projected Final</span>
          <div className="text-4xl font-black text-foreground mt-1 tracking-tighter">
            {rangeLow} - {rangeHigh}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-success/10 rounded-xl p-3 border border-success/20">
          <div className="text-sm text-muted-foreground font-black">Best</div>
          <div className="text-lg font-black text-success">{rangeHigh}</div>
        </div>
        <div className="bg-link/10 rounded-xl p-3 border border-link/20">
          <div className="text-sm text-muted-foreground font-black">Likely</div>
          <div className="text-lg font-black text-link">{projectedScore}</div>
        </div>
        <div className="bg-destructive/10 rounded-xl p-3 border border-destructive/20">
          <div className="text-sm text-muted-foreground font-black">Worst</div>
          <div className="text-lg font-black text-destructive">{rangeLow}</div>
        </div>
      </div>

      {projectionHistory.length > 1 && (
        <div className="mt-4 h-16 relative">
          <div className="absolute inset-0 flex items-end justify-between gap-1 px-1">
            {projectionHistory.slice(-10).map((entry, idx) => {
              const maxScore = Math.max(...projectionHistory.map(e => e.projectedScore));
              const height = maxScore > 0 ? (entry.projectedScore / maxScore) * 100 : 0;
              return (
                <div 
                  key={idx} 
                  className="flex-1 bg-link/50 rounded-t hover:bg-link transition-all"
                  style={{ height: `${height}%` }}
                  title={projectionLabel(entry)}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectedScoreWidget;