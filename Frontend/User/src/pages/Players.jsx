import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PlayerCard, { playerRoleOf } from "../components/PlayerCard";
import { api } from "../services/api";
import LocationFilters, { locationQueryFromSearchParams } from "../components/LocationFilters";
import { LOCATION_FILTER_LEVELS } from "../utils/locationFilterLevels";
import FilterBar, { ClearFilters } from "../components/FilterBar";
import { orgTypeFromSearchParams } from "../components/OrgTypeFilter";
import LevelFilter from "../components/LevelFilter";
import { Button, Card, Input, NativeSelect } from "@shared/ui/shadcn";

// The API returns at most 100 players a page. Search and the role filter run on
// the loaded list, so the directory loads every page (B11: with 126 players,
// page 2's 26 were never shown). Past MAX_PAGES it needs server-side paging.
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

// "All-Rounder" also matches the batting and bowling all-rounder roles.
function matchesRole(player, wanted) {
  if (!wanted) return true;
  const role = playerRoleOf(player).toLowerCase();
  const target = wanted.toLowerCase();
  return target === "all-rounder" ? role.includes("all-rounder") : role === target;
}

export default function Players() {
  const [searchParams] = useSearchParams();
  const teamIdFromUrl = searchParams.get("team");
  const locationQuery = locationQueryFromSearchParams(searchParams);
  const locationKey = JSON.stringify(locationQuery);
  const orgType = orgTypeFromSearchParams(searchParams);

  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [filterTeam, setFilterTeam] = useState(teamIdFromUrl || "");
  const [filterRole, setFilterRole] = useState("");
  const latestRequest = useRef(0);

  useEffect(() => {
    // Fetch Teams for the filter dropdown
    api.get("/teams")
      .then(res => setTeams(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error("Failed to fetch teams:", err));
  }, []);

  // Runs on mount too. Role and search filter the loaded list, so they do not refetch.
  useEffect(() => {
    fetchPlayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterTeam, locationKey, orgType]);

  const fetchPlayers = async () => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    try {
      const params = { limit: PAGE_SIZE };
      if (filterTeam) params.team = filterTeam;
      if (orgType) params.orgType = orgType;
      Object.assign(params, locationQuery);
      const all = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const { data } = await api.get("/players", { params: { ...params, page } });
        if (requestId !== latestRequest.current) return; // a newer filter took over
        if (Array.isArray(data)) { all.push(...data); break; }
        const batch = Array.isArray(data?.players) ? data.players : [];
        all.push(...batch);
        if (batch.length === 0 || page >= (Number(data?.totalPages) || 1)) break;
      }
      setPlayers(all);
    } catch (err) {
      console.error("Failed to fetch players:", err);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  };

  const filteredPlayers = players.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) && matchesRole(p, filterRole)
  );

  return (
    <div className="min-h-screen bg-cric-bg text-cric-text font-sans">

      {/* Hero */}
      <div className="bg-cric-accent text-cric-on-accent py-10 sm:py-14 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full -mr-48 -mt-48 blur-3xl" />
        <div className="page-container relative">
          <h1 className="text-4xl sm:text-5xl font-black uppercase tracking-tighter italic mb-3">Players</h1>
          <p className="text-white/80 font-bold uppercase tracking-wider text-sm">Browse players from teams across CricAll</p>
        </div>
      </div>

      {/* Search and filters (kit Card, like the Teams list) */}
      <div className="page-container pt-6">
        <Card className="gap-3">
          <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center">
            <div className="relative">
              <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-ui-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <Input
                type="text"
                aria-label="Search players by name"
                placeholder="Search players by name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <NativeSelect aria-label="Filter by team" value={filterTeam} onChange={(e) => setFilterTeam(e.target.value)}>
              <option value="">All Teams</option>
              {teams.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
            </NativeSelect>
            <NativeSelect aria-label="Filter by role" value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
              <option value="">All Roles</option>
              <option value="Batsman">Batsman</option>
              <option value="Bowler">Bowler</option>
              <option value="All-Rounder">All-Rounder</option>
              <option value="Wicket-Keeper">Wicket-Keeper</option>
            </NativeSelect>
            <Button variant="outline" onClick={() => { setFilterTeam(""); setFilterRole(""); setSearch(""); }}>
              Reset
            </Button>
          </div>
          <FilterBar label="Filter players">
            <LevelFilter />
            <LocationFilters />
            <ClearFilters keys={["orgType", ...LOCATION_FILTER_LEVELS]} />
          </FilterBar>
        </Card>
      </div>

      <div className="page-container py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-cric-muted font-black uppercase tracking-widest text-xs">Loading players...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
            {filteredPlayers.map((player) => (
              <PlayerCard key={player._id} player={player} />
            ))}

            {filteredPlayers.length === 0 && (
              <div className="col-span-full py-32 flex flex-col items-center justify-center bg-cric-card rounded-[2rem] border border-cric-border shadow-sm">
                <div className="w-16 h-16 bg-cric-bg rounded-full flex items-center justify-center mb-6">
                  <svg className="w-8 h-8 text-slate-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
                <h4 className="text-xl font-black text-cric-accent uppercase tracking-tighter italic">No Players Found</h4>
                <p className="text-cric-muted text-sm mt-2 text-center max-w-xs uppercase tracking-widest text-[10px] font-black">Try a different name, team or role.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
