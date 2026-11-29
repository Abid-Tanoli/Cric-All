import { featureFlags } from "../config/features";
import { useCommunityConfig } from "../community/CommunityConfigContext";
import { useCommunityHasPosts } from "../hooks/useCommunityHasPosts";
import { useCricketProviderStatus, isProviderConfigured } from "../hooks/useCricketProviderStatus";

/**
 * The browse sections after Home, Matches and Tournaments: the desktop header
 * lists them, and on a phone they sit under "More" (03-UI-UX.md §5).
 *
 * - Community is a RUNTIME switch (backend setting), not a build flag: it only
 *   appears once GET /community/config says it is on. An empty feed is hidden
 *   too, so visitors are not sent to a blank section; /community itself stays
 *   reachable by URL.
 * - International is also a RUNTIME switch: without a provider configured on
 *   the server the page only shows a "provider unavailable" banner, so it stays
 *   hidden until GET /international/status says one exists.
 * - Task 3: sections backed only by third-party feeds (International →
 *   RapidAPI/Cricbuzz, Highlights → YouTube, News → RSS) are hidden by default
 *   and come back with a VITE_SHOW_* env flag, no code change. Platform-owned
 *   pages (Videos, the blog-backed /news) are not affected.
 */
export function useBrowseSections() {
  const { enabled: communityEnabled } = useCommunityConfig();
  const showCommunity = useCommunityHasPosts(communityEnabled);
  const providerStatus = useCricketProviderStatus();
  const flags = featureFlags();
  return [
    ...(flags.international && isProviderConfigured(providerStatus) ? [{ name: "International", path: "/international" }] : []),
    { name: "Teams", path: "/teams" },
    { name: "Players", path: "/players" },
    ...(showCommunity ? [{ name: "Community", path: "/community" }] : []),
    ...(flags.highlights ? [{ name: "Highlights", path: "/highlights" }] : []),
    ...(flags.cricketNews ? [{ name: "News", path: "/cricket-news" }] : []),
    ...(flags.videos ? [{ name: "Videos", path: "/videos" }] : []),
    ...(flags.rankings ? [{ name: "Rankings", path: "/rankings" }] : []),
  ];
}
