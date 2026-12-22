import React, { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ListAd } from "../components/ads/AdSlot";
import { LIST_AD_SPACING, listAdPositions } from "../components/ads/placements";
import { api } from "../services/api";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import LocationFilters from "../components/LocationFilters";
import { locationQueryFromSearchParams } from "../utils/locationFilterLevels";
import { LOCATION_FILTER_LEVELS } from "../utils/locationFilterLevels";
import { orgTypeFromSearchParams } from "../utils/orgTypeParam";
import LevelFilter from "../components/LevelFilter";
import { ClearFilters, FilterSelect } from "../components/FilterBar";
import useFilterCount from "../hooks/useFilterCount";
import { NativeSelect, cn } from "@shared/ui/shadcn";
import { EmptyState, EntityAvatar, PageHeader, ResponsiveFilters, Segmented } from "@shared/ui/patterns";

// D1 (template A): PageHeader, a neutral Team/Player switch, one filter row and
// a plain leaderboard. Place is the one location filter: the old City and
// Country text boxes (and the player "scope" box) asked for the same thing twice.

const SECTIONS = [
  { value: "teams", label: "Team rankings" },
  { value: "players", label: "Player rankings" },
];

const TEAM_TYPES = [
  { value: "", label: "All team types" },
  { value: "team", label: "Team" },
  { value: "local_team", label: "Local team" },
  { value: "league_team", label: "League team" },
  { value: "incubation_team", label: "Incubation team" },
  { value: "international_team", label: "International team" },
];

// Task 4: one leaderboard per player discipline. `endpoint` is the `type` the
// consolidated player-ranking controller understands.
const PLAYER_BOARDS = [
  { value: "batting", label: "Batting", endpoint: "batting", metric: "Runs", metricOf: (item) => item.runs || 0 },
  { value: "bowling", label: "Bowling", endpoint: "bowling", metric: "Wickets", metricOf: (item) => item.wickets || 0 },
  { value: "all-rounder", label: "All-rounder", endpoint: "all-rounder", metric: "Points", metricOf: (item) => Number(item.rankingPoints || item.points || 0).toFixed(0) },
  { value: "fielder", label: "Fielding", endpoint: "fielder", metric: "Dismissals", metricOf: (item) => (item.catches || 0) + (item.runOuts || 0) + (item.stumpings || 0) },
  { value: "wicket-keeper", label: "Wicket-keeping", endpoint: "wicket-keeper", metric: "Dismissals", metricOf: (item) => (item.catches || 0) + (item.stumpings || 0) + (item.runOuts || 0) },
];

const TEAM_URL_KEYS = ["orgType", ...LOCATION_FILTER_LEVELS];
const PLAYER_URL_KEYS = [...LOCATION_FILTER_LEVELS];

function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value !== undefined && value !== null)
  );
}

