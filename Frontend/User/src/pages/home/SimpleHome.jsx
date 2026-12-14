import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { teamShortName } from "../../utils/teamDisplay";
import { formatOvers, inningsOfTeam, startedInnings } from "../../utils/matchHelpers";
import { matchBandLabel, matchRowTeams } from "../../utils/matchRow";
import { whenText } from "../live/matchGroups";
import { homeSections } from "./homeSections";
import { ORG_TYPES } from "@shared/orgTypes.js";
import { useCommunityConfig } from "../../community/CommunityConfigContext";
import { getFeed } from "../../services/communityApi";
import { postNames, timeAgo } from "../../community/communityConfig";
import GlobalSearch from "../../components/GlobalSearch";
import { BlogList } from "../../components/BlogGallery";
import useBlogs from "../../components/useBlogs";
import AdSlot from "../../components/ads/AdSlot";
import { Badge, Button, Skeleton } from "@shared/ui/shadcn";
import { EmptyState, EntityAvatar, MatchRow, SectionHeader, useMediaQuery } from "@shared/ui/patterns";
import { Icon } from "@shared/ui/icons";

// T8.4 / D3: CricAll's own Home (docs/brand/07-DESIGN-ARCHITECTURE.md §6,
// template D). One Night Ink hero with one button, then Live now, Latest
// results and Coming up; Find your team, search, tournaments and community
// beside them on a desktop. A section with nothing to show, or one that
// failed to load (Stories), is left out instead of showing an error.

const SHOWN = 4;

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

// A plain list inside one bordered card; rows are divided, not boxed.
const LIST = "divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-card-foreground";
const ROW_LINK =
  "flex min-h-14 items-center justify-between gap-3 px-4 py-3 font-semibold outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

const POST_LINK =
  "block px-4 py-3 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

