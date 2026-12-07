import React from 'react';
import { Icon } from "@shared/ui/icons";

const UmpireSignalPanel = ({ onSignal, disabled }) => {
  const signals = [
    { id: 'four', label: 'Four', icon: 'bat', color: 'bg-ball-four text-ball-four-foreground' },
    { id: 'six', label: 'Six', icon: 'six', color: 'bg-ball-six text-ball-six-foreground' },
    { id: 'wide', label: 'Wide', icon: 'wide', color: 'bg-ball-extra text-ball-extra-foreground' },
    { id: 'noball', label: 'No ball', icon: 'ban', color: 'bg-warning text-warning-foreground' },
    { id: 'out', label: 'Out', icon: 'close', color: 'bg-ball-wicket text-ball-wicket-foreground' },
    { id: 'notout', label: 'Not out', icon: 'check', color: 'bg-success text-success-foreground' },
    { id: 'dead', label: 'Dead ball', icon: 'square', color: 'bg-muted text-foreground' },
    { id: 'drs', label: 'DRS', icon: 'tv', color: 'bg-night text-night-foreground' },
  ];

  return (
    <div className="bg-card rounded-3xl p-6 border border-border">
      <h3 className="text-cric-accent text-sm font-black mb-4">Umpire Signals</h3>
      
      <div className="grid grid-cols-4 gap-3">
        {signals.map((signal) => (
          <button
            key={signal.id}
            onClick={() => onSignal?.(signal.id)}
            disabled={disabled}
            className={`${signal.color} disabled:opacity-50 disabled:cursor-not-allowed p-4 rounded-xl flex flex-col items-center justify-center gap-1 transition-all hover:scale-105 active:scale-95 shadow-lg`}
          >
            <span className="text-2xl"><Icon name={signal.icon} /></span>
            <span className="text-sm font-black capitalize">{signal.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

const DRSReviewPanel = ({ reviewsRemaining = { batting: 2, bowling: 2 }, onReview, disabled }) => {
  return (
    <div className="bg-card rounded-3xl p-6 border border-border">
      <h3 className="text-cric-accent text-sm font-black mb-4">DRS Reviews</h3>
      
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3 bg-muted rounded-xl">
          <span className="text-sm text-muted-foreground font-medium">Batting Team</span>
          <div className="flex gap-1">
            {[1, 2].map((i) => (
              <div 
                key={i}
                className={`w-4 h-4 rounded-full ${i <= reviewsRemaining.batting ? 'bg-success' : 'bg-border'}`}
              />
            ))}
          </div>
        </div>
        
        <div className="flex items-center justify-between p-3 bg-muted rounded-xl">
          <span className="text-sm text-muted-foreground font-medium">Bowling Team</span>
          <div className="flex gap-1">
            {[1, 2].map((i) => (
              <div 
                key={i}
                className={`w-4 h-4 rounded-full ${i <= reviewsRemaining.bowling ? 'bg-success' : 'bg-border'}`}
              />
            ))}
          </div>
        </div>

        <button
          onClick={onReview}
          disabled={disabled || (reviewsRemaining.batting === 0 && reviewsRemaining.bowling === 0)}
          className="w-full py-3 bg-night hover:bg-night/90 disabled:opacity-50 disabled:cursor-not-allowed text-night-foreground font-black text-sm capitalize rounded-xl transition-all"
        >
          Request Review
        </button>
      </div>
    </div>
  );
};

const MatchRefereePanel = ({ matchStatus, onStatusChange, onAwardMOM }) => {
  const statusOptions = [
    { value: 'live', label: 'Live', color: 'bg-success text-success-foreground' },
    { value: 'innings-break', label: 'Innings Break', color: 'bg-warning text-warning-foreground' },
    { value: 'rain_delay', label: 'Rain Delay', color: 'bg-link text-link-foreground' },
    { value: 'completed', label: 'Completed', color: 'bg-night text-night-foreground' },
  ];

  return (
    <div className="bg-card rounded-3xl p-6 border border-border">
      <h3 className="text-cric-accent text-sm font-black mb-4">Match Referee</h3>
      
      <div className="space-y-4">
        <div>
          <label className="text-sm text-muted-foreground font-black mb-2 block">Match Status</label>
          <div className="grid grid-cols-2 gap-2">
            {statusOptions.map((opt) => (
              <button
                key={opt.value}
                onClick={() => onStatusChange?.(opt.value)}
                className={`${opt.color} ${matchStatus === opt.value ? 'ring-2 ring-ring ring-offset-2 ring-offset-card' : ''} py-2 px-3 rounded-lg text-sm font-black capitalize transition-all`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onAwardMOM}
          className="w-full py-3 bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm capitalize rounded-xl transition-all"
        >
          Select Player of Match
        </button>
      </div>
    </div>
  );
};

export { UmpireSignalPanel, DRSReviewPanel, MatchRefereePanel };