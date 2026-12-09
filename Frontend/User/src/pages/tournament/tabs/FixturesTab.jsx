import React, { useMemo, useState } from "react";
import { MatchGroup } from "../MatchList";
import { Button, Input, NativeSelect } from "@shared/ui/shadcn";
import { EmptyState, Segmented } from "@shared/ui/patterns";
import { distinctGroups, distinctTeams, filterMatches, groupMatches } from "../matchUtils";

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Results" },
];

export default function FixturesTab({ matches = [] }) {
  const [query, setQuery] = useState("");
  const [teamId, setTeamId] = useState("");
  const [status, setStatus] = useState("all");
  const [group, setGroup] = useState("all");

  const teams = useMemo(() => distinctTeams(matches), [matches]);
  const groups = useMemo(() => distinctGroups(matches), [matches]);
  const filtered = useMemo(
    () => filterMatches(matches, { q: query, teamId, status, group }),
    [matches, query, teamId, status, group],
  );
  const grouped = useMemo(() => groupMatches(filtered), [filtered]);

  const hasMatches = matches.length > 0;
  const hasResults = filtered.length > 0;

  return (
    <div className="space-y-8">
      <div className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            type="search"
            aria-label="Search fixtures"
            placeholder="Search team, venue or match"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <NativeSelect aria-label="Filter by team" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">All teams</option>
            {teams.map((team) => (
              <option key={team._id} value={team._id}>
                {team.name}
              </option>
            ))}
          </NativeSelect>
          {groups.length > 0 && (
            <NativeSelect aria-label="Filter by group" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="all">All groups</option>
              {groups.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>
        <Segmented label="Match status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
      </div>

      {!hasMatches && <EmptyState icon="calendar" title="No fixtures have been scheduled yet." />}

      {hasMatches && !hasResults && (
        <EmptyState
          icon="search"
          title="No matches match your filters."
          action={
            <Button variant="outline" onClick={() => {
              setQuery("");
              setTeamId("");
              setStatus("all");
              setGroup("all");
            }}>
              Clear filters
            </Button>
          }
        />
      )}

      {hasResults && (
        <div className="space-y-8">
          <MatchGroup title="Live" color="bg-destructive" matches={grouped.live} />
          <MatchGroup title="Results" color="bg-success" matches={grouped.completed} />
          <MatchGroup title="Upcoming" color="bg-link" matches={grouped.upcoming} />
        </div>
      )}
    </div>
  );
}
