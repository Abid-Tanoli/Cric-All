import React, { useMemo } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import useTournamentHub from "./useTournamentHub";
import { resolveTabs } from "./registry";
import TournamentSidebar from "./TournamentSidebar";
import ShareButton from "../../components/ShareButton";
import { locationLine } from "../../../../Shared/utils/locationDisplay.js";
import TournamentChampionHero from "../../components/TournamentChampionHero";
import SponsorStrip from "../../components/SponsorStrip";
import { Badge, Button } from "@shared/ui/shadcn";
import { DetailLayout, DetailTabs, EmptyState, EntityHeader, ErrorState } from "@shared/ui/patterns";
import HomeTab from "./tabs/HomeTab";
import FixturesTab from "./tabs/FixturesTab";
import TableTab from "./tabs/TableTab";
import StatsTab from "./tabs/StatsTab";
import TeamsTab from "./tabs/TeamsTab";
import PhotosTab from "./tabs/PhotosTab";
import VideosTab from "./tabs/VideosTab";
import ArticlesTab from "./tabs/ArticlesTab";
import ArticleDetail from "./tabs/ArticleDetail";
import AdSlot from "../../components/ads/AdSlot";

// Tabs that render a right sidebar. Photos / Videos / Articles use the full
// width, matching the "Home/Fixtures/Table/Stats/Teams" sidebar rule.
const SIDEBAR_TABS = new Set(["home", "fixtures", "table", "stats", "teams"]);

const TAB_COMPONENTS = {
  home: HomeTab,
  fixtures: FixturesTab,
  table: TableTab,
  stats: StatsTab,
  teams: TeamsTab,
  photos: PhotosTab,
  videos: VideosTab,
  articles: ArticlesTab,
};

function Spinner() {
  return (
    <div className="page-container py-16 text-center text-muted-foreground" role="status">
      Loading tournament...
    </div>
  );
}

// "live" means a match is in progress; "ongoing" that the tournament has
// started but nothing is live this minute (the same words as the list page).
const STATUS_BADGE = {
  live: { label: "Live", variant: "live" },
  ongoing: { label: "In progress", variant: "outline" },
  completed: { label: "Completed", variant: "neutral" },
};

function StatusBadge({ status }) {
  const badge = STATUS_BADGE[status] || { label: "Upcoming", variant: "outline" };
  return <Badge variant={badge.variant}>{badge.label}</Badge>;
}

function NotFound() {
  return (
    <div className="page-container py-10">
      <EmptyState
        icon="search"
        title="Tournament not found"
        description="The link may be old, or the tournament was removed."
        action={
          <Button asChild>
            <Link to="/tournaments">See all tournaments</Link>
          </Button>
        }
      />
    </div>
  );
}

function formatRange(start, end) {
  const fmt = (value) =>
    value
      ? new Date(value).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
          // Fixture/tournament dates are published in Pakistan time, so a final
          // at 10:30 AM PKT on 1 Nov must not read as 31 Oct in another zone.
          timeZone: "Asia/Karachi",
        })
      : "";
  const from = fmt(start);
  const to = fmt(end);
  if (from && to) return `${from} - ${to}`;
  return from || to || "";
}

export default function TournamentHub() {
  const { seriesId, tab: tabParam, slug } = useParams();
  const hub = useTournamentHub(seriesId);
  const { status, tournament, content, counts, matches, standings, bracket, stats, squads, teams, sponsors } = hub;

  const basePath = `/series/${seriesId}`;

  const tabs = useMemo(
    () => resolveTabs({ visibility: hub.visibility, counts, stats, standings, bracket, teams, squads }),
    [hub.visibility, counts, stats, standings, bracket, teams, squads],
  );

  if (status === "loading") return <Spinner />;
  if (status === "match") return <Navigate to={`/match/${hub.id}`} replace />;
  if (status === "error") {
    return (
      <div className="page-container py-10">
        <ErrorState title="This tournament did not load" onRetry={hub.reload} />
      </div>
    );
  }
  if (status !== "ready" || !tournament) return <NotFound />;

  const overview = content?.overview || {};
  // The content endpoint derives this from the fixtures. "live" means a match
  // is actually in progress; "ongoing" means the tournament has started or its
  // final is scheduled but no match is live right now.
  const displayStatus = String(overview.status || tournament.status || "upcoming").toLowerCase();
  const activeKey = slug ? "articles" : tabParam || "home";
  const activeTab = tabs.find((t) => t.key === activeKey) || null;

  // A deep link to a tab that is hidden for this tournament (an empty media tab,
  // a tab the admin switched off, or a typo) lands on Home rather than a blank
  // screen. Everything stays reachable from the tab bar.
  if (!slug && tabParam && !activeTab) {
    return <Navigate to={basePath} replace />;
  }

  const showSidebar = SIDEBAR_TABS.has(activeKey);
  const TabComponent = TAB_COMPONENTS[activeKey];
  const params = {
    tournament,
    tournamentId: hub.id,
    content,
    counts,
    matches,
    standings,
    bracket,
    stats,
    squads,
    teams,
    basePath,
  };

  const where = [
    formatRange(overview.startDate || tournament.startDate, overview.endDate || tournament.endDate),
    overview.venue || tournament.venue,
    locationLine(tournament.locationLabels, overview.city) || overview.city,
  ]
    .filter(Boolean)
    .join(" · ");
  const meta = [
    tournament.type ? String(tournament.type).replace("-", " ").replace(/^./, (c) => c.toUpperCase()) : null,
    overview.format || tournament.format || null,
    { label: `${counts.matches} ${counts.matches === 1 ? "match" : "matches"}`, icon: "ball" },
  ].filter(Boolean);
  const showBanner = Boolean(overview.bannerImage) && overview.bannerImage !== tournament.logo;
  const content_ = slug ? (
    <ArticleDetail tournamentId={hub.id} slug={slug} basePath={basePath} />
  ) : (
    <DetailLayout
      rail={showSidebar ? <TournamentSidebar standings={standings} bracket={bracket} stats={stats} /> : null}
      railAd={<AdSlot zone="rail" />}
      railLabel="Table and leaders"
    >
      {TabComponent ? <TabComponent {...params} /> : null}
    </DetailLayout>
  );

  return (
    <div className="page-container space-y-5 pb-10 pt-4">
      {showBanner ? (
        <div className="overflow-hidden rounded-xl border border-border bg-muted">
          <img src={overview.bannerImage} alt="" className="h-28 w-full object-cover sm:h-44 lg:h-56" />
        </div>
      ) : null}

      <EntityHeader
        name={tournament.name}
        logo={tournament.logo}
        kicker={<StatusBadge status={displayStatus} />}
        meta={meta}
        description={where || undefined}
        actions={<ShareButton title={tournament.name} />}
      />

      <TournamentChampionHero tournament={tournament} overview={overview} />
      <SponsorStrip sponsors={sponsors} />

      <DetailTabs
        label="Tournament sections"
        // "Fixtures & Results" is long: two tabs and More fit a 360 screen, three do not.
        phoneCount={2}
        linkAs={Link}
        value={activeKey}
        tabs={tabs.map((t) => ({ value: t.key, label: t.label, to: t.path ? `${basePath}/${t.path}` : basePath }))}
      />

      {content_}
    </div>
  );
}
