import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ListAd } from "../components/ads/AdSlot";
import { LIST_AD_SPACING, listAdPositions } from "../components/ads/placements";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import SeriesCard from "../components/cricapi/SeriesCard";
import Loader from "../components/cricapi/Loader";
import ProviderErrorState from "../components/cricapi/ErrorState";
import { orgTypeFromSearchParams } from "../components/OrgTypeFilter";
import LevelFilter from "../components/LevelFilter";
import AgeFilter from "../components/AgeFilter";
import { ClearFilters, FilterSelect } from "../components/FilterBar";
import useFilterCount from "../hooks/useFilterCount";
import { activeAgeGroup } from "../utils/ageGroups";
import { useCricketProviderStatus, isProviderConfigured } from "../hooks/useCricketProviderStatus";
import { buildTournamentAwards } from "../utils/tournamentAwards";
import { Icon } from "@shared/ui/icons";
import { Badge, Button, Input } from "@shared/ui/shadcn";
import { EmptyState, EntityCard, ErrorState, PageHeader, ResponsiveFilters, SectionHeader } from "@shared/ui/patterns";

const LOCAL_TYPES = ["single-match", "series", "tri-series", "tournament", "world-cup", "champions-trophy", "league"];

const typeLabel = (type) => {
  const words = type.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const URL_FILTER_KEYS = ["orgType", "ageGroup"];

// Sentence case, one variant per meaning: red only while something is being played.
const STATUS_BADGE = {
  live: { label: "Live", variant: "live" },
  ongoing: { label: "In progress", variant: "live" },
  upcoming: { label: "Upcoming", variant: "outline" },
  completed: { label: "Completed", variant: "neutral" },
};

const formatStart = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

const STATUS_FILTERS = [
  { key: "", label: "All" },
  { key: "live", label: "Live" },
  { key: "ongoing", label: "In progress" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
];

const normalizeStatus = (value) => {
  const status = String(value || "upcoming").trim().toLowerCase();
  return status === "in-progress" || status === "in_progress" || status === "in progress"
    ? "ongoing"
    : status;
};

const listFrom = (response, field) => {
  const data = response?.data;
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[field])) return data[field];
  return [];
};

const normalizeLocalItem = (item, source) => ({
  ...item,
  // Tournament documents have `type` (knockout/league/...), not `eventType`.
  // Map them onto the existing "tournament" type filter so they are not
  // invisible when a type tab is selected.
  eventType: item.eventType || (source === "tournament" || item.type ? "tournament" : "event"),
  status: normalizeStatus(item.publicStatus || item.status),
});

