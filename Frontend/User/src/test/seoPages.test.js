// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NOINDEX_ROUTES, PAGE_META, SITE_URL, canonicalUrl, isNoindexPath, metaKeyForPath } from "../seo/pageMeta.js";
import {
  APP_SHELL_FILE,
  NOINDEX_SHELL_FILE,
  escapeHtml,
  pageFileName,
  renderPageHtml,
  sitemapRoutes,
} from "../../scripts/seoPages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const indexHtml = read("index.html");
// From Ahrefs: project Cricall > Settings > Ownership verification > HTML tag.
const AHREFS_TOKEN = "7e9025c56c1c67a9e2f8a02a8b367a82095bc34488eac8947803ae83b50ad0ef";
const routes = sitemapRoutes(read("public/sitemap.xml"));

const metaContent = (html, attr, name) =>
  html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`))?.[1];

const template = [
  "<head>",
  '    <meta name="description" content="Old description" />',
  '    <meta property="og:title" content="Old title" />',
  '    <meta property="og:description" content="Old description" />',
  '    <meta name="twitter:title" content="Old title" />',
  '    <meta name="twitter:description" content="Old description" />',
  "    <title>Old title</title>",
  "</head>",
].join("\n");

describe("renderPageHtml", () => {
  const page = {
    title: "Series & Tournaments | CricAll",
    description: 'Fixtures & "results" for $& more',
    url: "https://cricall.online/tournaments",
  };

  it("writes the page title, description, canonical and social tags", () => {
    const html = renderPageHtml(template, page);
    const title = "Series &amp; Tournaments | CricAll";
    const description = "Fixtures &amp; &quot;results&quot; for $&amp; more";
    expect(html).toContain(`<title>${title}</title>`);
    expect(metaContent(html, "name", "description")).toBe(description);
    expect(metaContent(html, "property", "og:title")).toBe(title);
    expect(metaContent(html, "property", "og:description")).toBe(description);
    expect(metaContent(html, "name", "twitter:title")).toBe(title);
    expect(metaContent(html, "name", "twitter:description")).toBe(description);
    expect(metaContent(html, "property", "og:url")).toBe(page.url);
    expect(html.match(/<link rel="canonical" href="([^"]*)" \/>/g)).toEqual([
      `<link rel="canonical" href="${page.url}" />`,
    ]);
    expect(html).not.toContain("Old ");
  });

  it("leaves the canonical and og:url out when the page has no URL (the app shell)", () => {
    const html = renderPageHtml(template, { title: page.title, description: page.description });
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain("og:url");
    expect(html).toContain("<title>Series &amp; Tournaments | CricAll</title>");
  });

  it("adds a robots meta tag when asked (the noindex shell)", () => {
    const html = renderPageHtml(template, { title: page.title, description: page.description, robots: "noindex" });
    expect(html.match(/<meta name="robots"[^>]*>/g)).toEqual(['<meta name="robots" content="noindex" />']);
    expect(html).not.toContain('rel="canonical"');
    expect(renderPageHtml(template, page)).not.toContain('name="robots"');
  });

  it("refuses a template that already has a robots meta tag", () => {
    const withRobots = template.replace("</head>", '<meta name="robots" content="index" /></head>');
    expect(() => renderPageHtml(withRobots, page)).toThrow(/robots/);
  });

  it("refuses a template that already has a canonical or og:url", () => {
    const withCanonical = template.replace("</head>", '<link rel="canonical" href="https://cricall.online/" /></head>');
    const withOgUrl = template.replace("</head>", '<meta property="og:url" content="https://cricall.online/" /></head>');
    expect(() => renderPageHtml(withCanonical, page)).toThrow(/canonical/);
    expect(() => renderPageHtml(withOgUrl, page)).toThrow(/og:url/);
  });

  it("fails loudly when a tag it has to rewrite is missing", () => {
    const withoutTwitterTitle = template.replace(/^.*twitter:title.*\n/m, "");
    expect(() => renderPageHtml(withoutTwitterTitle, page)).toThrow(/twitter:title/);
  });
});

describe("sitemap routes and page files", () => {
  it("reads the paths of a sitemap", () => {
    const xml =
      "<urlset><url><loc>https://cricall.online/</loc></url><url><loc>https://cricall.online/live</loc></url></urlset>";
    expect(sitemapRoutes(xml)).toEqual(["/", "/live"]);
  });

  it("rejects a sitemap URL on another host", () => {
    expect(() => sitemapRoutes("<loc>https://example.com/live</loc>")).toThrow(/example\.com/);
  });

  it("writes / to index.html and every other route to <route>/index.html", () => {
    expect(pageFileName("/")).toBe("index.html");
    expect(pageFileName("/live")).toBe("live/index.html");
    expect(pageFileName("/teams/leagues")).toBe("teams/leagues/index.html");
    expect(APP_SHELL_FILE).toBe("app.html");
  });
});

describe("canonicalUrl", () => {
  it.each([
    ["/", `${SITE_URL}/`],
    ["", `${SITE_URL}/`],
    ["/live", `${SITE_URL}/live`],
    ["/live/", `${SITE_URL}/live`],
    ["/players/abc", `${SITE_URL}/players/abc`],
    // Same page under two paths: point at one of them.
    ["/series", `${SITE_URL}/tournaments`],
    ["/series/premier-cup", `${SITE_URL}/series/premier-cup`],
    ["/matches/42", `${SITE_URL}/match/42`],
    ["/intl", `${SITE_URL}/international`],
  ])("%s -> %s", (pathname, expected) => {
    expect(canonicalUrl(pathname)).toBe(expected);
  });
});

describe("sitemap pages for crawlers", () => {
  it("has metadata for every sitemap route", () => {
    expect(routes).toHaveLength(10);
    for (const route of routes) {
      expect(PAGE_META[metaKeyForPath(route)], route).toBeDefined();
      expect(canonicalUrl(route), route).toBe(`${SITE_URL}${route}`);
    }
  });

  it("gives /news, /cricket-news and /blogs their own titles (three different pages)", () => {
    expect(metaKeyForPath("/news")).toBe("news");
    expect(metaKeyForPath("/cricket-news")).toBe("cricketNews");
    expect(metaKeyForPath("/blogs")).toBe("blogs");
    const titles = ["news", "cricketNews", "blogs"].map((key) => PAGE_META[key]?.title);
    expect(new Set(titles).size).toBe(3);
  });

  it("keeps every title at 30-59 characters and every description at 110-154 (Ahrefs: too short / too long)", () => {
    for (const [key, meta] of Object.entries(PAGE_META)) {
      expect(meta.title.length, key).toBeGreaterThanOrEqual(30);
      expect(meta.title.length, key).toBeLessThan(60);
      expect(meta.description.length, key).toBeGreaterThanOrEqual(110);
      expect(meta.description.length, key).toBeLessThan(155);
    }
  });

  it("serve.json maps sitemap routes to their files, private routes to the noindex shell, the rest to the app shell", () => {
    const config = JSON.parse(read("public/serve.json"));
    expect(config.rewrites).toEqual([
      ...routes.map((route) => ({ source: route, destination: `/${pageFileName(route)}` })),
      ...NOINDEX_ROUTES.map((route) => ({ source: route, destination: `/${NOINDEX_SHELL_FILE}` })),
      { source: "!**/*.html", destination: `/${APP_SHELL_FILE}` },
    ]);
    expect(config.cleanUrls).toBe(false);
    expect(config.directoryListing).toBe(false);
    // Every HTML page (index, route pages, both shells, offline) is revalidated on each visit.
    const htmlHeaders = config.headers.find((rule) => rule.source === "**/*.html");
    expect(htmlHeaders?.headers).toEqual([{ key: "Cache-Control", value: "no-cache" }]);
  });

  it("runs serve without --single, which would rewrite every route to index.html before serve.json", () => {
    const cmd = read("Dockerfile").match(/^CMD .*$/m)[0];
    expect(cmd).toContain("serve dist -l");
    expect(cmd).not.toMatch(/ -s |--single/);
    expect(read("scripts/pwa-verify.mjs")).not.toMatch(/serve@[\d.]+ -s /);
    expect(JSON.parse(read("vercel.json")).rewrites).toEqual([
      { source: "/(.*)", destination: `/${APP_SHELL_FILE}` },
    ]);
  });
});

describe("noindex for private pages", () => {
  it.each([
    "/login",
    "/login/",
    "/register",
    "/auth",
    "/forgot-password",
    "/reset-password",
    "/reset-password/abc.def",
    "/change-password",
    "/verify-email",
    "/verify-email/tok.en",
    "/verify-phone",
    "/account",
    "/my-players",
    "/dashboard",
    "/organization",
    "/organization/new",
    "/organization/invitations/xyz",
    "/organization/o1/matches/m1/score/batting",
    "/community/new",
    "/overlay/123",
  ])("%s is noindex", (pathname) => {
    expect(isNoindexPath(pathname)).toBe(true);
  });

  it.each(["/", "/live", "/players", "/players/abc", "/organizations", "/community", "/community/post/1", "/match/1", "/club/x"])(
    "%s stays indexable",
    (pathname) => {
      expect(isNoindexPath(pathname)).toBe(false);
    },
  );

  it("lists only routes that exist in the User router and no sitemap route", () => {
    const routerSource = read("src/App.jsx");
    for (const route of NOINDEX_ROUTES) {
      expect(routerSource, route).toContain(`path="${route.replace(/\/\*\*$/, "")}`);
    }
    expect(routes.filter((route) => isNoindexPath(route))).toEqual([]);
  });
});

