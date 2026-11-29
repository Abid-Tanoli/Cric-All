import React from "react";
import { Link } from "react-router-dom";
import { formatOvers, inningsOfTeam, longTeamName } from "../../utils/matchHelpers";

// T8.7 / docs/product/10-LOCAL-BROWSE.md §3.2: the phone Matches page (/live).
// Matches sit under their tournament, one full-width card per tournament, one
// row per match with big team names and scores. Live.jsx keeps the data, the
// tab windows and the filters; this file only lays them out.

export const TABS = [
  { key: "all", label: "All" },
  { key: "live", label: "Live" },
  { key: "upcoming", label: "Upcoming" },
  { key: "results", label: "Results" },
];

const EMPTY_TEXT = {
  all: "No live matches, recent results or matches coming up right now.",
  live: "No match is being played right now.",
  upcoming: "No matches today or tomorrow.",
  results: "No results from today or yesterday.",
};

const NOTHING_TEXT = "No matches yet. Check back soon.";
const NOTHING_FILTERED_TEXT = "No matches for these filters.";

const UPCOMING = new Set(["upcoming", "scheduled", "pending", "postponed"]);

/** The group a match belongs to: its tournament, else its series name, else "Other matches". */
export function tournamentOf(match) {
  const t = match?.tournament;
  if (t && typeof t === "object" && (t._id || t.name)) {
    return { key: String(t._id || t.name), name: t.name || t.shortName || "Tournament", to: t._id || t.slug ? `/series/${t.slug || t._id}` : null };
  }
  if (typeof t === "string" && t) return { key: t, name: match.series || "Tournament", to: `/series/${t}` };
  if (match?.series) return { key: `series:${match.series}`, name: match.series, to: null };
  return { key: "", name: "Other matches", to: null };
}

/** Groups in the order their first match appears, so a live match pulls its tournament up. */
export function groupByTournament(matches = []) {
  const groups = new Map();
  for (const match of matches) {
    const tournament = tournamentOf(match);
    if (!groups.has(tournament.key)) groups.set(tournament.key, { ...tournament, matches: [] });
    groups.get(tournament.key).matches.push(match);
  }
  return [...groups.values()];
}

function dayText(date, now) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day - today) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** "Today", "Sat 29 Nov"; a match still to start also gets its time. */
export function whenText(match, now = new Date()) {
  if (!match?.startAt) return "";
  const date = new Date(match.startAt);
  if (Number.isNaN(date.getTime())) return "";
  const day = dayText(date, now);
  if (!UPCOMING.has(match.status)) return day;
  return `${day}, ${date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function statusOf(match) {
  const status = String(match?.status || "");
  if (status.startsWith("innings")) return { text: "Innings break", live: true };
  if (status === "super_over") return { text: "Super over", live: true };
  if (status === "toss_done") return { text: "Toss done", live: true };
  if (status === "live" || status === "in_progress") return { text: "Live", live: true };
  if (status === "completed") return { text: "Result", live: false };
  if (status === "abandoned") return { text: "Abandoned", live: false };
  return { text: "Upcoming", live: false };
}

const badgeClass = (match, status) => {
  if (status.live) return "bg-red-700 text-white";
  if (match.status === "completed") return "bg-[var(--ui-text)] text-[var(--ui-surface)]";
  return "border border-[var(--ui-border)] text-[var(--ui-text)]";
};

function matchLabel(match) {
  if (match.stageLabel) return match.stageLabel;
  const number = match.matchNumber || match.seriesMatchNumber;
  return number ? `Match ${number}` : "";
}

function TeamLine({ match, team, index, live }) {
  const innings = inningsOfTeam(match, team, index);
  const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
  return (
    <li className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 truncate text-lg font-semibold text-[var(--ui-text)]">{longTeamName(team)}</span>
      {innings ? (
        <span className="shrink-0 text-right">
          <span className="text-xl font-bold tabular-nums text-[var(--ui-text)]">
            {innings.runs || 0}/{innings.wickets ?? 0}
          </span>
          {overs ? <span className="ml-1 text-base tabular-nums text-[var(--ui-text-muted)]">({overs} ov)</span> : null}
        </span>
      ) : live ? (
        <span className="shrink-0 text-base text-[var(--ui-text-muted)]">Yet to bat</span>
      ) : null}
    </li>
  );
}

export function MatchRow({ match }) {
  const status = statusOf(match);
  const meta = [matchLabel(match), match.venue, whenText(match)].filter(Boolean).join(" · ");
  // Only a finished match has a result line; a live one may carry a stale draft.
  const finished = match.status === "completed" || match.status === "abandoned";
  const resultLine = finished ? match.result?.description || match.resultText : "";
  return (
    <li>
      <Link to={`/match/${match._id}`} className="block px-4 py-3 hover:bg-[var(--ui-bg)] focus-visible:outline focus-visible:outline-3 focus-visible:outline-[var(--ui-focus)]">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-0.5 text-base font-bold ${badgeClass(match, status)}`}>{status.text}</span>
          {match.source === "manual" ? <span className="text-base text-[var(--ui-text-muted)]">Scorecard only</span> : null}
        </span>
        {meta ? <span className="mt-1 block text-base text-[var(--ui-text-muted)]">{meta}</span> : null}
        <ul className="mt-2 space-y-1">
          {(match.teams || []).slice(0, 2).map((team, index) => (
            <TeamLine key={team?._id || index} match={match} team={team} index={index} live={status.live} />
          ))}
        </ul>
        {resultLine ? <span className="mt-2 block text-base font-semibold text-[var(--ui-primary)]">{resultLine}</span> : null}
      </Link>
    </li>
  );
}

