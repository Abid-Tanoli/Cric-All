import { featureFlags } from "../config/features";
import { useCommunityConfig } from "../community/CommunityConfigContext";
import { useCricketProviderStatus, isProviderConfigured } from "../hooks/useCricketProviderStatus";

/**
 * The browse sections after Home, Matches and Tournaments (03-UI-UX.md §5).
 * Items with `desktop: true` are links in the desktop header; the rest sit in
 * its More menu. Phones and tablets list every item, in this order, in the More
 * sheet, so Community comes first there.
 *
 * - Community is a RUNTIME switch (backend setting, Admin → Community), not a
 *   build flag: it appears as soon as GET /community/config says it is on, even
 *   before the first post (the page invites one). Switched off, it is hidden.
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
  const providerStatus = useCricketProviderStatus();
  const flags = featureFlags();
  return [
    ...(communityEnabled ? [{ name: "Community", path: "/community", desktop: true }] : []),
    { name: "Teams", path: "/teams", desktop: true },
    { name: "Players", path: "/players", desktop: true },
    ...(flags.international && isProviderConfigured(providerStatus) ? [{ name: "International", path: "/international" }] : []),
    ...(flags.highlights ? [{ name: "Highlights", path: "/highlights" }] : []),
    ...(flags.cricketNews ? [{ name: "News", path: "/cricket-news" }] : []),
    ...(flags.videos ? [{ name: "Videos", path: "/videos" }] : []),
    ...(flags.rankings ? [{ name: "Rankings", path: "/rankings" }] : []),
  ];
}
