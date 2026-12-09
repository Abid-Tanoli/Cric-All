import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../services/api";
import { setMetaAttribute } from "../hooks/usePageMeta";
import SafeImage from "../../../Shared/components/SafeImage.jsx";
import NotFound from "./NotFound";
import { locationLine } from "../../../Shared/utils/locationDisplay.js";
import { orgTypeIcon, orgTypeLabel, teamRoleLabel } from "../../../Shared/orgTypes.js";
import {
  EMPTY_PERFORMERS,
  PerformerCard,
  TeamMatchRow,
  formatDecimal,
} from "../components/TeamOverviewCards";
import { Button } from "@shared/ui/shadcn";
import {
  DetailLayout,
  DetailTabs,
  EntityCard,
  EntityHeader,
  ErrorState,
  StatGrid,
  StatTile,
} from "@shared/ui/patterns";
import {
  PhotosSection,
  PostsSection,
  Section,
  SquadSection,
  VideosSection,
} from "./club/ClubSections";
import useClubPosts from "./club/useClubPosts";
import { clubPhotos, clubVideos } from "./club/clubMedia";

const SOCIAL_LABELS = {
  facebook: "Facebook",
  instagram: "Instagram",
  twitter: "X",
  x: "X",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
};

const NO_TEAMS = [];
const TAB_KEYS = ["overview", "squad", "photos", "videos", "posts"];

