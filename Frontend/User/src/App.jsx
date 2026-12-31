import React, { Suspense, lazy, useState } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { CommunityConfigProvider } from "./community/CommunityConfigContext";
import Header from "./components/Header";
import BottomNav from "./components/BottomNav";
import { SCORING } from "./utils/navPlaces";
import NavRail from "./components/NavRail";
import MoreSheet from "./components/MoreSheet";
import { useHasLiveMatch } from "./hooks/useHasLiveMatch";
import PageBackBar from "./components/PageBackBar";
import ScrollToTop from "./components/ScrollToTop";
import Footer from "./components/Footer";
import OfflineBanner from "./components/OfflineBanner";
import InstallAppBanner from "./components/InstallAppBanner";
import PwaUpdatePrompt from "@shared/pwa/PwaUpdatePrompt";
import AdSlot from "./components/ads/AdSlot";
import { getPlacement } from "./components/ads/placements";
import ErrorBoundary from "../../Shared/components/ErrorBoundary";
import SocketStatusIndicator from "../../Shared/components/SocketStatusIndicator";
import { getSocket } from "./services/socket";
import { listMyOrganizations } from "./services/organizationApi";
import { getStoredUser, logout as clearStoredUser } from "./pages/auth/auth";
import { isFeatureEnabled } from "./config/features";
import usePageMeta, { metaKeyForPath } from "./hooks/usePageMeta";
import useEntityMeta from "./hooks/useEntityMeta";

