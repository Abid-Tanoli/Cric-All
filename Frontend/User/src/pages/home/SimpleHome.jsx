import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { teamShortName } from "../../utils/teamDisplay";
import { formatOvers, inningsOfTeam, startedInnings } from "../../utils/matchHelpers";
import { ORG_TYPES } from "@shared/orgTypes.js";
import { useCommunityConfig } from "../../community/CommunityConfigContext";
import { getFeed } from "../../services/communityApi";
import { postNames, timeAgo } from "../../community/communityConfig";
import GlobalSearch from "../../components/GlobalSearch";
import BlogGallery from "../../components/BlogGallery";
import AdSlot from "../../components/ads/AdSlot";
import { Badge, Button, Card, CardTitle, Skeleton } from "@shared/ui/shadcn";
import { Icon } from "@shared/ui/icons";

// T8.4: CricAll's own phone Home (docs/product/10-LOCAL-BROWSE.md §3.1).
// Big-site ideas were only a starting point; this page is built for local
// cricket and for people who read little: one hero with one button, stacked
// full-width sections (live, coming up, results), big scores and full team
// names, and the local levels (club, school, college...) as tiles.

const LIVE = new Set(["live", "in_progress", "toss_done", "innings-break", "innings_break"]);
const NEXT = new Set(["upcoming", "scheduled", "pending"]);
const SHOWN = 4;
// Keyboard focus ring for the plain list-row links (kit Buttons have their own).
const ROW_LINK = "rounded-md outline-none hover:bg-ui-divider/40 focus-visible:ring-2 focus-visible:ring-ui-focus";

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
    <span aria-hidden="true" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ui-bg text-sm font-bold text-ui-text @[16rem]:flex">
      {teamShortName(team).slice(0, 3)}
    </span>
  );
}

function LiveCard({ match }) {
  const breakTime = String(match.status).startsWith("innings");
  return (
    <li className="min-w-0">
      {/* @container: the card sizes its own text, in a one-column phone list or a three-column desktop grid. */}
      <Card className="@container h-full gap-0">
      <p className="flex min-w-0 items-center gap-2 text-sm font-semibold">
        <Badge variant="destructive" className="gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-current" />
          {breakTime ? "Innings break" : "Live now"}
        </Badge>
        {tournamentName(match) ? <span className="truncate font-normal text-ui-muted">· {tournamentName(match)}</span> : null}
      </p>
      <ul className="mt-3 space-y-3">
        {(match.teams || []).slice(0, 2).map((team, index) => {
          const innings = startedInnings(inningsOfTeam(match, team, index));
          const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
          return (
            <li key={team?._id || index} className="flex items-center gap-3">
              <Initials team={team} />
              <span className="min-w-0 flex-1 truncate text-base font-semibold text-ui-text @sm:text-lg">{fullName(team)}</span>
              {innings ? (
                <span className="shrink-0 text-right">
                  <span className="block font-display text-score font-bold tabular-nums text-ui-text">
                    {innings.runs || 0}/{innings.wickets ?? 0}
                  </span>
                  {overs ? <span className="block text-sm text-ui-muted">{overs} overs</span> : null}
                </span>
              ) : (
                <span className="shrink-0 text-sm text-ui-muted">Yet to bat</span>
              )}
            </li>
          );
        })}
      </ul>
      <Button asChild size="lg" className="mt-4 w-full">
        <Link to={`/match/${match._id}`}>Follow live</Link>
      </Button>
      </Card>
    </li>
  );
}

function DateBlock({ value }) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) {
    return <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-ui-bg text-sm text-ui-muted">TBC</span>;
  }
  return (
    <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-ui-bg leading-tight">
      <span className="text-xl font-bold text-ui-text">{date.getDate()}</span>
      <span className="text-sm text-ui-muted">{date.toLocaleDateString(undefined, { month: "short" })}</span>
    </span>
  );
}

function NextRow({ match }) {
  const [a, b] = match.teams || [];
  const date = new Date(match.startAt || "");
  const when = Number.isNaN(date.getTime()) ? "" : date.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  return (
    <li>
      <Link to={`/match/${match._id}`} className={`flex items-center gap-3 py-3 ${ROW_LINK}`}>
        <DateBlock value={match.startAt} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold text-ui-text">
            {fullName(a)} v {fullName(b)}
          </span>
          <span className="block truncate text-sm text-ui-muted">{[when, tournamentName(match), match.venue].filter(Boolean).join(" · ")}</span>
        </span>
      </Link>
    </li>
  );
}

