import React, { Fragment, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ListAd } from "../components/ads/AdSlot";
import { LIST_AD_SPACING, listAdPositions } from "../components/ads/placements";
import PlayerCard from "../components/PlayerCard";
import { playerRoleOf } from "../lib/playerFields";
import { api } from "../services/api";
import LocationFilters from "../components/LocationFilters";
import { locationQueryFromSearchParams } from "../utils/locationFilterLevels";
import { LOCATION_FILTER_LEVELS } from "../utils/locationFilterLevels";
import { ClearFilters, FilterSelect } from "../components/FilterBar";
import useFilterCount from "../hooks/useFilterCount";
import LoadingWithTimeout from "../components/LoadingWithTimeout";
import { orgTypeFromSearchParams } from "../utils/orgTypeParam";
import LevelFilter from "../components/LevelFilter";
import { Input } from "@shared/ui/shadcn";
import { EmptyState, PageHeader, ResponsiveFilters } from "@shared/ui/patterns";

const URL_FILTER_KEYS = ["orgType", ...LOCATION_FILTER_LEVELS];

const ROLE_OPTIONS = [
  { value: "", label: "All roles" },
  { value: "Batsman", label: "Batsman" },
  { value: "Bowler", label: "Bowler" },
  { value: "All-Rounder", label: "All-rounder" },
  { value: "Wicket-Keeper", label: "Wicket-keeper" },
];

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
  const adPositions = listAdPositions(filteredPlayers.length, LIST_AD_SPACING.cards);

  const ownFilters = (filterTeam ? 1 : 0) + (filterRole ? 1 : 0);
  const filterCount = useFilterCount(URL_FILTER_KEYS, ownFilters);
  const clearOwnFilters = () => {
    setFilterTeam("");
    setFilterRole("");
    setSearch("");
  };

  return (
    <div className="page-container space-y-6 pb-8">
      <PageHeader title="Players" description="Browse players from teams across CricAll." className="pb-0" />

      {/* One row from 640px (search + selects); on a phone the selects move into the Filters sheet. */}
      <ResponsiveFilters
        label="Filter players"
        activeCount={filterCount}
        search={
          <Input
            type="search"
            aria-label="Search players by name"
            placeholder="Search players by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
      >
        <FilterSelect
          label="Filter by team"
          value={filterTeam}
          onChange={setFilterTeam}
          options={[{ value: "", label: "All teams" }, ...teams.map((t) => ({ value: t._id, label: t.name }))]}
        />
        <FilterSelect label="Filter by role" value={filterRole} onChange={setFilterRole} options={ROLE_OPTIONS} />
        <LevelFilter />
        <LocationFilters />
        <ClearFilters keys={URL_FILTER_KEYS} active={Boolean(ownFilters || search)} onClear={clearOwnFilters} />
      </ResponsiveFilters>

      {loading ? (
        <LoadingWithTimeout label="Loading players..." />
      ) : filteredPlayers.length ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredPlayers.map((player, index) => (
            <Fragment key={player._id}>
              {/* Z1 (§7): a full-width unit after whole rows of cards. */}
              {adPositions.includes(index) ? (
                <ListAd as="li" ordinal={adPositions.indexOf(index)} className="col-span-full" />
              ) : null}
              <li className="flex">
                <PlayerCard player={player} />
              </li>
            </Fragment>
          ))}
        </ul>
      ) : (
        <EmptyState icon="search" title="No players found" description="Try a different name, team or role." />
      )}
    </div>
  );
}
