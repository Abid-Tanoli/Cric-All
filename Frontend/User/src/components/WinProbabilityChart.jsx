import React from 'react';

const WinProbabilityChart = ({ winProbHistory = [], currentBattingProb = 50, currentBowlingProb = 50, battingTeamName = "Batting", bowlingTeamName = "Bowling" }) => {
  const chartData = winProbHistory.map((entry, idx) => ({
    over: entry.over || idx + 1,
    batting: entry.battingTeamProb,
    bowling: entry.bowlingTeamProb
  }));

  const latestEntry = chartData[chartData.length - 1];
  const currentOver = latestEntry?.over || 0;

  return (
    <div className="bg-card rounded-xl p-6 border border-border">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-link text-sm font-bold">Win Probability</h3>
        <span className="text-sm text-muted-foreground">Over {currentOver}</span>
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-16 text-sm text-muted-foreground font-medium">{battingTeamName}</div>
          <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-chart-1 transition-all duration-500"
              style={{ width: `${currentBattingProb}%` }}
            />
          </div>
          <div className="w-10 text-right text-sm font-bold tabular-nums text-foreground">{currentBattingProb}%</div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-16 text-sm text-muted-foreground font-medium">{bowlingTeamName}</div>
          <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-chart-2 transition-all duration-500"
              style={{ width: `${currentBowlingProb}%` }}
            />
          </div>
          <div className="w-10 text-right text-sm font-bold tabular-nums text-foreground">{currentBowlingProb}%</div>
        </div>
      </div>

      {chartData.length > 1 && (
        <div className="h-24 relative mt-4">
          <div className="absolute inset-0 flex items-end justify-between gap-1 px-2">
            {chartData.slice(-10).map((entry, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                <div 
                  className="w-full bg-muted rounded-t transition-all hover:bg-accent"
                  style={{ height: `${entry.batting}%` }}
                />
                <span className="text-sm text-muted-foreground">{entry.over}</span>
              </div>
            ))}
          </div>
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-border border-l border-dashed" />
        </div>
      )}
    </div>
  );
};

export default WinProbabilityChart;