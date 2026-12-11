import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BigButton from "@shared/ui/BigButton.jsx";
import Card from "@shared/ui/Card.jsx";
import { listOrgMatches } from "../../services/organizationApi";
import { PERMISSIONS, can, formatDate } from "../../lib/orgUi";

// T2.4 / 03-UI-UX.md §6.2: the club's home on a phone. One big action (start a
// match), two shortcuts, and the matches that need scoring now.
const IN_PLAY = new Set(["live", "toss_done", "innings-break", "innings_break"]);
const SHOWN = 5;

const teamName = (team) => team?.shortName || team?.name || "TBD";

/** Live matches first, then the next upcoming ones by start time. */
export function matchesToShow(items = []) {
  const live = items.filter((m) => IN_PLAY.has(m.status));
  const upcoming = items
    .filter((m) => m.status === "upcoming")
    .sort((a, b) => new Date(a.startAt || 8.64e15) - new Date(b.startAt || 8.64e15));
  return [...live, ...upcoming].slice(0, SHOWN);
}

// A match request another club has not accepted cannot be scored (QA gap 2).
const UNCONFIRMED = new Set(["pending", "declined"]);
const requestOf = (match) => match?.request?.status || "";

export default function OrgHome({ org, access, onStartMatch, onOpen }) {
  const permissions = access?.permissions || [];
  const canCreate = can(permissions, PERMISSIONS.CREATE_MATCH);
  const canScore = can(permissions, PERMISSIONS.SCORE_MATCH);
  const canTeams = can(permissions, PERMISSIONS.MANAGE_TEAMS);

  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    listOrgMatches(org._id)
      .then((res) => {
        if (!cancelled) setMatches(matchesToShow(Array.isArray(res?.items) ? res.items : []));
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "Could not load your matches.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [org._id]);

  return (
    <div className="space-y-4">
      {canCreate ? (
        <BigButton block onClick={onStartMatch}>
          Start a match
        </BigButton>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        {canTeams ? (
          <BigButton variant="secondary" block onClick={() => onOpen("teams")}>
            Teams
          </BigButton>
        ) : null}
        <BigButton variant="secondary" block onClick={() => onOpen("tournaments")} className={canTeams ? "" : "col-span-2"}>
          Tournaments
        </BigButton>
      </div>

      <Card as="section" title="Live and next">
        {loading ? (
          <p className="text-base text-muted-foreground">Loading your matches…</p>
        ) : error ? (
          <p role="alert" className="text-base font-semibold text-destructive">
            {error}
          </p>
        ) : matches.length === 0 ? (
          <p className="text-base text-muted-foreground">
            No live or upcoming matches.{canCreate ? " Tap Start a match to add one." : ""}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {matches.map((match) => {
              const live = IN_PLAY.has(match.status);
              const [a, b] = match.teams || [];
              return (
                <li key={match._id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <p className="min-w-0 truncate text-lg font-bold">
                      {teamName(a)} v {teamName(b)}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                        live ? "bg-success text-success-foreground" : "bg-background text-muted-foreground"
                      }`}
                    >
                      {live ? "Live" : match.startAt ? formatDate(match.startAt) : "Date not set"}
                    </span>
                  </div>
                  {match.isAway && requestOf(match) !== "pending" ? (
                    <p className="text-sm font-semibold text-muted-foreground">
                      Away{match.host?.name ? ` · hosted by ${match.host.name}` : ""}
                    </p>
                  ) : null}
                  {match.isAway && requestOf(match) === "pending" ? (
                    <p className="text-sm font-semibold text-foreground">
                      Match request from {match.host?.name || "another club"}. Answer it under Matches.
                    </p>
                  ) : null}
                  {!match.isAway && requestOf(match) === "pending" ? (
                    <p className="text-sm font-semibold text-muted-foreground">
                      Waiting for {match.request?.club?.name || "the other club"} to accept
                    </p>
                  ) : null}
                  {canScore && !UNCONFIRMED.has(requestOf(match)) && (!match.isAway || match.assignedToMe) ? (
                    <Link
                      to={`/organization/${org._id}/matches/${match._id}/score/live`}
                      className={`ui-button ui-button--block ${live ? "ui-button--primary" : "ui-button--secondary"}`}
                    >
                      <span className="ui-button__label">{live ? "Continue scoring" : "Start scoring"}</span>
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={() => onOpen("matches")}
          className="mt-3 min-h-[48px] w-full text-base font-semibold text-[var(--ui-accent)] underline underline-offset-4"
        >
          All matches
        </button>
      </Card>
    </div>
  );
}