function MoreLink({ to, children }) {
  return (
    <Link to={to} className="flex min-h-12 items-center font-semibold text-link underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

function Section({ id, title, action, children }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      {/* Centre the title on the 48px "All ..." link, so the two sit on one line. */}
      <SectionHeader id={id} title={title} action={action} className="items-center" />
      {children}
    </section>
  );
}

function LiveCard({ match }) {
  return (
    <li className="min-w-0">
      {/* @container: the card sizes its own text, in a one-column phone list or a two-column grid. */}
      <div className="@container flex h-full flex-col rounded-xl border border-border bg-card p-4 text-card-foreground">
        <p className="flex min-w-0 items-center gap-2 text-sm">
          <Badge variant="live" className="gap-1.5">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
            {matchBandLabel(match)}
          </Badge>
          {tournamentName(match) ? <span className="truncate text-muted-foreground">{tournamentName(match)}</span> : null}
        </p>
        <ul className="mt-3 space-y-3">
          {(match.teams || []).slice(0, 2).map((team, index) => {
            const innings = startedInnings(inningsOfTeam(match, team, index));
            const overs = innings?.balls ? formatOvers(innings.balls) : innings?.overs ? String(innings.overs) : "";
            return (
              <li key={team?._id || index} className="flex items-center gap-3">
                <EntityAvatar src={team?.logo} name={fullName(team)} size="sm" className="hidden @[16rem]:flex" />
                <span className="min-w-0 flex-1 truncate font-semibold @sm:text-lg">{fullName(team)}</span>
                {innings ? (
                  <span className="shrink-0 text-right">
                    <span className="block font-display text-score font-bold tabular-nums">
                      {innings.runs || 0}/{innings.wickets ?? 0}
                    </span>
                    {overs ? <span className="block text-sm tabular-nums text-muted-foreground">{overs} overs</span> : null}
                  </span>
                ) : (
                  <span className="shrink-0 text-sm text-muted-foreground">Yet to bat</span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-auto pt-4">
          {/* Outline: the hero keeps the one Tape Yellow button of the screen. */}
          <Button asChild size="lg" variant="outline" className="w-full">
            <Link to={`/match/${match._id}`}>Follow live</Link>
          </Button>
        </div>
      </div>
    </li>
  );
}

function ResultItem({ match }) {
  return (
    <li>
      <MatchRow
        as={Link}
        to={`/match/${match._id}`}
        inset
        status="result"
        note={match.source === "manual" ? "Scorecard only" : undefined}
        meta={tournamentName(match)}
        teams={matchRowTeams(match, true)}
        result={match.result?.description}
      />
    </li>
  );
}

function NextItem({ match }) {
  return (
    <li>
      <MatchRow
        as={Link}
        to={`/match/${match._id}`}
        inset
        status="upcoming"
        statusLabel={whenText(match) || undefined}
        meta={[tournamentName(match), match.venue].filter(Boolean).join(" · ")}
        teams={matchRowTeams(match, false)}
      />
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
    <Section id="home-community" title="Community" action={<MoreLink to="/community">Open Community</MoreLink>}>
      <ul className={LIST}>
        {posts.map((post) => {
          const { authorName } = postNames(post);
          const text = String(post.title || post.body || "").trim();
          return (
            <li key={post._id}>
              <Link to={`/community/post/${post._id}`} className={POST_LINK}>
                <span className="block font-semibold">{text.length > 90 ? `${text.slice(0, 90)}…` : text || "Photo"}</span>
                <span className="block text-sm font-normal text-muted-foreground">{[authorName, timeAgo(post.createdAt)].filter(Boolean).join(" · ")}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** CricAll's own stories; the whole section stays out while there are none or they fail to load. */
function HomeStories() {
  const { blogs } = useBlogs("General");
  if (blogs.length === 0) return null;
  return (
    <Section id="home-stories" title="Stories" action={<MoreLink to="/news">All stories</MoreLink>}>
      <BlogList blogs={blogs.slice(0, 4)} />
    </Section>
  );
}

export default function SimpleHome({ matches = [], loading = false, tournaments = [], user = null }) {
  const { live, next, results } = useMemo(() => homeSections(matches), [matches]);
  // Z5 (§7): after Latest results on phones and tablets, in the right column
  // on a desktop. One unit either way, never two.
  const desktop = useMediaQuery("(min-width: 1024px)", false);
  const firstLoad = loading && matches.length === 0;
  // No unit on a Home without scores (AdSense: no ads without content).
  const showAd = live.length + results.length > 0;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="page-container space-y-6 py-4 lg:py-6">
        {/* Fixed words, not counts: the hero does not change size when matches load. */}
        <section aria-labelledby="home-hero" className="rounded-xl bg-night p-5 text-night-foreground sm:p-6">
          <h1 id="home-hero" className="font-display text-title-page font-bold">
            Local cricket, live
          </h1>
          <p className="mt-1 text-night-muted">Clubs, schools and colleges score their matches here, ball by ball.</p>
          <Button asChild size="lg" className="mt-4 w-full sm:w-auto">
            <Link to={user ? "/organization" : "/register"}>{user ? "Open My club" : "Score your match free"}</Link>
          </Button>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start wide:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-6">
            {/* While the first load runs, hold roughly the space a live card and a list
                take, so the sections below do not jump down when matches arrive. */}
            {firstLoad ? (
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

            {results.length > 0 ? (
              <Section id="home-results" title="Latest results" action={<MoreLink to="/live">All results</MoreLink>}>
                <ul className={LIST}>
                  {results.slice(0, SHOWN).map((match) => (
                    <ResultItem key={match._id} match={match} />
                  ))}
                </ul>
              </Section>
            ) : null}

            {/* Ads stay below the scores and away from scoring (AdSlot decides). */}
            {showAd && !desktop ? <AdSlot /> : null}

            {next.length > 0 ? (
              <Section id="home-next" title="Coming up" action={<MoreLink to="/live">All matches</MoreLink>}>
                <ul className={LIST}>
                  {next.slice(0, SHOWN).map((match) => (
                    <NextItem key={match._id} match={match} />
                  ))}
                </ul>
              </Section>
            ) : null}

            {!loading && matches.length === 0 ? (
              <EmptyState icon="ball" title="No matches yet" description="Be the first club to score one." />
            ) : null}
          </div>

          <aside className="min-w-0 space-y-6" aria-label="Find teams and tournaments">
            <Section id="home-levels" title="Find your team">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
                {LEVEL_TILES.map((tile) => (
                  <li key={tile.value}>
                    <Link
                      to={`/teams?orgType=${tile.value}`}
                      className="flex min-h-14 items-center gap-2 rounded-xl border border-border bg-card px-3 font-semibold text-card-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    >
                      <Icon name={tile.icon} className="shrink-0 text-xl text-link" />
                      {tile.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>

            <GlobalSearch />

            {tournaments.length > 0 ? (
              <Section id="home-tournaments" title="Tournaments" action={<MoreLink to="/tournaments">All tournaments</MoreLink>}>
                <ul className={LIST}>
                  {tournaments.slice(0, 5).map((t) => (
                    <li key={t._id}>
                      <Link to={`/series/${t.slug || t._id}`} className={ROW_LINK}>
                        <span className="min-w-0 truncate">{t.name}</span>
                        <Icon name="chevron" className="shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}

            <CommunityPreview />

            {showAd && desktop ? <AdSlot size="box" /> : null}
          </aside>
        </div>

        <HomeStories />
      </div>
    </div>
  );
}
