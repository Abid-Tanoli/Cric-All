import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { teamShortName } from "../../utils/teamDisplay";
import { formatOvers, inningsOfTeam } from "../../utils/matchHelpers";
import { ORG_TYPES } from "@shared/orgTypes.js";
import { useCommunityConfig } from "../../community/CommunityConfigContext";
import { getFeed } from "../../services/communityApi";
import { postNames, timeAgo } from "../../community/communityConfig";
import GlobalSearch from "../../components/GlobalSearch";
import BlogGallery from "../../components/BlogGallery";
import AdSlot from "../../components/ads/AdSlot";

// T8.4: CricAll's own phone Home (docs/product/10-LOCAL-BROWSE.md §3.1).
// Big-site ideas were only a starting point; this page is built for local
// cricket and for people who read little: one hero with one button, stacked
// full-width sections (live, coming up, results), big scores and full team
// names, and the local levels (club, school, college...) as tiles.

const LIVE = new Set(["live", "in_progress", "toss_done", "innings-break", "innings_break"]);
const NEXT = new Set(["upcoming", "scheduled", "pending"]);
const SHOWN = 4;

const time = (value, fallback) => {
  const t = new Date(value || "").getTime();
  return Number.isNaN(t) ? fallback : t;
};

/** Live matches, the next ones by start time, and the latest results. */
export function homeSections(matches = []) {
  return {
    live: matches.filter((m) => LIVE.has(m.status)),
    next: matches.filter((m) => NEXT.has(m.status)).sort((a, b) => time(a.startAt, 8.64e15) - time(b.startAt, 8.64e15)),
    results: matches.filter((m) => m.status === "completed").sort((a, b) => time(b.startAt, 0) - time(a.startAt, 0)),
  };
}

const tournamentName = (match) => (match?.tournament && typeof match.tournament === "object" ? match.tournament.name : "") || match?.series || "";
const fullName = (team) => team?.name || teamShortName(team) || "TBD";

// The levels that matter locally (orgTypes.js), as "find your team" tiles.
const PLURAL = {
  local_club: "Local clubs",
  registered_club: "Registered clubs",
  school: "Schools",
  college: "Colleges",
  university: "Universities",
  company: "Companies",
};
export const LEVEL_TILES = Object.keys(PLURAL).map((value) => ({
  value,
  label: PLURAL[value],
  icon: ORG_TYPES.find((t) => t.value === value)?.icon || "",
}));

function Initials({ team }) {
  return (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ui-bg)] text-sm font-bold text-[var(--ui-text)]">
      {teamShortName(team).slice(0, 3)}
    </span>
  );
}

function LiveCard({ match }) {
  const breakTime = String(match.status).startsWith("innings");
  return (
    <li className="ui-card">
      <p className="flex items-center gap-2 text-sm font-semibold text-red-700">
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />
        {breakTime ? "Innings break" : "Live now"}
        {tournamentName(match) ? <span className="truncate font-normal text-[var(--ui-text-muted)]">· {tournamentName(match)}</span> : null}
      </p>
      <ul className="mt-3 space-y-3">
        {(match.teams || []).slice(0, 2).map((team, index) => {
          const innings = inningsOfTeam(match, team, index);
          const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
          return (
            <li key={team?._id || index} className="flex items-center gap-3">
              <Initials team={team} />
              <span className="min-w-0 flex-1 truncate text-lg font-semibold text-[var(--ui-text)]">{fullName(team)}</span>
              {innings ? (
                <span className="shrink-0 text-right">
                  <span className="block text-2xl font-bold tabular-nums leading-none text-[var(--ui-text)]">
                    {innings.runs || 0}/{innings.wickets ?? 0}
                  </span>
                  {overs ? <span className="block text-sm text-[var(--ui-text-muted)]">{overs} overs</span> : null}
                </span>
              ) : (
                <span className="shrink-0 text-sm text-[var(--ui-text-muted)]">Yet to bat</span>
              )}
            </li>
          );
        })}
      </ul>
      <Link to={`/match/${match._id}`} className="ui-button ui-button--primary ui-button--block mt-4">
        <span className="ui-button__label">Follow live</span>
      </Link>
    </li>
  );
}

function DateBlock({ value }) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) {
    return <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--ui-bg)] text-sm text-[var(--ui-text-muted)]">TBC</span>;
  }
  return (
    <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-[var(--ui-bg)] leading-tight">
      <span className="text-xl font-bold text-[var(--ui-text)]">{date.getDate()}</span>
      <span className="text-sm text-[var(--ui-text-muted)]">{date.toLocaleDateString(undefined, { month: "short" })}</span>
    </span>
  );
}

