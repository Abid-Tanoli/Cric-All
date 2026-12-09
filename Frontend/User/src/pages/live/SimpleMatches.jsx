import React from "react";
import { Link } from "react-router-dom";
import { formatOvers, idOf, inningsOfTeam, longTeamName, sameId, startedInnings } from "../../utils/matchHelpers";
import LevelFilter from "../../components/LevelFilter";
import AgeFilter from "../../components/AgeFilter";
import LocationFilters from "../../components/LocationFilters";
import { LOCATION_FILTER_LEVELS } from "../../utils/locationFilterLevels";
import { ClearFilters } from "../../components/FilterBar";
import useFilterCount from "../../hooks/useFilterCount";
import { EmptyState, ErrorState, MatchRow, PageHeader, ResponsiveFilters, Segmented } from "@shared/ui/patterns";
import { groupByTournament, whenText } from "./matchGroups";

// T8.7 / docs/product/10-LOCAL-BROWSE.md §3.2: the Matches page (/live).
// Matches sit under their tournament, one card per tournament, one row per
// match with big team names and scores. Live.jsx keeps the data, the tab
// windows and the API filters; this file lays out the page (template A:
// PageHeader, Segmented, filters, list), built from the shared patterns.

const TABS = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "upcoming", label: "Upcoming" },
  { value: "results", label: "Results" },
];

const EMPTY_TEXT = {
  all: "No live matches, recent results or matches coming up right now.",
  live: "No match is being played right now.",
  upcoming: "No matches today or tomorrow.",
  results: "No results from today or yesterday.",
};

const FILTER_KEYS = ["orgType", "ageGroup", ...LOCATION_FILTER_LEVELS];

const NOTHING_TEXT = "No matches yet. Check back soon.";
const NOTHING_FILTERED_TEXT = "No matches for these filters.";

/** The row's status for MatchRow, and its badge when it is not plain Live / Upcoming. */
function statusOf(match) {
  const status = String(match?.status || "");
  if (status.startsWith("innings")) return { status: "live", label: "Innings break" };
  if (status === "super_over") return { status: "live", label: "Super over" };
  if (status === "toss_done") return { status: "live", label: "Toss done" };
  if (status === "live" || status === "in_progress") return { status: "live" };
  if (status === "completed") return { status: "result", label: "Result" };
  if (status === "abandoned") return { status: "result", label: "Abandoned" };
  return { status: "upcoming" };
}

function matchLabel(match) {
  if (match.stageLabel) return match.stageLabel;
  const number = match.matchNumber || match.seriesMatchNumber;
  return number ? `Match ${number}` : "";
}

/** MatchRow's team lines: a match that has not started has no 0/0. */
function teamLines(match, finished) {
  const winner = finished ? idOf(match.result?.winner || match.winner) : "";
  return (match.teams || []).slice(0, 2).map((team, index) => {
    const innings = startedInnings(inningsOfTeam(match, team, index));
    const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
    return {
      name: longTeamName(team),
      logo: team?.logo,
      score: innings ? `${innings.runs || 0}/${innings.wickets ?? 0}` : undefined,
      overs: overs ? `${overs} ov` : undefined,
      won: winner ? sameId(team, winner) : undefined,
    };
  });
}

function MatchItem({ match }) {
  const { status, label } = statusOf(match);
  const meta = [matchLabel(match), match.venue, whenText(match)].filter(Boolean).join(" · ");
  // Only a finished match has a result line; a live one may carry a stale draft.
  const finished = match.status === "completed" || match.status === "abandoned";
  const resultLine = finished ? match.result?.description || match.resultText : "";
  return (
    <li>
      <MatchRow
        as={Link}
        to={`/match/${match._id}`}
        inset
        status={status}
        statusLabel={label}
        note={match.source === "manual" ? "Scorecard only" : undefined}
        meta={meta}
        teams={teamLines(match, finished)}
        result={resultLine}
      />
    </li>
  );
}

function TournamentGroup({ group, index }) {
  const headingId = `matches-group-${index}`;
  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border px-4 py-2">
        <h2 id={headingId} className="min-w-0 break-words font-display text-title-card font-semibold text-foreground">
          {group.name}
        </h2>
        {group.to ? (
          <Link
            to={group.to}
            aria-label={`View tournament: ${group.name}`}
            className="flex min-h-12 shrink-0 items-center font-semibold text-link underline-offset-4 hover:underline"
          >
            View tournament
          </Link>
        ) : null}
      </div>
      <ul className="divide-y divide-border">
        {group.matches.map((match) => (
          <MatchItem key={match._id} match={match} />
        ))}
      </ul>
    </section>
  );
}

/**
 * @param {object} props
 * @param {string} props.activeTab one of TABS' values
 * @param {(key: string) => void} props.onTabChange
 * @param {object[]} props.live matches in play, in the order to show
 * @param {object[]} props.results today's and yesterday's results, newest first
 * @param {object[]} props.upcoming today's and tomorrow's matches, soonest first
 * @param {boolean} props.hasMatches whether the API returned any match at all
 * @param {boolean} props.filtered whether a level, age or place filter is on
 * @param {string|null} props.error
 * @param {React.ReactNode} props.footer anything after the groups
 */
export default function SimpleMatches({ activeTab, onTabChange, live, results, upcoming, hasMatches, filtered, error, footer }) {
  const filterCount = useFilterCount(FILTER_KEYS);
  const rows = {
    all: [...live, ...results, ...upcoming],
    live,
    upcoming,
    results,
  }[activeTab] || [];
  const groups = groupByTournament(rows);

  return (
    <div className="page-container space-y-4 pb-8">
      <PageHeader title="Matches" description="Live scores, today's results and the matches coming up." className="pb-0" />

      {/* What to show: a neutral switch (Tape Yellow is for the main action). */}
      <Segmented label="Show matches" options={TABS} value={activeTab} onChange={onTabChange} />

      {/* Level, age, place: one row from 640px, a sheet on phones; all keep their state in the URL. */}
      <ResponsiveFilters label="Filter matches" activeCount={filterCount}>
        <LevelFilter />
        <AgeFilter />
        <LocationFilters />
        <ClearFilters keys={FILTER_KEYS} />
      </ResponsiveFilters>

      <div className="min-w-0 space-y-4">
        {error && !hasMatches ? <ErrorState title="Scores did not load" description={error} /> : null}

        {/* One card per tournament; two columns from 1024px so wide screens are used. */}
        {groups.length > 0 ? (
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            {groups.map((group, index) => (
              <TournamentGroup key={group.key || "other"} group={group} index={index} />
            ))}
          </div>
        ) : null}

        {!error && groups.length === 0 ? (
          <EmptyState
            icon="calendar"
            title={hasMatches ? EMPTY_TEXT[activeTab] : filtered ? NOTHING_FILTERED_TEXT : NOTHING_TEXT}
            action={
              <Link to="/tournaments" className="inline-flex min-h-12 items-center font-semibold text-link underline underline-offset-4">
                Browse tournaments
              </Link>
            }
          />
        ) : null}

        {footer}
      </div>
    </div>
  );
}
