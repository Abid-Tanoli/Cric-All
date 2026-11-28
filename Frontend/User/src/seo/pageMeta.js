// Page metadata for the public routes. Plain data with no React, so the app
// (src/hooks/usePageMeta.js) and the build (scripts/seoPages.mjs, which writes
// static HTML for every sitemap route) share one copy.
//
// Length rules, checked by src/test/seoPages.test.js: titles 30-59 characters
// and descriptions 110-154, so audits flag neither "too short" nor "too long".

/** The public origin used in canonical links, the sitemap and social tags. */
export const SITE_URL = "https://cricall.online";

/** Unique metadata for every public route. Ads and auth stay unchanged. */
export const PAGE_META = {
  home: {
    title: "CricAll | Live Cricket Scores & Local Tournaments",
    description:
      "Follow live cricket scores, scorecards and local club tournaments across Pakistan on CricAll, where clubs and organizers record their own matches.",
  },
  live: {
    title: "Live Cricket Scores & Results | CricAll",
    description:
      "See live cricket scores, results and upcoming matches from local clubs and tournaments on CricAll. Scorecards update while a match is being scored.",
  },
  match: {
    title: "Match Scorecard & Live Score | CricAll",
    description:
      "Open a CricAll match scorecard for live runs, wickets, overs and the result of a local club or tournament cricket match in Pakistan.",
  },
  teams: {
    title: "Cricket Teams Directory | CricAll",
    description:
      "Browse cricket teams by club, school, academy, league and other groups on CricAll, then open a team page for its squad and matches.",
  },
  tournaments: {
    title: "Cricket Series & Tournaments | CricAll",
    description:
      "Explore local cricket tournaments and series on CricAll, with fixtures, results, points tables and team pages from clubs and leagues in Pakistan.",
  },
  rankings: {
    title: "Cricket Team & Player Rankings | CricAll",
    description:
      "View team and player rankings for local cricket on CricAll, worked out from the matches that clubs and tournament organizers score on the platform.",
  },
  blogs: {
    title: "Cricket Blogs & Match Stories | CricAll",
    description:
      "Read cricket blogs, match stories and updates from local clubs and tournaments across Pakistan, published on CricAll for players and fans.",
  },
  news: {
    title: "Cricket News & Match Reports | CricAll",
    description:
      "Read the latest stories on CricAll: official reports, press releases, match analysis and behind-the-scenes news from local leagues and tournaments.",
  },
  cricketNews: {
    title: "Cricket News Headlines | CricAll",
    description:
      "Catch up on the latest cricket news headlines, curated for CricAll readers, and follow the link on any story to read it in full.",
  },
  about: {
    title: "About CricAll | Local Cricket in Pakistan",
    description:
      "Learn what CricAll is, who it serves and how local cricket clubs and tournament organizers in Pakistan record and share their matches on it.",
  },
  contact: {
    title: "Contact CricAll | Clubs, Accounts & Support",
    description:
      "Find the CricAll contact email and response time, and what to write to us about: club onboarding, account and login issues, or content complaints.",
  },
  privacy: {
    title: "Privacy Policy | How CricAll Uses Your Data",
    description:
      "Read how CricAll handles account details, match data, cookies and Google AdSense, and how to contact us with a question about your information.",
  },
  terms: {
    title: "Terms of Use | Rules for Using CricAll",
    description:
      "Read the simple terms for using CricAll, including acceptable use, who owns the content you post, the accuracy of scores and our liability limit.",
  },
};

/** Map legacy and dynamic paths onto the public metadata keys above. */
export function metaKeyForPath(pathname) {
  const path = String(pathname || "").replace(/\/+$/, "") || "/";
  if (path === "/") return "home";
  if (path === "/live") return "live";
  if (/^\/(?:match|matches|summary)\/[^/]+/.test(path)) return "match";
  if (path === "/teams" || path.startsWith("/teams/")) return "teams";
  if (path === "/tournaments" || path === "/series" || path.startsWith("/series/")) return "tournaments";
  if (path === "/rankings") return "rankings";
  if (path === "/blogs") return "blogs";
  if (path === "/news") return "news";
  if (path === "/cricket-news") return "cricketNews";
  if (path === "/about") return "about";
  if (path === "/contact") return "contact";
  if (path === "/privacy") return "privacy";
  if (path === "/terms") return "terms";
  return null;
}

// Paths that render the same page as another path (same route element in
// src/App.jsx). Their canonical names the other path, so search engines index
// one copy. /tournaments is the one in the sitemap.
const CANONICAL_ALIASES = [
  [/^\/series$/, "/tournaments"],
  [/^\/matches\/([^/]+)$/, "/match/$1"],
  [/^\/intl$/, "/international"],
];

/** The canonical URL of a path: public origin, no trailing slash, no query. */
export function canonicalUrl(pathname) {
  let path = String(pathname || "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  for (const [pattern, target] of CANONICAL_ALIASES) {
    if (pattern.test(path)) {
      path = path.replace(pattern, target);
      break;
    }
  }
  return `${SITE_URL}${path}`;
}

// Pages that are private or only make sense for a signed-in user: sign-in and
// password flows, the account, the owner dashboard, the OBS overlay. They get
// <meta name="robots" content="noindex"> and no canonical. "/x/**" means /x
// and everything below it, the same as the matching rule in public/serve.json
// (src/test/seoPages.test.js checks that serve.json lists exactly these).
export const NOINDEX_ROUTES = [
  "/login",
  "/register",
  "/auth",
  "/forgot-password",
  "/reset-password/**",
  "/change-password",
  "/verify-email/**",
  "/verify-phone",
  "/account",
  "/my-players",
  "/dashboard",
  "/organization/**",
  "/community/new",
  "/overlay/**",
];

/** Whether a path must not be indexed (see NOINDEX_ROUTES). */
export function isNoindexPath(pathname) {
  const path = String(pathname || "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return NOINDEX_ROUTES.some((route) => {
    if (!route.endsWith("/**")) return path === route;
    const base = route.slice(0, -3);
    return path === base || path.startsWith(`${base}/`);
  });
}
