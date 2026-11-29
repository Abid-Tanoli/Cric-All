import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { teamShortName } from "../../utils/teamDisplay";
import { formatOvers, inningsOfTeam } from "../../utils/matchHelpers";
import { useCommunityConfig } from "../../community/CommunityConfigContext";
import { getFeed } from "../../services/communityApi";
import { postNames, timeAgo } from "../../community/communityConfig";
import GlobalSearch from "../../components/GlobalSearch";
import BlogGallery from "../../components/BlogGallery";
import AdSlot from "../../components/ads/AdSlot";

// T8.4 / docs/product/10-LOCAL-BROWSE.md §3.1: the public Home, phone first.
// Cricinfo's order adapted to local cricket: tournament chips with counts, one
// side-scrolling score strip (live, then results, then next), one big button,
// tournaments, community, stories.

const LIVE = new Set(["live", "in_progress", "toss_done", "innings-break", "innings_break"]);
const NEXT = new Set(["upcoming", "scheduled", "pending"]);
const STRIP_MAX = 12;
const RESULTS_MAX = 6;
const ALL = "all";

const time = (value, fallback) => {
  const t = new Date(value || "").getTime();
  return Number.isNaN(t) ? fallback : t;
};

/** The tournament a match belongs to, as { key, id, name }; key is null for none. */
export function tournamentOf(match) {
  const t = match?.tournament;
  if (t && typeof t === "object" && (t._id || t.name)) return { key: String(t._id || t.name), id: t._id || null, name: t.name || "Tournament" };
  if (typeof t === "string" && t) return { key: t, id: t, name: match.series || "Tournament" };
  if (match?.series) return { key: `series:${match.series}`, id: null, name: match.series };
  return { key: null, id: null, name: "" };
}

/** Live first, then the latest results, then the next matches by start time. */
export function stripMatches(matches = []) {
  const live = matches.filter((m) => LIVE.has(m.status));
  const results = matches
    .filter((m) => m.status === "completed")
    .sort((a, b) => time(b.startAt, 0) - time(a.startAt, 0))
    .slice(0, RESULTS_MAX);
  const next = matches.filter((m) => NEXT.has(m.status)).sort((a, b) => time(a.startAt, 8.64e15) - time(b.startAt, 8.64e15));
  return [...live, ...results, ...next].slice(0, STRIP_MAX);
}

function whenLabel(value, now = new Date()) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "Date to be set";
  const clock = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day - today) / 86400000);
  if (diff === 0) return `Today, ${clock}`;
  if (diff === 1) return `Tomorrow, ${clock}`;
  return `${date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${clock}`;
}

function status(match) {
  if (LIVE.has(match.status)) {
    return { text: String(match.status).startsWith("innings") ? "Innings break" : "Live", className: "bg-red-700 text-white" };
  }
  if (match.status === "completed") return { text: "Result", className: "bg-[var(--ui-text)] text-[var(--ui-surface)]" };
  if (match.status === "abandoned") return { text: "Abandoned", className: "bg-[var(--ui-divider)] text-[var(--ui-text)]" };
  return { text: whenLabel(match.startAt), className: "border border-[var(--ui-border)] text-[var(--ui-text)]" };
}

