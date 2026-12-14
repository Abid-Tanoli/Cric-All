import React, { useState } from "react";
import { Button, Input } from "@shared/ui/shadcn";
import { searchOpponentTeams } from "../../services/organizationApi";
import { Field } from "./orgStyles";

const idOf = (value) => String(value?._id || value || "");

/**
 * Find another club's public team by team or club name, and act on one
 * (QA gap 6: invite it to a tournament). The server only returns public,
 * non-guest teams of active clubs other than this one.
 */
export default function ClubTeamSearch({
  orgId,
  excludeIds = [],
  onPick,
  busy = false,
  actionLabel = "Invite",
  label = "Find another club's team",
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [err, setErr] = useState("");

  const search = async () => {
    const term = query.trim();
    if (term.length < 2) {
      setErr("Type at least 2 letters of the team or club name");
      return;
    }
    setSearching(true);
    setErr("");
    try {
      const response = await searchOpponentTeams(orgId, term);
      setResults(Array.isArray(response?.items) ? response.items : []);
      setSearched(true);
    } catch (error) {
      setErr(error?.message || "Could not search for teams.");
    } finally {
      setSearching(false);
    }
  };

  const hidden = new Set(excludeIds.map(idOf));
  const visible = results.filter((team) => !hidden.has(idOf(team)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label={label} hint="Search by team or club name.">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  search();
                }
              }}
              maxLength={60}
              aria-label={label}
              placeholder="e.g. Tigers"
            />
          </Field>
        </div>
        <Button type="button" variant="outline" onClick={search} disabled={searching}>
          {searching ? "Searching…" : "Search"}
        </Button>
      </div>
      {err ? <p className="text-sm font-semibold text-destructive">{err}</p> : null}
      {visible.length ? (
        <ul className="space-y-2" aria-label="Other clubs' teams">
          {visible.map((team) => (
            <li
              key={idOf(team)}
              className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2"
            >
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{team.name}</p>
                <p className="text-sm text-muted-foreground">{team.club?.name}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => onPick?.(team)}
                disabled={busy}
                aria-label={`${actionLabel} ${team.name}`}
              >
                {actionLabel}
              </Button>
            </li>
          ))}
        </ul>
      ) : searched && !searching && !err ? (
        <p className="text-sm text-muted-foreground">
          {results.length
            ? "Every team found is already picked."
            : "No club team found. Check the name; the other club's team must be public on CricAll."}
        </p>
      ) : null}
    </div>
  );
}