function NextRow({ match }) {
  const [a, b] = match.teams || [];
  const date = new Date(match.startAt || "");
  const when = Number.isNaN(date.getTime()) ? "" : date.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  return (
    <li>
      <Link to={`/match/${match._id}`} className="flex items-center gap-3 py-3">
        <DateBlock value={match.startAt} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold text-[var(--ui-text)]">
            {fullName(a)} v {fullName(b)}
          </span>
          <span className="block truncate text-sm text-[var(--ui-text-muted)]">{[when, tournamentName(match), match.venue].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
    </li>
  );
}

function ResultRow({ match }) {
  const [a, b] = match.teams || [];
  return (
    <li>
      <Link to={`/match/${match._id}`} className="block py-3">
        <span className="block truncate text-base font-semibold text-[var(--ui-text)]">
          {fullName(a)} v {fullName(b)}
        </span>
        {match.result?.description ? <span className="block text-base text-[var(--ui-primary)]">{match.result.description}</span> : null}
        <span className="block truncate text-sm text-[var(--ui-text-muted)]">
          {[tournamentName(match), match.source === "manual" ? "Scorecard only" : ""].filter(Boolean).join(" · ")}
        </span>
      </Link>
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
                <span className="block text-sm text-[var(--ui-text-muted)]">{[authorName, timeAgo(post.createdAt)].filter(Boolean).join(" · ")}</span>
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

function Section({ id, title, children, more = null }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-xl font-bold text-[var(--ui-text)]">
        {title}
      </h2>
      {children}
      {more}
    </section>
  );
}

const moreLink = (to, label) => (
  <Link to={to} className="mt-1 inline-flex min-h-[48px] items-center text-base font-semibold text-[var(--ui-primary)] underline underline-offset-4">
    {label}
  </Link>
);

export default function SimpleHome({ matches = [], loading = false, tournaments = [], user = null }) {
  const { live, next, results } = useMemo(() => homeSections(matches), [matches]);
  const summary = [
    live.length ? `${live.length} live now` : "",
    next.length ? `${next.length} coming up` : "",
    results.length ? `${results.length} results` : "",
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[var(--ui-bg)] text-[var(--ui-text)]">
      {/* Phone: one column in the original order. Desktop (lg+): matches on the
          left, team finder / search / tournaments / community on the right. */}
      <div className="page-container space-y-6 py-4 lg:py-6">
        <section aria-labelledby="home-hero" className="rounded-2xl bg-[#0a0e14] p-5 text-white">
          <h1 id="home-hero" className="text-2xl font-bold">
            Local cricket, live
          </h1>
          <p className="mt-1 text-base text-slate-300">
            {loading && matches.length === 0
              ? "Loading matches…"
              : summary.length
                ? summary.join(" · ")
                : "Clubs, schools and colleges score their matches here, ball by ball."}
          </p>
          <Link to={user ? "/organization" : "/register"} className="ui-button ui-button--primary ui-button--block mt-4">
            <span className="ui-button__label">{user ? "Open My club" : "Score your match free"}</span>
          </Link>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start wide:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
        {live.length > 0 ? (
          <Section id="home-live" title="Live now">
            <ul className="grid gap-3 md:grid-cols-2">
              {live.map((match) => (
                <LiveCard key={match._id} match={match} />
              ))}
            </ul>
          </Section>
        ) : null}

        {next.length > 0 ? (
          <Section id="home-next" title="Coming up" more={moreLink("/live", "All matches")}>
            <ul className="ui-card divide-y divide-[var(--ui-divider)] !py-0">
              {next.slice(0, SHOWN).map((match) => (
                <NextRow key={match._id} match={match} />
              ))}
            </ul>
          </Section>
        ) : null}

        {results.length > 0 ? (
          <Section id="home-results" title="Latest results" more={moreLink("/live", "All results")}>
            <ul className="ui-card divide-y divide-[var(--ui-divider)] !py-0">
              {results.slice(0, SHOWN).map((match) => (
                <ResultRow key={match._id} match={match} />
              ))}
            </ul>
          </Section>
        ) : null}

        {!loading && matches.length === 0 ? <p className="ui-card text-base">No matches yet. Be the first club to score one.</p> : null}
        </div>

        <aside className="min-w-0 space-y-6" aria-label="Find teams and tournaments">

        <Section id="home-levels" title="Find your team">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
            {LEVEL_TILES.map((tile) => (
              <li key={tile.value}>
                <Link
                  to={`/teams?orgType=${tile.value}`}
                  className="flex min-h-[64px] items-center gap-2 rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 text-base font-semibold text-[var(--ui-text)]"
                >
                  <span aria-hidden="true" className="text-xl">
                    {tile.icon}
                  </span>
                  {tile.label}
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <GlobalSearch />

        {tournaments.length > 0 ? (
          <Section id="home-tournaments" title="Tournaments" more={moreLink("/tournaments", "All tournaments")}>
            <ul className="ui-card divide-y divide-[var(--ui-divider)] !py-0">
              {tournaments.slice(0, 5).map((t) => (
                <li key={t._id}>
                  <Link to={`/series/${t.slug || t._id}`} className="flex min-h-[56px] items-center justify-between gap-3 text-base font-semibold text-[var(--ui-text)]">
                    <span className="min-w-0 truncate">{t.name}</span>
                    <span aria-hidden="true" className="text-xl text-[var(--ui-text-muted)]">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <CommunityPreview />
        </aside>
        </div>

        {/* Ads stay below the fold and away from scoring (AdSlot decides). */}
        <AdSlot />

        <Section id="home-stories" title="Stories">
          <BlogGallery category="General" />
        </Section>
      </div>
    </div>
  );
}