function ScoreCard({ match }) {
  const badge = status(match);
  const tournament = tournamentOf(match);
  const meta = [match.matchNumber ? `Match ${match.matchNumber}` : match.title, match.venue].filter(Boolean).join(" • ");
  return (
    <li className="w-[17.5rem] shrink-0 snap-start">
      <article className="flex h-full flex-col rounded-2xl border border-[var(--ui-divider)] bg-[var(--ui-surface)]">
        <Link to={`/match/${match._id}`} className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold ${badge.className}`}>{badge.text}</span>
            {match.source === "manual" ? <span className="truncate text-sm text-[var(--ui-text-muted)]">Scorecard only</span> : null}
          </div>
          {meta ? <p className="truncate text-sm text-[var(--ui-text-muted)]">{meta}</p> : null}
          <ul className="space-y-1">
            {(match.teams || []).slice(0, 2).map((team, index) => {
              const innings = inningsOfTeam(match, team, index);
              const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
              return (
                <li key={team?._id || index} className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-base font-semibold text-[var(--ui-text)]">{teamShortName(team)}</span>
                  {innings ? (
                    <span className="shrink-0 text-base font-bold tabular-nums text-[var(--ui-text)]">
                      {overs ? <span className="mr-1 text-sm font-normal text-[var(--ui-text-muted)]">({overs})</span> : null}
                      {innings.runs || 0}/{innings.wickets ?? 0}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {/* Only a finished match has a result line; a live one may carry a stale draft. */}
          {(match.status === "completed" || match.status === "abandoned") && match.result?.description ? (
            <p className="text-sm font-semibold text-[var(--ui-primary)]">{match.result.description}</p>
          ) : null}
        </Link>
        {tournament.id ? (
          <div className="flex items-center justify-between gap-2 border-t border-[var(--ui-divider)] px-4">
            <span className="min-w-0 truncate text-sm text-[var(--ui-text-muted)]">{tournament.name}</span>
            <Link to={`/series/${tournament.id}/table`} className="flex min-h-[48px] shrink-0 items-center text-sm font-semibold text-[var(--ui-primary)] underline underline-offset-4">
              Table
            </Link>
          </div>
        ) : null}
      </article>
    </li>
  );
}

function CommunityPreview() {
  const { enabled } = useCommunityConfig();
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    getFeed({ limit: 3 })
      .then((data) => {
        if (!cancelled) setPosts(Array.isArray(data?.posts) ? data.posts.slice(0, 3) : []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  // An empty feed stays hidden, like the Community link (siteSections.js).
  if (!enabled || posts.length === 0) return null;
  return (
    <section aria-labelledby="home-community" className="ui-card">
      <h2 id="home-community" className="ui-card__title">
        Community
      </h2>
      <ul className="divide-y divide-[var(--ui-divider)]">
        {posts.map((post) => {
          const { authorName } = postNames(post);
          const text = String(post.title || post.body || "").trim();
          return (
            <li key={post._id}>
              <Link to={`/community/post/${post._id}`} className="block py-3">
                <span className="block text-base font-semibold text-[var(--ui-text)]">{text.length > 90 ? `${text.slice(0, 90)}…` : text || "Photo"}</span>
                <span className="block text-sm text-[var(--ui-text-muted)]">
                  {[authorName, timeAgo(post.createdAt)].filter(Boolean).join(" · ")}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link to="/community" className="ui-button ui-button--secondary ui-button--block mt-2">
        <span className="ui-button__label">Open Community</span>
      </Link>
    </section>
  );
}

export default function SimpleHome({ matches = [], loading = false, tournaments = [], user = null }) {
  const [filter, setFilter] = useState(ALL);
  const strip = useMemo(() => stripMatches(matches), [matches]);

  // One chip per tournament that has a match in the strip, with its count.
  const chips = useMemo(() => {
    const byKey = new Map();
    for (const match of strip) {
      const t = tournamentOf(match);
      if (!t.key) continue;
      const entry = byKey.get(t.key) || { key: t.key, name: t.name, count: 0 };
      entry.count += 1;
      byKey.set(t.key, entry);
    }
    return [...byKey.values()];
  }, [strip]);

  const active = filter !== ALL && chips.some((chip) => chip.key === filter) ? filter : ALL;
  const shown = active === ALL ? strip : strip.filter((match) => tournamentOf(match).key === active);

  return (
    <div className="min-h-screen bg-[var(--ui-bg)] text-[var(--ui-text)]">
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-4">
        <h1 className="sr-only">Local cricket live scores</h1>

        {chips.length > 0 ? (
          <div role="group" aria-label="Tournaments" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {[{ key: ALL, name: "All", count: strip.length }, ...chips].map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-pressed={chip.key === active}
                onClick={() => setFilter(chip.key)}
                className={`min-h-[48px] max-w-[16rem] shrink-0 truncate rounded-full border px-4 text-base font-semibold ${
                  chip.key === active
                    ? "border-transparent bg-[var(--ui-primary)] text-[var(--ui-on-primary)]"
                    : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                }`}
              >
                {chip.name} ({chip.count})
              </button>
            ))}
          </div>
        ) : null}

        <section aria-label="Matches">
          {loading && strip.length === 0 ? (
            <p className="text-base text-[var(--ui-text-muted)]">Loading matches…</p>
          ) : shown.length === 0 ? (
            <p className="ui-card text-base">No live or upcoming matches right now.</p>
          ) : (
            <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
              {shown.map((match) => (
                <ScoreCard key={match._id} match={match} />
              ))}
            </ul>
          )}
          <Link to="/live" className="mt-1 inline-flex min-h-[48px] items-center text-base font-semibold text-[var(--ui-primary)] underline underline-offset-4">
            All matches
          </Link>
        </section>

        <section aria-labelledby="home-score" className="ui-card">
          <h2 id="home-score" className="ui-card__title">
            {user ? "Score your match" : "Score your match free"}
          </h2>
          <p>Ball by ball on your phone. The scorecard, points table and player records fill themselves.</p>
          <Link to={user ? "/organization" : "/register"} className="ui-button ui-button--primary ui-button--block mt-3">
            <span className="ui-button__label">{user ? "Open My club" : "Join free"}</span>
          </Link>
        </section>

        <GlobalSearch />

        {tournaments.length > 0 ? (
          <section aria-labelledby="home-tournaments" className="ui-card">
            <h2 id="home-tournaments" className="ui-card__title">
              Tournaments
            </h2>
            <ul className="divide-y divide-[var(--ui-divider)]">
              {tournaments.slice(0, 5).map((t) => (
                <li key={t._id}>
                  <Link to={`/series/${t.slug || t._id}`} className="flex min-h-[56px] items-center justify-between gap-3 text-base font-semibold text-[var(--ui-text)]">
                    <span className="min-w-0 truncate">{t.name}</span>
                    <span aria-hidden="true" className="text-xl text-[var(--ui-text-muted)]">›</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link to="/tournaments" className="mt-1 inline-flex min-h-[48px] items-center text-base font-semibold text-[var(--ui-primary)] underline underline-offset-4">
              All tournaments
            </Link>
          </section>
        ) : null}

        {/* Ads stay below the fold and away from scoring (AdSlot decides). */}
        <AdSlot />

        <CommunityPreview />

        <section aria-labelledby="home-stories">
          <h2 id="home-stories" className="mb-2 text-xl font-bold">
            Stories
          </h2>
          <BlogGallery category="General" />
        </section>
      </div>
    </div>
  );
}
