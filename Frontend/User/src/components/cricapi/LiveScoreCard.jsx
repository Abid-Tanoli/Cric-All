import React from "react";
import { Link } from "react-router-dom";

export default function LiveScoreCard({ match }) {
  return (
    <Link
      to={`/cricket/match/${match.id}`}
      className="block rounded-2xl border-2 border-destructive bg-card p-5 shadow-sm transition hover:shadow-xl"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-black capitalize text-muted-foreground">{match.matchType || "Match"}</p>
          <h3 className="mt-1 text-base font-black text-link">{match.name}</h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-3 py-1 text-sm font-black capitalize text-destructive-foreground">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
          Live
        </span>
      </div>

      <div className="space-y-2">
        {match.score.length ? match.score.map((score, index) => (
          <div key={`${score.team}-${index}`} className="flex items-center justify-between rounded-xl bg-background px-3 py-2">
            <div>
              <p className="text-sm font-black text-foreground">{score.team || `Innings ${index + 1}`}</p>
              {score.inning && <p className="text-sm font-bold text-muted-foreground">{score.inning}</p>}
            </div>
            <p className="text-lg font-black tabular-nums text-foreground">
              {score.runs}/{score.wickets} <span className="text-sm text-muted-foreground">({score.overs})</span>
            </p>
          </div>
        )) : (
          <p className="rounded-xl bg-background px-3 py-4 text-center text-sm font-bold text-muted-foreground">Score not available yet</p>
        )}
      </div>

      <p className="mt-4 text-sm font-semibold text-muted-foreground">{match.venue || "Venue TBA"}</p>
    </Link>
  );
}