describe("index.html head", () => {
  it("has no static canonical, og:url or robots tag, so the SPA shell never points a route at the home page", () => {
    expect(indexHtml).not.toMatch(/rel="canonical"/);
    expect(indexHtml).not.toMatch(/property="og:url"/);
    expect(indexHtml).not.toMatch(/name="robots"/);
  });

  it("starts with the home page title and description", () => {
    expect(indexHtml).toContain(`<title>${escapeHtml(PAGE_META.home.title)}</title>`);
    expect(metaContent(indexHtml, "name", "description")).toBe(escapeHtml(PAGE_META.home.description));
    expect(metaContent(indexHtml, "property", "og:title")).toBe(escapeHtml(PAGE_META.home.title));
    expect(metaContent(indexHtml, "property", "og:description")).toBe(escapeHtml(PAGE_META.home.description));
  });

  it("has X (Twitter) card tags with the share image", () => {
    expect(metaContent(indexHtml, "name", "twitter:card")).toBe("summary_large_image");
    expect(metaContent(indexHtml, "name", "twitter:title")).toBe(escapeHtml(PAGE_META.home.title));
    expect(metaContent(indexHtml, "name", "twitter:description")).toBe(escapeHtml(PAGE_META.home.description));
    expect(metaContent(indexHtml, "name", "twitter:image")).toBe(`${SITE_URL}/social-share.png`);
    expect(metaContent(indexHtml, "property", "og:image")).toBe(`${SITE_URL}/social-share.png`);
  });

  // The backend swaps these exact tags for a detail page's own (design D5,
  // Backend/src/services/seoPageService.js renderShell). A tag written another
  // way would silently keep the home text in WhatsApp and Facebook previews.
  it("keeps the tag shapes the server rewrites for match, team, club, tournament and player pages", () => {
    expect(indexHtml).toMatch(/<title>[^<]*<\/title>/);
    for (const [attr, name] of [
      ["name", "description"],
      ["property", "og:type"],
      ["property", "og:title"],
      ["property", "og:description"],
      ["property", "og:image"],
      ["name", "twitter:title"],
      ["name", "twitter:description"],
      ["name", "twitter:image"],
    ]) {
      expect(indexHtml, name).toMatch(new RegExp(`<meta ${attr}="${name}" content="[^"]*"\\s*/?>`));
    }
    expect(indexHtml).toMatch(/<div id="seo-fallback"[^>]*>\s*<h2>[^<]*<\/h2>\s*<p>[^<]*<\/p>/);
    expect(indexHtml).toContain('id="root"');
  });

  it("has the Organization and WebSite JSON-LD blocks with public facts only", () => {
    const blocks = [...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(blocks).toHaveLength(2);
    // Ahrefs flagged the old block (name, url and logo only) as incomplete.
    expect(JSON.parse(blocks[0][1])).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "CricAll",
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/icons/icon-512.png`, width: 512, height: 512 },
      description:
        "CricAll is a cricket website for live scores, scorecards and local club tournaments across Pakistan, where clubs and organizers record their own matches.",
      areaServed: { "@type": "Country", name: "Pakistan" },
    });
    // No SearchAction: the site has no search page for it to point at.
    expect(JSON.parse(blocks[1][1])).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "CricAll",
      url: `${SITE_URL}/`,
      inLanguage: "en",
      // The full Organization above, not a second, partial one.
      publisher: { "@id": `${SITE_URL}/#organization` },
    });
    // The logo is the 512px app icon that `npm run brand` writes to public/icons/.
    expect(read("../Shared/branding/build-brand.mjs")).toContain("{ file: 'icon-512.png', size: 512,");
  });

  it("has the Ahrefs site-verification tag (Ahrefs: Settings > Ownership verification > HTML tag)", () => {
    expect(indexHtml).toContain(`<meta name="ahrefs-site-verification" content="${AHREFS_TOKEN}" />`);
  });

  it("links every sitemap page from the static crawler fallback and the noscript block", () => {
    const fallback = indexHtml.match(/<div id="seo-fallback"[\s\S]*?<\/div>/)[0];
    const noscript = indexHtml.match(/<noscript>[\s\S]*?<\/noscript>/)[0];
    for (const block of [fallback, noscript]) {
      const links = [...block.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
      for (const route of routes.filter((route) => route !== "/")) {
        expect(links, route).toContain(route);
      }
    }
  });
});