export default function SeriesList() {
  const [searchParams] = useSearchParams();
  const orgType = orgTypeFromSearchParams(searchParams);
  // T8.3: tournaments by their teams' or matches' age group, events by their own.
  const ageGroup = activeAgeGroup(searchParams);
  // Without a configured provider the external block can only be empty or show
  // an error, so it is neither requested nor rendered.
  const showProvider = isProviderConfigured(useCricketProviderStatus());
  const [events, setEvents] = useState([]);
  const [providerSeries, setProviderSeries] = useState([]);
  const [providerLoading, setProviderLoading] = useState(true);
  const [localLoading, setLocalLoading] = useState(true);
  const [localError, setLocalError] = useState(null);
  const [providerError, setProviderError] = useState(null);
  const [apiStatus, setApiStatus] = useState(null);
  const [filter, setFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const loadProvider = useCallback(async () => {
    setProviderLoading(true);
    setProviderError(null);
    try {
      const [rapidRes, statusRes] = await Promise.all([
        api.get("/international/series", { timeout: 8000 }),
        api.get("/international/status", { timeout: 5000 }).catch(() => ({ data: { data: null } })),
      ]);
      setProviderSeries(Array.isArray(rapidRes.data?.data) ? rapidRes.data.data : []);
      setApiStatus(statusRes.data.data || null);
    } catch (error) {
      setProviderError(error.response?.data?.message || error.message || "Live cricket provider is unavailable.");
      setProviderSeries([]);
    } finally {
      setProviderLoading(false);
    }
  }, []);

  const loadLocal = useCallback(async () => {
    setLocalLoading(true);
    setLocalError(null);
    const ageParams = ageGroup ? { ageGroup } : {};
    // Events and tournaments are separate collections. Loading tournaments
    // only when /events happened to be empty meant every tournament vanished
    // from /series as soon as the site had one event. Fetch both and merge.
    const [eventsResult, tournamentsResult] = await Promise.allSettled([
      api.get("/events", { params: { limit: 100, ...ageParams }, timeout: 8000 }),
      api.get("/tournaments", { params: { limit: 100, ...(orgType ? { orgType } : {}), ...ageParams }, timeout: 8000 }),
    ]);

    const eventsData = eventsResult.status === "fulfilled"
      ? listFrom(eventsResult.value, "events")
      : [];
    const tournamentsData = tournamentsResult.status === "fulfilled"
      ? listFrom(tournamentsResult.value, "tournaments")
      : [];

    const merged = [];
    const seen = new Set();
    for (const [source, rows] of [["event", eventsData], ["tournament", tournamentsData]]) {
      for (const row of rows) {
        if (!row || typeof row !== "object") continue;
        const key = String(row._id || row.slug || row.id || row.name || "");
        if (!key || seen.has(key)) continue;
        seen.add(key);
        merged.push(normalizeLocalItem(row, source));
      }
    }
    setEvents(merged);

    if (eventsResult.status === "rejected" && tournamentsResult.status === "rejected") {
      const error = eventsResult.reason;
      setLocalError(error?.response?.data?.message || error?.message || "Failed to load local events.");
    }
    setLocalLoading(false);
  }, [orgType, ageGroup]);

  const loadData = useCallback(() => {
    if (showProvider) loadProvider();
    loadLocal();
  }, [showProvider, loadProvider, loadLocal]);

  useEffect(() => {
    loadLocal();
  }, [loadLocal]);

  useEffect(() => {
    if (showProvider) loadProvider();
  }, [showProvider, loadProvider]);

  const searchedCricSeries = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return providerSeries;
    return providerSeries.filter((series) => series.name.toLowerCase().includes(term));
  }, [providerSeries, search]);

  // The search box used to filter the provider block only. It covers the local
  // board too, so it still does something when that block is hidden.
  const searchTerm = search.trim().toLowerCase();
  const localEvents = events.filter((event) => (
    (!searchTerm || [event.name, event.shortName].some((value) => String(value || "").toLowerCase().includes(searchTerm))) &&
    (!filter || event.eventType === filter) &&
    (!statusFilter || event.status === statusFilter)
  ));
  const adPositions = listAdPositions(localEvents.length, LIST_AD_SPACING.cards);

  // Reuse the shared award builder so the same `winner`/`runnerUp` rule the
  // tournament page uses decides whether a completed card names a champion.
  const championByEvent = useMemo(() => {
    const names = new Map();
    for (const event of events) {
      if (event.status !== "completed") continue;
      const champion = buildTournamentAwards(event).find((row) => row.title === "Champion");
      if (champion?.name) names.set(String(event._id), champion.name);
    }
    return names;
  }, [events]);

  const filterCount = useFilterCount(URL_FILTER_KEYS, (statusFilter ? 1 : 0) + (filter ? 1 : 0));
  const clearOwnFilters = () => {
    setStatusFilter("");
    setFilter("");
  };

  return (
    <div className="page-container space-y-6 pb-8">
      <PageHeader
        title="Tournaments"
        description={showProvider
          ? "Live cricket series and the tournaments, leagues and series run on CricAll."
          : "Series, tournaments and leagues run on CricAll."}
        className="pb-0"
      />

      {/* One row from 640px (search + selects); on a phone the selects move into the Filters sheet. */}
      <ResponsiveFilters
        label="Filter tournaments"
        activeCount={filterCount}
        search={
          <Input
            type="search"
            aria-label="Search tournaments"
            placeholder="Search by name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        }
      >
        <LevelFilter />
        <AgeFilter />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={STATUS_FILTERS.map(({ key, label }) => ({
            value: key,
            label: key
              ? `${label} (${events.filter((event) => event.status === key).length})`
              : `Any status (${events.length})`,
          }))}
        />
        <FilterSelect
          label="Event type"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "", label: `Any type (${events.length})` },
            ...LOCAL_TYPES.map((type) => ({
              value: type,
              label: `${typeLabel(type)} (${events.filter((event) => event.eventType === type).length})`,
            })),
          ]}
        />
        <ClearFilters keys={URL_FILTER_KEYS} active={Boolean(statusFilter || filter)} onClear={clearOwnFilters} />
      </ResponsiveFilters>

      {showProvider && (
        <section aria-labelledby="provider-series" className="space-y-4">
          <SectionHeader
            id="provider-series"
            title="Current live series & tournaments"
            description="From the live cricket data provider."
            action={
              <Button variant="outline" onClick={loadData}>
                <Icon name="refresh" />
                Refresh
              </Button>
            }
          />

          {providerLoading && !providerSeries.length ? (
            <Loader label="Loading live series..." />
          ) : (providerError || apiStatus?.lastError) && !providerSeries.length ? (
            <ProviderErrorState
              title="Live cricket data unavailable"
              message={apiStatus?.lastError || providerError}
              onRetry={loadData}
            />
          ) : searchedCricSeries.length ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {searchedCricSeries.map((series) => <SeriesCard key={series.id} series={series} />)}
            </div>
          ) : (
            <EmptyState icon="search" title="No live series for this search." />
          )}
        </section>
      )}

      <section aria-labelledby={showProvider ? "local-series" : undefined} className="space-y-4">
        {showProvider ? <SectionHeader id="local-series" title="On CricAll" count={localEvents.length} /> : null}

        {localLoading ? (
          <Loader label="Loading tournaments..." />
        ) : localError ? (
          <ErrorState title="Tournaments did not load" description={localError} onRetry={loadData} />
        ) : localEvents.length ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {localEvents.map((event, index) => {
              const status = STATUS_BADGE[event.status] || STATUS_BADGE.upcoming;
              const champion = championByEvent.get(String(event._id));
              return (
                <Fragment key={event._id}>
                  {/* Z1 (§7): a full-width unit after whole rows of cards. */}
                  {adPositions.includes(index) ? (
                    <ListAd as="li" ordinal={adPositions.indexOf(index)} className="col-span-full" />
                  ) : null}
                  <li className="flex">
                    <EntityCard
                      as={Link}
                      to={`/series/${event.slug || event._id}`}
                      className="w-full"
                      title={event.name}
                      subtitle={typeLabel(event.eventType || "event")}
                      logo={event.logo}
                      badge={
                        <Badge data-testid={`local-status-${event._id}`} variant={status.variant}>
                          {status.label}
                        </Badge>
                      }
                      meta={[
                        { label: `${event.teams?.length || 0} teams`, icon: "users" },
                        { label: `${event.matches?.length || 0} matches`, icon: "bat" },
                        ...(event.startDate ? [{ label: formatStart(event.startDate), icon: "calendar" }] : []),
                      ]}
                    >
                      {champion ? (
                        <p data-testid={`local-champion-${event._id}`} className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                          <Icon name="trophy" />
                          <span className="truncate">Champions: <span className="font-semibold text-foreground">{champion}</span></span>
                        </p>
                      ) : null}
                    </EntityCard>
                  </li>
                </Fragment>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon="trophy"
            title={searchTerm || statusFilter || filter || filterCount ? "No tournaments match these filters." : "No tournaments yet."}
            description="Check back later for new series and tournaments."
          />
        )}
      </section>
    </div>
  );
}