export default function Rankings() {
  const [section, setSection] = useState("teams");
  const [searchParams] = useSearchParams();
  const locationQuery = locationQueryFromSearchParams(searchParams);
  const locationKey = JSON.stringify(locationQuery);
  const teamOrgType = orgTypeFromSearchParams(searchParams);

  const [teamItems, setTeamItems] = useState([]);
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamType, setTeamType] = useState("");

  const [playerItems, setPlayerItems] = useState([]);
  const [playerLoading, setPlayerLoading] = useState(true);
  const [playerBoard, setPlayerBoard] = useState("batting");
  const [playerTeam, setPlayerTeam] = useState("");

  const teamParams = useMemo(
    () => ({ ...cleanParams({ limit: 100, orgType: teamOrgType, teamType }), ...locationQuery }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teamOrgType, teamType, locationKey]
  );

  const activeBoard = PLAYER_BOARDS.find((item) => item.value === playerBoard) || PLAYER_BOARDS[0];

  const playerParams = useMemo(
    () => ({ ...cleanParams({ limit: 100, type: activeBoard.endpoint, teamId: playerTeam }), ...locationQuery }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeBoard.endpoint, playerTeam, locationKey]
  );

  useEffect(() => {
    let cancelled = false;
    setTeamLoading(true);
    api
      .get("/rankings-v2/overall", { params: teamParams, timeout: 8000 })
      .then((res) => {
        if (!cancelled) setTeamItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (!cancelled) setTeamItems([]);
      })
      .finally(() => {
        if (!cancelled) setTeamLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teamParams]);

  useEffect(() => {
    let cancelled = false;
    setPlayerLoading(true);
    api
      .get("/players/rankings", { params: playerParams, timeout: 8000 })
      .then((res) => {
        if (!cancelled) setPlayerItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (!cancelled) setPlayerItems([]);
      })
      .finally(() => {
        if (!cancelled) setPlayerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [playerParams]);

  // The player board's team filter lists the ranked teams (already loaded).
  const teamOptions = useMemo(() => {
    const seen = new Map();
    for (const item of teamItems) {
      const team = item.team || {};
      if (team._id && team.name && !seen.has(team._id)) seen.set(team._id, team.name);
    }
    return [
      { value: "", label: "All teams" },
      ...[...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [teamItems]);

  const teamFilterCount = useFilterCount(TEAM_URL_KEYS, teamType ? 1 : 0);
  const playerFilterCount = useFilterCount(PLAYER_URL_KEYS, playerTeam ? 1 : 0);

  return (
    <div className="page-container space-y-4 pb-8">
      <PageHeader title="Rankings" description="Team and player leaderboards from matches scored on CricAll." className="pb-0" />

      <Segmented label="Rankings view" options={SECTIONS} value={section} onChange={setSection} />

      {section === "teams" ? (
        <section aria-label="Team rankings" className="space-y-4">
          <ResponsiveFilters label="Filter team rankings" activeCount={teamFilterCount}>
            <LevelFilter ariaLabel="Organization type" />
            <FilterSelect label="Team type" value={teamType} onChange={setTeamType} options={TEAM_TYPES} />
            <LocationFilters />
            <ClearFilters keys={TEAM_URL_KEYS} active={Boolean(teamType)} onClear={() => setTeamType("")} />
          </ResponsiveFilters>

          {teamLoading ? (
            <LoadingWithTimeout label="Loading team rankings..." />
          ) : teamItems.length === 0 ? (
            <EmptyState
              icon="trophy"
              title="No team rankings match these filters."
              description="Change the filters, or score more matches to fill this board."
            />
          ) : (
            <Leaderboard
              columns={["Team", "Rating", "NRR"]}
              rows={teamItems.map((item, index) => {
                const team = item.team || {};
                return {
                  key: item._id || team._id || index,
                  rank: item.overallRank || item.categoryRank || index + 1,
                  to: `/teams/${team._id || ""}`,
                  name: team.name || "-",
                  sub: team.branchName || team.shortName || "Team",
                  logo: team.logo,
                  values: [Number(item.rating || item.points || 0).toFixed(1), Number(item.netRunRate || 0).toFixed(2)],
                };
              })}
            />
          )}
        </section>
      ) : (
        <section aria-label="Player rankings" className="space-y-4">
          {/* Five boards do not fit a phone row without cutting a label: a select there, the switch from 640px. */}
          <div className="sm:hidden">
            <NativeSelect aria-label="Leaderboard" value={playerBoard} onChange={(event) => setPlayerBoard(event.target.value)}>
              {PLAYER_BOARDS.map((board) => (
                <option key={board.value} value={board.value}>
                  {board.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="hidden sm:block">
            <Segmented label="Leaderboard" options={PLAYER_BOARDS} value={playerBoard} onChange={setPlayerBoard} />
          </div>

          <ResponsiveFilters label="Filter player rankings" activeCount={playerFilterCount}>
            <FilterSelect label="Team" value={playerTeam} onChange={setPlayerTeam} options={teamOptions} />
            <LocationFilters />
            <ClearFilters keys={PLAYER_URL_KEYS} active={Boolean(playerTeam)} onClear={() => setPlayerTeam("")} />
          </ResponsiveFilters>

          {playerLoading ? (
            <LoadingWithTimeout label="Loading player rankings..." />
          ) : playerItems.length === 0 ? (
            <EmptyState
              icon="trophy"
              title="No player rankings match these filters."
              description="Change the filters, or score more matches to fill this board."
            />
          ) : (
            <Leaderboard
              columns={["Player", activeBoard.metric, "Matches"]}
              rows={playerItems.map((item, index) => ({
                key: item._id || index,
                rank: item.rank || index + 1,
                to: `/players/${item._id || ""}`,
                name: item.name || "-",
                sub: item.team?.name || item.playingRole || "Player",
                logo: item.imageUrl,
                values: [activeBoard.metricOf(item), item.matches || 0],
              }))}
            />
          )}
        </section>
      )}
    </div>
  );
}

/**
 * A ranked list: a quiet header row, then one link per row. Numbers are
 * tabular and right-aligned; the top three get a filled rank chip.
 */
function Leaderboard({ columns, rows }) {
  // Phone: narrow number columns and no avatar, so names have room at 360px.
  const grid = "grid grid-cols-[2.25rem_minmax(0,1fr)_3.75rem_3.25rem] items-center gap-2 sm:grid-cols-[3.5rem_minmax(0,1fr)_7rem_6rem] sm:gap-3";
  // Z1 (§7): after the 6th row, then about every 1,500px.
  const adPositions = listAdPositions(rows.length, LIST_AD_SPACING.rows);
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className={cn(grid, "border-b border-border bg-muted px-3 py-2 text-sm font-semibold text-muted-foreground sm:px-4")} aria-hidden="true">
        <span>Rank</span>
        <span>{columns[0]}</span>
        <span className="text-right">{columns[1]}</span>
        <span className="text-right">{columns[2]}</span>
      </div>
      <ol className="divide-y divide-border">
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {adPositions.includes(index) ? <ListAd as="li" ordinal={adPositions.indexOf(index)} className="px-3 sm:px-4" /> : null}
            <li>
              <Link
                to={row.to}
                className={cn(grid, "min-h-14 px-3 py-3 outline-none sm:px-4 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}
              >
                <span
                  className={cn(
                    "flex size-9 items-center justify-center rounded-lg font-display font-bold tabular-nums",
                    row.rank <= 3 ? "bg-muted text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span className="sr-only">Rank </span>
                  {row.rank}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <EntityAvatar src={row.logo} name={row.name} size="sm" className="hidden sm:inline-flex" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-foreground">{row.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">{row.sub}</span>
                  </span>
                </span>
                <span className="text-right font-display font-bold tabular-nums text-foreground">
                  <span className="sr-only">{columns[1]} </span>
                  {row.values[0]}
                </span>
                <span className="text-right tabular-nums text-muted-foreground">
                  <span className="sr-only">{columns[2]} </span>
                  {row.values[1]}
                </span>
              </Link>
            </li>
          </Fragment>
        ))}
      </ol>
    </div>
  );
}
