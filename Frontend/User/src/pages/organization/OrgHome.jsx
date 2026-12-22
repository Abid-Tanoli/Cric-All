import React, { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, CardTitle, cn } from "@shared/ui/shadcn";
import { listOrgMatches } from "../../services/organizationApi";
import { PERMISSIONS, can, formatDate } from "../../lib/orgUi";

// T2.4 / 03-UI-UX.md §6.2: the club's home on a phone. One big action (start a
// match), two shortcuts, and the matches that need scoring now.
const IN_PLAY = new Set(["live", "toss_done", "innings-break", "innings_break"]);
const SHOWN = 5;

const teamName = (team) => team?.shortName || team?.name || "TBD";

/** Live matches first, then the next upcoming ones by start time. */
function matchesToShow(items = []) {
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

  // The last answer and the club it is for; while that is not this club, the
  // list is loading.
  const [loaded, setLoaded] = useState({ orgId: null, matches: [], error: "" });
  const loading = loaded.orgId !== org._id;
  const { matches, error } = loaded;
  const listTitleId = useId();

  useEffect(() => {
    let cancelled = false;
    const orgId = org._id;
    listOrgMatches(orgId)
      .then((res) => {
        if (!cancelled) setLoaded({ orgId, matches: matchesToShow(Array.isArray(res?.items) ? res.items : []), error: "" });
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ orgId, matches: [], error: err.message || "Could not load your matches." });
      });
    return () => {
      cancelled = true;
    };
  }, [org._id]);

  return (
    <div className="space-y-4">
      {canCreate ? (
        <Button size="lg" className="w-full" onClick={onStartMatch}>
          Start a match
        </Button>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        {canTeams ? (
          <Button variant="outline" size="lg" className="w-full" onClick={() => onOpen("teams")}>
            Teams
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="lg"
          className={cn("w-full", !canTeams && "col-span-2")}
          onClick={() => onOpen("tournaments")}
        >
          Tournaments
        </Button>
      </div>

      <Card role="region" aria-labelledby={listTitleId}>
        <CardTitle as="h2" id={listTitleId} className="font-display text-title-card">
          Live and next
        </CardTitle>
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
                    <Button asChild size="lg" variant={live ? "default" : "outline"} className="w-full">
                      <Link to={`/organization/${org._id}/matches/${match._id}/score/live`}>
                        {live ? "Continue scoring" : "Start scoring"}
                      </Link>
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={() => onOpen("matches")}
          className="mt-3 min-h-[48px] w-full text-base font-semibold text-[var(--link)] underline underline-offset-4"
        >
          All matches
        </button>
      </Card>
    </div>
  );
}
