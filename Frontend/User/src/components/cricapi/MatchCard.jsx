import React from "react";
import { Link } from "react-router-dom";

const statusStyles = {
  live: "bg-destructive text-destructive-foreground",
  completed: "bg-success/5 text-success",
  upcoming: "bg-link/10 text-link",
};

const formatDate = (value) => value ? new Date(value).toLocaleString(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
}) : "TBC";

export default function MatchCard({ match }) {
  const status = match.matchEnded ? "completed" : match.matchStarted ? "live" : match.status || "upcoming";

  return (
    <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-border">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-black capitalize text-muted-foreground">{match.matchType || "Match"}</p>
          <h3 className="mt-1 text-base font-black text-link">{match.name}</h3>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">{formatDate(match.dateTimeGMT || match.date)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-black capitalize ${statusStyles[status] || statusStyles.upcoming}`}>
          {status}
        </span>
      </div>

      <p className="mt-3 text-sm font-semibold text-muted-foreground">{match.venue || "Venue TBA"}</p>

      {match.score.length > 0 && (
        <div className="mt-4 space-y-2">
          {match.score.map((score, index) => (
            <div key={`${score.team}-${index}`} className="flex justify-between rounded-xl bg-background px-3 py-2">
              <span className="text-sm font-black text-foreground">{score.team || `Innings ${index + 1}`}</span>
              <span className="text-sm font-black text-foreground">{score.runs}/{score.wickets} ({score.overs})</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={`/cricket/match/${match.id}`} className="rounded-lg bg-link px-4 py-2 text-sm font-black capitalize text-link-foreground hover:bg-link/90">
          Details
        </Link>
        {status === "completed" && (
          <Link to={`/cricket/match/${match.id}#scorecard`} className="rounded-lg bg-background px-4 py-2 text-sm font-black capitalize text-foreground hover:bg-background">
            Scorecard
          </Link>
        )}
      </div>
    </div>
  );
}