const Home = lazy(() => import("./pages/Home").then(m => ({ default: m.Home })));
const Match = lazy(() => import("./pages/Match"));
const Summary = lazy(() => import("./pages/Summary"));
const Players = lazy(() => import("./pages/Players"));
const PlayerProfile = lazy(() => import("./pages/PlayerProfile"));
const Teams = lazy(() => import("./pages/Teams"));
const InternationalTeams = lazy(() => import("./pages/InternationalTeams"));
const LeagueTeams = lazy(() => import("./pages/LeagueTeams"));
const LeagueDetails = lazy(() => import("./pages/LeagueDetails"));
const IncubationTeams = lazy(() => import("./pages/IncubationTeams"));
const TeamProfile = lazy(() => import("./pages/TeamProfile"));
const ClubProfile = lazy(() => import("./pages/ClubProfile"));
const Rankings = lazy(() => import("./pages/Rankings"));
const Live = lazy(() => import("./pages/Live"));
const News = lazy(() => import("./pages/News"));
const Videos = lazy(() => import("./pages/Videos"));
const SeriesList = lazy(() => import("./pages/SeriesList"));
const TournamentHub = lazy(() => import("./pages/tournament/TournamentHub"));
const CricSeriesDetails = lazy(() => import("./pages/CricSeriesDetails"));
const CricMatchDetails = lazy(() => import("./pages/CricMatchDetails"));
const International = lazy(() => import("./pages/International"));
const InternationalMatchDetail = lazy(() => import("./pages/InternationalMatchDetail"));
const InternationalSeriesDetail = lazy(() => import("./pages/InternationalSeriesDetail"));
const Highlights = lazy(() => import("./pages/Highlights"));
const CricketNews = lazy(() => import("./pages/CricketNews"));
const AuthPage = lazy(() => import("./pages/auth/AuthPage"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const ChangePassword = lazy(() => import("./pages/auth/ChangePassword"));
const VerifyEmail = lazy(() => import("./pages/auth/VerifyEmail"));
const VerifyPhone = lazy(() => import("./pages/auth/VerifyPhone"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Privacy = lazy(() => import("./pages/Privacy"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Terms = lazy(() => import("./pages/Terms"));
const Blogs = lazy(() => import("./pages/Blogs"));
const PlayerComparison = lazy(() => import("./pages/PlayerComparison"));
const HandlerDashboard = lazy(() => import("./pages/HandlerDashboard"));
const DashboardEntry = lazy(() => import("./pages/DashboardEntry"));
const MyOrganization = lazy(() => import("./pages/MyOrganization"));
const MyPlayers = lazy(() => import("./pages/MyPlayers"));
const Account = lazy(() => import("./pages/Account"));
const CreateOrganization = lazy(() => import("./pages/organization/CreateOrganization"));
const InvitationAccept = lazy(() => import("./pages/organization/InvitationAccept"));
const OrgMatchScoring = lazy(() => import("./pages/organization/OrgMatchScoring"));
const OrgSeriesDetail = lazy(() => import("./pages/organization/OrgSeriesDetail"));
const Overlay = lazy(() => import("./pages/Overlay"));
const CommunityIndex = lazy(() => import("./community/CommunityIndex"));
const CommunityPost = lazy(() => import("./community/CommunityPost"));
const CommunityCreate = lazy(() => import("./community/CommunityCreate"));
// Dev-only preview of every page pattern (docs/brand/07-DESIGN-ARCHITECTURE.md
// §5). `import.meta.env.DEV` is false in a build, so the page is not shipped.
const KitPreview = import.meta.env.DEV ? lazy(() => import("./pages/dev/KitPreview")) : null;

// Single shared layout header. Previously the Header was rendered separately
// on each page, which left several routes (News, Videos, Highlights, Match,
// Summary, NotFound, auth pages) without any navbar and caused the "navbar
// disappears" symptom when navigating between routes.
function AppHeader() {
  const location = useLocation();
  const [user, setUser] = useState(() => getStoredUser());
  const [hasOrg, setHasOrg] = useState(false);

  // Re-read the stored session whenever the route changes or an auth event fires
  // (login/register/logout write localStorage only), so the logged-in nav — and the
  // handler "My Dashboard" link — appears without requiring a manual page refresh.
  React.useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    syncUser();
    window.addEventListener("bq-auth-changed", syncUser);
    return () => window.removeEventListener("bq-auth-changed", syncUser);
  }, [location.pathname]);

  // Whether the account actually belongs to an organization. Refetched when the
  // route changes and whenever a membership event fires, because creating an
  // organization or accepting an invitation makes this account a member without
  // changing its user id — keying this on `user._id` alone left the header
  // offering "Create Organization" to somebody who already owned one, until a
  // hard reload remounted this component.
  const [membershipNonce, setMembershipNonce] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    if (!user?._id) {
      setHasOrg(false);
      return undefined;
    }
    listMyOrganizations()
      .then((list) => {
        if (!cancelled) setHasOrg(Array.isArray(list) && list.length > 0);
      })
      .catch(() => {
        if (!cancelled) setHasOrg(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?._id, location.pathname, membershipNonce]);

  React.useEffect(() => {
    const bump = () => setMembershipNonce((n) => n + 1);
    window.addEventListener("bq-membership-changed", bump);
    window.addEventListener("bq-auth-changed", bump);
    return () => {
      window.removeEventListener("bq-membership-changed", bump);
      window.removeEventListener("bq-auth-changed", bump);
    };
  }, []);

  const handleLogout = () => {
    clearStoredUser();
    setUser(null);
    setHasOrg(false);
  };

  // One More sheet for the phone bar and the tablet rail; a new page closes it.
  const [moreOpen, setMoreOpen] = useState(false);
  React.useEffect(() => setMoreOpen(false), [location.pathname]);
  const openMore = () => setMoreOpen(true);

  // Step 3.5: a red dot on Matches while any match is in play.
  const simpleUi = isFeatureEnabled("simpleUi");
  const liveNow = useHasLiveMatch(simpleUi);

  return (
    <>
      <Header user={user} hasOrg={hasOrg} onLogout={handleLogout} liveNow={liveNow} />
      {/* Brand refresh step 3: the same five places on every screen. Phone:
          bottom bar; tablet: rail; desktop: links in the header. */}
      {simpleUi ? (
        <>
          <BottomNav user={user} onOpenMore={openMore} moreOpen={moreOpen} liveNow={liveNow} />
          <NavRail user={user} onOpenMore={openMore} moreOpen={moreOpen} liveNow={liveNow} />
          <MoreSheet open={moreOpen} onOpenChange={setMoreOpen} user={user} onLogout={handleLogout} />
        </>
      ) : null}
    </>
  );
}

// Public pages place their own units (Z1-Z5, components/ads/placements.js).
// Owner pages get one unit at the end of the page, drawn here.
function RouteAds() {
  const { pathname } = useLocation();
  if (!getPlacement(pathname, "route")) return null;
  return (
    <div className="page-container">
      <AdSlot zone="route" />
    </div>
  );
}

function RouteMeta() {
  const { pathname } = useLocation();
  usePageMeta(metaKeyForPath(pathname), pathname);
  useEntityMeta(pathname);
  return null;
}

function AppShell() {
  const location = useLocation();
  const isOverlay = /^\/overlay(?:\/|$)/.test(location.pathname);
  // Brief 4: with the one-tap scorer on, the scoring route is the whole screen;
  // its own first row replaces the app header, back bar and bottom padding.
  const bareScoring = isFeatureEnabled("simpleScorer") && SCORING.test(location.pathname);
  // Tablets: the rail is fixed on the left, so the page starts after it.
  const railed = isFeatureEnabled("simpleUi") && !SCORING.test(location.pathname);

  if (isOverlay) {
    return (
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-transparent"><div className="h-10 w-10 animate-spin rounded-full border-4 border-white/60 border-t-transparent" /></div>}>
        <Routes>
          <Route path="/overlay/:matchId" element={<ErrorBoundary><Overlay /></ErrorBoundary>} />
          <Route path="*" element={<ErrorBoundary><NotFound /></ErrorBoundary>} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <div className={`flex flex-col min-h-screen ${bareScoring ? "" : "pb-bottom-nav"} ${railed ? "sm:max-lg:pl-[100px]" : ""}`}>
      {bareScoring ? null : <OfflineBanner />}
      {bareScoring ? null : <SocketStatusIndicator getSocket={getSocket} />}
      {bareScoring ? null : <AppHeader />}
      {bareScoring ? null : <PageBackBar />}
      <main className="flex-1">
        <Suspense fallback={<div className="flex items-center justify-center min-h-screen bg-background"><div className="w-10 h-10 border-4 border-link border-t-transparent rounded-full animate-spin" /></div>}>
          <Routes>
            <Route path="/" element={<ErrorBoundary><Home /></ErrorBoundary>} />
            <Route path="/login" element={<ErrorBoundary><AuthPage initialMode="login" /></ErrorBoundary>} />
            <Route path="/register" element={<ErrorBoundary><AuthPage initialMode="register" /></ErrorBoundary>} />
            <Route path="/auth" element={<ErrorBoundary><AuthPage initialMode="login" /></ErrorBoundary>} />
            <Route path="/forgot-password" element={<ErrorBoundary><ForgotPassword /></ErrorBoundary>} />
            <Route path="/reset-password/:token" element={<ErrorBoundary><ResetPassword /></ErrorBoundary>} />
            <Route path="/change-password" element={<ErrorBoundary><ChangePassword /></ErrorBoundary>} />
            <Route path="/verify-email" element={<ErrorBoundary><VerifyEmail /></ErrorBoundary>} />
            {/* Legacy token links no longer verify; the page explains and offers the code form. */}
            <Route path="/verify-email/:token" element={<ErrorBoundary><VerifyEmail /></ErrorBoundary>} />
            <Route path="/verify-phone" element={<ErrorBoundary><VerifyPhone /></ErrorBoundary>} />
            <Route path="/reset-password" element={<ErrorBoundary><NotFound /></ErrorBoundary>} />
            <Route path="/live" element={<ErrorBoundary><Live /></ErrorBoundary>} />
            <Route path="/series" element={<ErrorBoundary><SeriesList /></ErrorBoundary>} />
            <Route path="/tournaments" element={<ErrorBoundary><SeriesList /></ErrorBoundary>} />
            <Route path="/series/:seriesId" element={<ErrorBoundary><TournamentHub /></ErrorBoundary>} />
            <Route path="/series/:seriesId/articles/:slug" element={<ErrorBoundary><TournamentHub /></ErrorBoundary>} />
            <Route path="/series/:seriesId/:tab" element={<ErrorBoundary><TournamentHub /></ErrorBoundary>} />
            <Route path="/cricket/series/:seriesId" element={<ErrorBoundary><CricSeriesDetails /></ErrorBoundary>} />
            <Route path="/cricket/match/:matchId" element={<ErrorBoundary><CricMatchDetails /></ErrorBoundary>} />
            <Route path="/match/:matchId" element={<ErrorBoundary><Match /></ErrorBoundary>} />
            <Route path="/matches/:matchId" element={<ErrorBoundary><Match /></ErrorBoundary>} />
            <Route path="/summary/:matchId" element={<ErrorBoundary><Summary /></ErrorBoundary>} />
            <Route path="/players" element={<ErrorBoundary><Players /></ErrorBoundary>} />
            <Route path="/my-players" element={<ErrorBoundary><MyPlayers /></ErrorBoundary>} />
            <Route path="/account" element={<ErrorBoundary><Account /></ErrorBoundary>} />
            <Route path="/players/:playerId" element={<ErrorBoundary><PlayerProfile /></ErrorBoundary>} />
            <Route path="/teams" element={<ErrorBoundary><Teams /></ErrorBoundary>} />
            <Route path="/teams/international" element={<ErrorBoundary><InternationalTeams /></ErrorBoundary>} />
            <Route path="/teams/leagues" element={<ErrorBoundary><LeagueTeams /></ErrorBoundary>} />
            <Route path="/teams/leagues/:leagueId" element={<ErrorBoundary><LeagueDetails /></ErrorBoundary>} />
            <Route path="/teams/incubation" element={<ErrorBoundary><IncubationTeams /></ErrorBoundary>} />
            <Route path="/teams/:id" element={<ErrorBoundary><TeamProfile /></ErrorBoundary>} />
            <Route path="/club/:slug" element={<ErrorBoundary><ClubProfile /></ErrorBoundary>} />
            <Route path="/rankings" element={<ErrorBoundary><Rankings /></ErrorBoundary>} />
            <Route path="/news" element={<ErrorBoundary><News /></ErrorBoundary>} />
            <Route path="/blogs" element={<ErrorBoundary><Blogs /></ErrorBoundary>} />
            <Route path="/videos" element={<ErrorBoundary><Videos /></ErrorBoundary>} />
            <Route path="/intl" element={<ErrorBoundary><International /></ErrorBoundary>} />
            <Route path="/international" element={<ErrorBoundary><International /></ErrorBoundary>} />
            <Route path="/international/:matchId" element={<ErrorBoundary><InternationalMatchDetail /></ErrorBoundary>} />
            <Route path="/international/match/:matchId" element={<ErrorBoundary><InternationalMatchDetail /></ErrorBoundary>} />
            <Route path="/international/series/:seriesId" element={<ErrorBoundary><InternationalSeriesDetail /></ErrorBoundary>} />
            <Route path="/highlights" element={<ErrorBoundary><Highlights /></ErrorBoundary>} />
            <Route path="/cricket-news" element={<ErrorBoundary><CricketNews /></ErrorBoundary>} />
            <Route path="/compare" element={<ErrorBoundary><PlayerComparison /></ErrorBoundary>} />
            <Route path="/compare/:player1Id/:player2Id?" element={<ErrorBoundary><PlayerComparison /></ErrorBoundary>} />
            {/* T6.3: the old handler page; with the simple UI it sends club members to My club. */}
            <Route path="/dashboard" element={<ErrorBoundary>{isFeatureEnabled("simpleUi") ? <DashboardEntry /> : <HandlerDashboard />}</ErrorBoundary>} />
            {/* The dashboard keeps the selected organization in ?org= rather than the
                path, so the bare path stays the entry point. */}
            <Route path="/organization/new" element={<ErrorBoundary><CreateOrganization /></ErrorBoundary>} />
            <Route path="/organization/invitations/:token" element={<ErrorBoundary><InvitationAccept /></ErrorBoundary>} />
            <Route path="/organization/:orgId/matches/:matchId/score/:tab" element={<ErrorBoundary><OrgMatchScoring /></ErrorBoundary>} />
            <Route path="/organization/:orgId/series/:seriesId" element={<ErrorBoundary><OrgSeriesDetail /></ErrorBoundary>} />
            <Route path="/organization" element={<ErrorBoundary><MyOrganization /></ErrorBoundary>} />
            {/* Community routes stay mounted; CommunityIndex/CommunityPost render the
                "coming soon" placeholder while the runtime switch is off. */}
            <Route path="/community" element={<ErrorBoundary><CommunityIndex /></ErrorBoundary>} />
            <Route path="/community/new" element={<ErrorBoundary><CommunityCreate /></ErrorBoundary>} />
            <Route path="/community/post/:id" element={<ErrorBoundary><CommunityPost /></ErrorBoundary>} />
            <Route path="/privacy" element={<ErrorBoundary><Privacy /></ErrorBoundary>} />
            <Route path="/about" element={<ErrorBoundary><About /></ErrorBoundary>} />
            <Route path="/contact" element={<ErrorBoundary><Contact /></ErrorBoundary>} />
            <Route path="/terms" element={<ErrorBoundary><Terms /></ErrorBoundary>} />
            {KitPreview ? <Route path="/_kit" element={<ErrorBoundary><KitPreview /></ErrorBoundary>} /> : null}
            <Route path="*" element={<ErrorBoundary><NotFound /></ErrorBoundary>} />
          </Routes>
        </Suspense>
        {bareScoring ? null : <RouteAds />}
      </main>
      {bareScoring ? null : <Footer />}
      {bareScoring ? null : <InstallAppBanner />}
      {bareScoring ? null : <PwaUpdatePrompt bottomOffset="var(--cric-bottom-nav, 0px)" />}
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <CommunityConfigProvider>
        <Router>
          <ScrollToTop />
          <RouteMeta />
          <AppShell />
        </Router>
      </CommunityConfigProvider>
    </ThemeProvider>
  );
}

export default App;
