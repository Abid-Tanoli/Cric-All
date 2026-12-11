import { loadShell, pageMetaForPath, renderShell } from "../services/seoPageService.js";

// Each answer is cached per path for a minute (seoPageService), so a burst of
// crawlers or app visits costs one database read per page per minute.

// helmet() guards the JSON API with headers meant for API responses. This
// answer is the User app's own page (served on cricall.online through nginx),
// and those headers would break it: the CSP allows only 'self', so the app's
// calls to api.cricall.online, team logos and the AdSense script would be
// blocked. The User app's static server (`serve`) sends none of them, so this
// page drops them too and behaves exactly like the page it stands in for.
const API_ONLY_HEADERS = [
  "Content-Security-Policy",
  "Cross-Origin-Embedder-Policy",
  "Cross-Origin-Opener-Policy",
  "Cross-Origin-Resource-Policy",
  "Origin-Agent-Cluster",
  "Referrer-Policy",
  "Strict-Transport-Security",
  "X-DNS-Prefetch-Control",
  "X-Download-Options",
  "X-Frame-Options",
  "X-Permitted-Cross-Domain-Policies",
  "X-XSS-Protection",
  "Access-Control-Allow-Origin",
  "Access-Control-Allow-Credentials",
  "Vary",
];

/**
 * GET /api/seo/page?path=/match/<id>: the User app's page for a public
 * match, team, club, tournament or player, with that page's title,
 * description, picture, canonical link and JSON-LD (design D5). Any other
 * path, or a record a guest may not see, gets the plain app shell. Only a
 * missing shell is an error (503), so nginx can fall back to the app itself.
 */
export const renderSeoPage = async (req, res) => {
  let shell;
  try {
    shell = await loadShell();
  } catch (error) {
    console.error("SEO page: the User app shell is not reachable:", error.message);
    return res.status(503).type("text/plain").send("The app page is not available right now");
  }

  let meta = null;
  try {
    meta = await pageMetaForPath(req.query.path);
  } catch (error) {
    // A database hiccup must not cost the visitor the page: serve the shell.
    console.error("SEO page: could not build page meta:", error.message);
  }

  for (const header of API_ONLY_HEADERS) res.removeHeader(header);
  res.set("Cache-Control", "no-cache");
  return res.status(200).type("html").send(meta ? renderShell(shell, meta) : shell);
};

/**
 * GET /api/seo/meta?path=/match/<id>: the same meta as JSON, for the User app.
 * After an in-app navigation the browser has no server HTML for the new page,
 * so the app asks here and sets the same title, description, share tags and
 * JSON-LD; server and browser never disagree. `meta` is null for any path the
 * page endpoint would leave plain.
 */
export const getSeoPageMeta = async (req, res) => {
  try {
    const meta = await pageMetaForPath(req.query.path);
    res.set("Cache-Control", "public, max-age=60");
    return res.json({ meta });
  } catch (error) {
    console.error("SEO meta: could not build page meta:", error.message);
    res.set("Cache-Control", "no-store");
    return res.json({ meta: null });
  }
};
