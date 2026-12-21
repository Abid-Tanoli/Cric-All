import React from 'react';

const BoundariesTracker = ({ inning1 = {}, inning2 = {}, total = {} }) => {
  const formatPercent = (boundaryRuns, totalRuns) => {
    if (!totalRuns) return '0%';
    return `${((boundaryRuns / totalRuns) * 100).toFixed(1)}%`;
  };

  return (
    <div className="bg-card rounded-3xl p-6 border border-border">
      <h3 className="text-link text-sm font-black mb-4">Match Boundaries</h3>
      
      <div className="space-y-4">
        {/* 1st Innings */}
        <div className="p-4 bg-muted rounded-2xl">
          <div className="text-sm text-muted-foreground font-black mb-3">1st Innings</div>
          
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">Fours</span>
                <span className="text-link font-medium">{inning1.fours || 0}</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-link" style={{ width: `${Math.min(100, (inning1.fours || 0) * 8)}%` }} />
              </div>
            </div>
            
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">Sixes</span>
                <span className="text-ball-six-text font-medium">{inning1.sixes || 0}</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-ball-six" style={{ width: `${Math.min(100, (inning1.sixes || 0) * 20)}%` }} />
              </div>
            </div>
            
            <div className="pt-2 border-t border-border">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Boundary Runs</span>
                <span className="text-foreground font-medium">
                  {inning1.boundaryRuns || 0} / {inning1.totalRuns || 0} ({formatPercent(inning1.boundaryRuns, inning1.totalRuns)})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 2nd Innings */}
        {inning2.totalRuns > 0 && (
          <div className="p-4 bg-muted rounded-2xl">
            <div className="text-sm text-muted-foreground font-black mb-3">2nd Innings</div>
            
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Fours</span>
                  <span className="text-link font-medium">{inning2.fours || 0}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-link" style={{ width: `${Math.min(100, (inning2.fours || 0) * 8)}%` }} />
                </div>
              </div>
              
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-muted-foreground">Sixes</span>
                  <span className="text-ball-six-text font-medium">{inning2.sixes || 0}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-ball-six" style={{ width: `${Math.min(100, (inning2.sixes || 0) * 20)}%` }} />
                </div>
              </div>
              
              <div className="pt-2 border-t border-border">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Boundary Runs</span>
                  <span className="text-foreground font-medium">
                    {inning2.boundaryRuns || 0} / {inning2.totalRuns || 0} ({formatPercent(inning2.boundaryRuns, inning2.totalRuns)})
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Total */}
        <div className="p-4 bg-muted rounded-2xl border border-warning/30">
          <div className="flex justify-between items-center">
            <span className="text-sm text-warning font-black">Total Match</span>
            <div className="text-right">
              <span className="text-foreground font-black">{total.fours || 0} Fours</span>
              <span className="text-muted-foreground mx-2">|</span>
              <span className="text-ball-six-text font-black">{total.sixes || 0} Sixes</span>
            </div>
          </div>
          <div className="mt-2 text-center">
            <span className="text-2xl font-black text-warning">{total.boundaryRuns || 0}</span>
            <span className="text-sm text-muted-foreground ml-2">Total Boundary Runs</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BoundariesTracker;