/** Fixtures of the club in one bordered list; both sides may be the club's own teams. */
function ClubMatches({ id, title, matches, empty, live = false, result = false }) {
  if (live && !matches.length) return null;
  return (
    <Section id={id} title={title}>
      <div className={`overflow-hidden rounded-xl border bg-card ${live ? "border-live/40" : "border-border"}`}>
        {matches.length === 0 ? (
          <p className="px-4 py-4 text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {matches.map((match) => (
              <li key={match._id}>
                <TeamMatchRow match={match} club live={live} result={result} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

export default function ClubProfile() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [club, setClub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [activeTab, setActiveTab] = useState(() => {
    const requested = searchParams.get("tab");
    return TAB_KEYS.includes(requested) ? requested : "overview";
  });
  const posts = useClubPosts(club?.teams || NO_TEAMS);

  useEffect(() => {
    let cancelled = false;
    const fetchClub = async () => {
      setLoading(true);
      setMissing(false);
      try {
        const res = await api.get(`/organizations/public/${encodeURIComponent(slug)}`);
        if (!cancelled) setClub(res.data?.data || res.data);
      } catch (error) {
        if (!cancelled) {
          const notFound = error?.response?.status === 404 || error?.response?.status === 400;
          setClub(null);
          setMissing(notFound);
          if (!notFound) console.error(error);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchClub();
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  useEffect(() => {
    if (!club?.organization?.name) return;
    const org = club.organization;
    document.title = `${org.name} | CricAll`;
    // Without this the canonical link still points at the previously visited
    // page, and search engines treat the club page as a duplicate of it.
    setMetaAttribute(
      'link[rel="canonical"]',
      "href",
      { tag: "link", attribute: "rel", value: "canonical" },
      `${window.location.origin}/club/${org.slug || slug}`,
    );
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute(
        "content",
        org.description
          ? org.description.slice(0, 160)
          : `Fixtures, results and top performers for ${org.name}, a cricket club on CricAll.`,
      );
    }
  }, [club, slug]);

  if (loading) {
    return (
      <div className="page-container py-16 text-center text-muted-foreground" role="status">
        Loading club...
      </div>
    );
  }

  if (missing) return <NotFound />;

  // A network or server failure is not "this club does not exist".
  if (!club?.organization) {
    return (
      <div className="page-container py-10">
        <ErrorState title="Could not load this club." onRetry={() => setAttempt((current) => current + 1)} />
      </div>
    );
  }

  const org = club.organization;
  const teams = club.teams || NO_TEAMS;
  const liveMatches = club.liveMatches || [];
  const upcomingMatches = club.upcomingMatches || [];
  const recentResults = club.recentResults || [];
  const topPerformers = club.topPerformers || EMPTY_PERFORMERS;
  const hasPerformers = Boolean(topPerformers.topRunScorer || topPerformers.topWicketTaker || topPerformers.bestStrikeRate);
  const socialLinks = Object.entries(org.socialLinks || {}).filter(([, url]) => url);
  const photos = clubPhotos(teams);
  const videos = clubVideos(teams);
  const playerCount = teams.reduce((sum, team) => sum + (team.players?.length || 0), 0);
  const location = locationLine(
    org.locationLabels,
    [org.location?.area || org.location?.city, org.location?.country].filter(Boolean).join(", "),
  );

  // A media or posts tab shows only when there is something in it.
  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "squad", label: "Squad" },
    photos.length ? { value: "photos", label: "Photos" } : null,
    videos.length ? { value: "videos", label: "Videos" } : null,
    posts.length ? { value: "posts", label: "Posts" } : null,
  ].filter(Boolean);
  const openTab = tabs.some((tab) => tab.value === activeTab) ? activeTab : "overview";

  const meta = [
    { label: orgTypeLabel(org), icon: orgTypeIcon(org) },
    org.verificationStatus === "verified" ? { label: "Verified", icon: "check" } : null,
  ].filter(Boolean);

  const performersRail = (
    <Section id="club-performers" title="Top performers">
      {hasPerformers ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-1">
          <PerformerCard
            label="Top run scorer"
            performer={topPerformers.topRunScorer}
            detail={(player) => `${player.runs} runs in ${player.matches} matches`}
          />
          <PerformerCard
            label="Top wicket taker"
            performer={topPerformers.topWicketTaker}
            detail={(player) => `${player.wickets} wickets in ${player.matches} matches`}
          />
          <PerformerCard
            label="Best strike rate"
            performer={topPerformers.bestStrikeRate}
            detail={(player) => `${formatDecimal(player.strikeRate)} SR over ${player.matches} matches`}
          />
        </div>
      ) : (
        <p className="rounded-xl border border-border bg-card px-4 py-4 text-muted-foreground">
          No individual performances recorded yet.
        </p>
      )}
    </Section>
  );

  return (
    <div className="page-container space-y-5 pb-10 pt-4">
      {org.coverUrl ? (
        <div className="overflow-hidden rounded-xl border border-border bg-muted">
          <SafeImage src={org.coverUrl} alt="" className="h-28 w-full object-cover sm:h-44 lg:h-56" />
        </div>
      ) : null}

      <EntityHeader
        name={org.name}
        logo={org.logoUrl}
        meta={meta}
        description={[location, org.foundedYear ? `Est. ${org.foundedYear}` : ""].filter(Boolean).join(" · ") || undefined}
      />

      <StatGrid label="Club at a glance">
        <StatTile label="Teams" value={teams.length} />
        <StatTile label="Players" value={playerCount} />
        <StatTile label="Upcoming" value={upcomingMatches.length} />
        <StatTile label="Results" value={recentResults.length} />
      </StatGrid>

      <DetailTabs label="Club sections" tabs={tabs} value={openTab} onValueChange={setActiveTab}>
        {openTab === "overview" && (
          <DetailLayout rail={performersRail} railLabel="Top performers">
            <ClubMatches id="club-live" title="Live now" matches={liveMatches} live />
            <ClubMatches id="club-upcoming" title="Upcoming matches" matches={upcomingMatches} empty="No upcoming matches yet." />
            <ClubMatches id="club-recent" title="Recent results" matches={recentResults} result empty="No completed matches yet." />

            <Section id="club-teams" title="Teams" count={teams.length || null}>
              {teams.length === 0 ? (
                <p className="rounded-xl border border-border bg-card px-4 py-4 text-muted-foreground">
                  This club has not published a team yet.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {teams.map((team) => (
                    <li key={team._id} className="flex">
                      <EntityCard
                        as={Link}
                        to={`/teams/${team._id}`}
                        className="w-full"
                        title={team.name}
                        logo={team.logo}
                        subtitle={[teamRoleLabel(team.teamRole), team.branchName].filter(Boolean).join(" • ")}
                        meta={[{ label: `${team.players?.length || 0} players`, icon: "users" }]}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section id="club-about" title="About">
              <div className="rounded-xl border border-border bg-card p-4">
                {org.description ? (
                  <p className="max-w-prose whitespace-pre-line text-foreground">{org.description}</p>
                ) : (
                  <p className="text-muted-foreground">This club has not added a description yet.</p>
                )}
                {org.website ? (
                  <a
                    href={org.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex min-h-11 items-center break-all font-semibold text-link underline-offset-4 hover:underline"
                  >
                    {org.website}
                  </a>
                ) : null}
                {socialLinks.length ? (
                  <ul className="mt-3 flex flex-wrap gap-2" aria-label="Social links">
                    {socialLinks.map(([key, url]) => (
                      <li key={key}>
                        <Button asChild variant="outline" size="sm">
                          <a href={url} target="_blank" rel="noreferrer">
                            {SOCIAL_LABELS[key] || key}
                          </a>
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </Section>
          </DetailLayout>
        )}

        {openTab === "squad" && <SquadSection id="club-squad" teams={teams} />}
        {openTab === "photos" && <PhotosSection id="club-photos" photos={photos} />}
        {openTab === "videos" && <VideosSection id="club-videos" videos={videos} />}
        {openTab === "posts" && <PostsSection id="club-posts" posts={posts} teams={teams} />}
      </DetailTabs>
    </div>
  );
}
