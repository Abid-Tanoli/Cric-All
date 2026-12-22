import { useEffect, useState } from "react";
import { api } from "../services/api";

const HeadToHead = ({ batsmanId, bowlerId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!batsmanId || !bowlerId) {
      setLoading(false);
      return;
    }
    let mounted = true;
    const fetchData = async () => {
      try {
        const res = await api.get(`/players/head-to-head/${batsmanId}/${bowlerId}`);
        if (mounted) setData(res.data);
      } catch {
        if (mounted) setError(true);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => { mounted = false; };
  }, [batsmanId, bowlerId]);

  if (loading) {
    return (
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-background rounded w-1/3" />
          <div className="h-8 bg-background rounded w-2/3" />
          <div className="h-4 bg-background rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (error || !data || !data.ballsFaced) {
    return (
      <div className="bg-card rounded-xl border border-border p-6 text-center">
        <p className="text-muted-foreground text-sm font-bold capitalize">
          No head-to-head data available
        </p>
      </div>
    );
  }

  const { batsman, bowler, ballsFaced, runsScored, fours, sixes, dismissals, strikeRate, average, dismissalTypes } = data;
  const boundaryPercent = ballsFaced > 0 ? (((fours + sixes) / ballsFaced) * 100).toFixed(1) : "0.0";
  const dotPercent = ballsFaced > 0 ? (((ballsFaced - runsScored - fours * 3 - sixes * 5) / ballsFaced) * 100).toFixed(1) : "0.0";

  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      <div className="border-b border-border bg-muted px-6 py-4">
        <h3 className="text-lg font-bold text-foreground capitalize tracking-tight">
          Head-to-Head
        </h3>
      </div>

      <div className="p-6 space-y-6">
        {/* Players */}
        <div className="flex items-center justify-between">
          <div className="text-center flex-1">
            <p className="text-sm font-bold text-foreground capitalize truncate">{batsman.name}</p>
            <p className="text-sm font-bold text-muted-foreground">Batter</p>
          </div>
          <div className="px-4">
            <span className="text-sm font-bold text-link">VS</span>
          </div>
          <div className="text-center flex-1">
            <p className="text-sm font-bold text-foreground capitalize truncate">{bowler.name}</p>
            <p className="text-sm font-bold text-muted-foreground">Bowler</p>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-background rounded-lg p-3 text-center">
            <p className="text-xl font-bold text-foreground">{ballsFaced}</p>
            <p className="text-sm font-bold text-muted-foreground mt-1">Balls</p>
          </div>
          <div className="bg-background rounded-lg p-3 text-center">
            <p className="text-xl font-bold text-foreground">{runsScored}</p>
            <p className="text-sm font-bold text-muted-foreground mt-1">Runs</p>
          </div>
          <div className="bg-background rounded-lg p-3 text-center">
            <p className="text-xl font-bold text-destructive">{dismissals}</p>
            <p className="text-sm font-bold text-muted-foreground mt-1">Dismissals</p>
          </div>
        </div>

        {/* Detailed Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex justify-between items-center border-b border-border pb-1">
              <span className="text-sm font-bold text-muted-foreground">Strike Rate</span>
              <span className="text-sm font-bold text-foreground">{strikeRate}</span>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-1">
              <span className="text-sm font-bold text-muted-foreground">Average</span>
              <span className="text-sm font-bold text-foreground">{average}</span>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-1">
              <span className="text-sm font-bold text-muted-foreground">Boundary %</span>
              <span className="text-sm font-bold text-foreground">{boundaryPercent}%</span>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center border-b border-border pb-1">
              <span className="text-sm font-bold text-muted-foreground">4s</span>
              <span className="text-sm font-bold text-link">{fours}</span>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-1">
              <span className="text-sm font-bold text-muted-foreground">6s</span>
              <span className="text-sm font-bold text-ball-six-text">{sixes}</span>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-1">
              <span className="text-sm font-bold text-muted-foreground">Dot Ball %</span>
              <span className="text-sm font-bold text-foreground">{dotPercent}%</span>
            </div>
          </div>
        </div>

        {/* Dismissal Types */}
        {dismissalTypes.length > 0 && (
          <div className="bg-background rounded-lg p-3">
            <p className="text-sm font-bold text-muted-foreground mb-2">Dismissal Types</p>
            <div className="flex flex-wrap gap-1.5">
              {dismissalTypes.map((type, idx) => (
                <span key={idx} className="text-sm font-bold bg-link/10 text-link px-2 py-0.5 rounded-full">
                  {type}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HeadToHead;