function ResultRow({ match }) {
  const [a, b] = match.teams || [];
  return (
    <li>
      <Link to={`/match/${match._id}`} className={`block py-3 ${ROW_LINK}`}>
        <span className="block truncate text-base font-semibold text-ui-text">
          {fullName(a)} v {fullName(b)}
        </span>
        {match.result?.description ? <span className="block text-base text-ui-accent">{match.result.description}</span> : null}
        <span className="block truncate text-sm text-ui-muted">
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

  // An empty feed stays off Home (the Community link in the navigation shows as
  // soon as the switch is on; an empty card here would only be clutter).
  if (!enabled || posts.length === 0) return null;
  return (
    <section aria-labelledby="home-community">
    <Card className="gap-2">
      <CardTitle as="h2" id="home-community">
        Community
      </CardTitle>
      <ul className="divide-y divide-ui-divider">
        {posts.map((post) => {
          const { authorName } = postNames(post);
          const text = String(post.title || post.body || "").trim();
          return (
            <li key={post._id}>
              <Link to={`/community/post/${post._id}`} className={`block py-3 ${ROW_LINK}`}>
                <span className="block text-base font-semibold text-ui-text">{text.length > 90 ? `${text.slice(0, 90)}…` : text || "Photo"}</span>
                <span className="block text-sm text-ui-muted">{[authorName, timeAgo(post.createdAt)].filter(Boolean).join(" · ")}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Button asChild variant="outline" size="lg" className="w-full">
        <Link to="/community">Open Community</Link>
      </Button>
    </Card>
    </section>
  );
}

function Section({ id, title, children, more = null }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 text-xl font-bold text-ui-text">
        {title}
      </h2>
      {children}
      {more}
    </section>
  );
}

const moreLink = (to, label) => (
  <Button asChild variant="link" className="mt-1 min-h-12 px-0 underline">
    <Link to={to}>{label}</Link>
  </Button>
);

export default function SimpleHome({ matches = [], loading = false, tournaments = [], user = null }) {
  const { live, next, results } = useMemo(() => homeSections(matches), [matches]);
  const summary = [
    live.length ? `${live.length} live now` : "",
    next.length ? `${next.length} coming up` : "",
    results.length ? `${results.length} results` : "",
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-ui-bg text-ui-text">
      {/* Phone: one column in the original order. Desktop (lg+): matches on the
          left, team finder / search / tournaments / community on the right. */}
      <div className="page-container space-y-6 py-4 lg:py-6">
        <section aria-labelledby="home-hero" className="rounded-2xl bg-night p-5 text-night-foreground">
          <h1 id="home-hero" className="text-2xl font-bold">
            Local cricket, live
          </h1>
          <p className="mt-1 text-base text-night-muted">
            {loading && matches.length === 0
              ? "Loading matches…"
              : summary.length
                ? summary.join(" · ")
                : "Clubs, schools and colleges score their matches here, ball by ball."}
          </p>
          <Button asChild size="lg" className="mt-4 w-full lg:w-auto">
            <Link to={user ? "/organization" : "/register"}>{user ? "Open My club" : "Score your match free"}</Link>
          </Button>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start wide:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-6">
        {/* While the first load runs, hold roughly the space a live card and the coming-up list
            take, so the sections below do not jump down when matches arrive. */}
        {loading && matches.length === 0 ? (
          <div aria-hidden="true" data-testid="home-matches-skeleton" className="space-y-6">
            <div className="space-y-3">
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-56 w-full" />
            </div>
            <div className="space-y-3">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-44 w-full" />
            </div>
          </div>
        ) : null}

        {live.length > 0 ? (
          <Section id="home-live" title="Live now">
            {/* One live match takes the full width; two or more share columns. */}
            <ul className={`grid gap-3 ${live.length > 1 ? "md:grid-cols-2" : ""}`}>
              {live.map((match) => (
                <LiveCard key={match._id} match={match} />
              ))}
            </ul>
          </Section>
        ) : null}

        {next.length > 0 ? (
          <Section id="home-next" title="Coming up" more={moreLink("/live", "All matches")}>
            <Card className="gap-0 py-0 sm:py-0">
            <ul className="divide-y divide-ui-divider">
              {next.slice(0, SHOWN).map((match) => (
                <NextRow key={match._id} match={match} />
              ))}
            </ul>
            </Card>
          </Section>
        ) : null}

        {results.length > 0 ? (
          <Section id="home-results" title="Latest results" more={moreLink("/live", "All results")}>
            <Card className="gap-0 py-0 sm:py-0">
            <ul className="divide-y divide-ui-divider">
              {results.slice(0, SHOWN).map((match) => (
                <ResultRow key={match._id} match={match} />
              ))}
            </ul>
            </Card>
          </Section>
        ) : null}

        {!loading && matches.length === 0 ? <Card><p className="text-base">No matches yet. Be the first club to score one.</p></Card> : null}
        </div>

        <aside className="min-w-0 space-y-6" aria-label="Find teams and tournaments">

        <Section id="home-levels" title="Find your team">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
            {LEVEL_TILES.map((tile) => (
              <li key={tile.value}>
                <Link
                  to={`/teams?orgType=${tile.value}`}
                  className="flex min-h-16 items-center gap-2 rounded-ui border border-ui-divider bg-ui-surface px-3 text-base font-semibold text-ui-text shadow-sm outline-none transition-colors hover:border-ui-border hover:bg-ui-divider/40 focus-visible:ring-2 focus-visible:ring-ui-focus focus-visible:ring-offset-2 focus-visible:ring-offset-ui-bg"
                >
                  <span aria-hidden="true" className="text-xl">
                    <Icon name={tile.icon} />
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
            <Card className="gap-0 py-0 sm:py-0">
            <ul className="divide-y divide-ui-divider">
              {tournaments.slice(0, 5).map((t) => (
                <li key={t._id}>
                  <Link to={`/series/${t.slug || t._id}`} className={`flex min-h-14 items-center justify-between gap-3 text-base font-semibold text-ui-text ${ROW_LINK}`}>
                    <span className="min-w-0 truncate">{t.name}</span>
                    <span aria-hidden="true" className="text-xl text-ui-muted">›</span>
                  </Link>
                </li>
              ))}
            </ul>
            </Card>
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