function TournamentGroup({ group, index }) {
  const headingId = `matches-group-${index}`;
  return (
    <section aria-labelledby={headingId} className="ui-card overflow-hidden !p-0">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--ui-divider)] px-4 py-2">
        <h2 id={headingId} className="ui-card__title min-w-0 break-words !m-0">
          {group.name}
        </h2>
        {group.to ? (
          <Link
            to={group.to}
            aria-label={`View tournament: ${group.name}`}
            className="flex min-h-[48px] shrink-0 items-center text-base font-semibold text-[var(--ui-primary)] underline underline-offset-4"
          >
            View tournament
          </Link>
        ) : null}
      </div>
      <ul className="divide-y divide-[var(--ui-divider)]">
        {group.matches.map((match) => (
          <MatchRow key={match._id} match={match} />
        ))}
      </ul>
    </section>
  );
}

/**
 * @param {object} props
 * @param {string} props.activeTab one of TABS' keys
 * @param {(key: string) => void} props.onTabChange
 * @param {object[]} props.live matches in play, in the order to show
 * @param {object[]} props.results today's and yesterday's results, newest first
 * @param {object[]} props.upcoming today's and tomorrow's matches, soonest first
 * @param {boolean} props.hasMatches whether the API returned any match at all
 * @param {boolean} props.filtered whether a level, age or place filter is on
 * @param {string|null} props.error
 * @param {React.ReactNode} props.filters level, age and place filters
 * @param {React.ReactNode} props.footer anything after the groups
 */
export default function SimpleMatches({ activeTab, onTabChange, live, results, upcoming, hasMatches, filtered, error, filters, footer }) {
  const rows = {
    all: [...live, ...results, ...upcoming],
    live,
    upcoming,
    results,
  }[activeTab] || [];
  const groups = groupByTournament(rows);

  return (
    <div className="min-h-screen bg-[var(--ui-bg)] text-[var(--ui-text)]">
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-4">
        <h1 className="text-2xl font-bold">Matches</h1>

        <div role="group" aria-label="Show matches" className="grid grid-cols-4 gap-1 rounded-[var(--ui-radius)] border border-[var(--ui-divider)] bg-[var(--ui-surface)] p-1">
          {TABS.map((tab) => {
            const pressed = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={pressed}
                onClick={() => onTabChange(tab.key)}
                className={`min-h-[48px] rounded-lg px-1 !text-base font-semibold ${
                  pressed ? "bg-[var(--ui-primary)] text-[var(--ui-on-primary)]" : "text-[var(--ui-text)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-3">{filters}</div>

        {error && !hasMatches ? (
          <p role="status" className="ui-card">
            {error}
          </p>
        ) : null}

        {groups.map((group, index) => (
          <TournamentGroup key={group.key || "other"} group={group} index={index} />
        ))}

        {!error && groups.length === 0 ? (
          <div className="ui-card text-center">
            <p>{hasMatches ? EMPTY_TEXT[activeTab] : filtered ? NOTHING_FILTERED_TEXT : NOTHING_TEXT}</p>
            <Link to="/tournaments" className="mt-2 inline-flex min-h-[48px] items-center text-base font-semibold text-[var(--ui-primary)] underline underline-offset-4">
              Browse tournaments
            </Link>
          </div>
        ) : null}

        {footer}
      </div>
    </div>
  );
}
