// Static HTML per sitemap route, for crawlers and link previews that do not
// run JavaScript. The SPA has one index.html for every path, so without this
// each page shows them the home page's title and description.
//
// After Vite and the other plugins have produced the final index.html, this
// plugin writes:
//   - one copy per route in public/sitemap.xml, with that route's title,
//     description, og:*, twitter:*, canonical link and og:url from
//     src/seo/pageMeta.js: dist/index.html for "/", dist/<route>/index.html
//     for the others;
//   - dist/app.html, the shell for every other path: home texts and no
//     canonical, so a match or player page never points at the home page;
//   - dist/noindex.html, the same shell plus <meta name="robots"
//     content="noindex">, for private pages (NOINDEX_ROUTES: sign-in, account,
//     owner dashboard, overlay).
// public/serve.json sends each sitemap route to its file, private routes to
// noindex.html and everything else to app.html. src/test/seoPages.test.js
// keeps the sitemap, PAGE_META, NOINDEX_ROUTES and serve.json in step.

import fs from "node:fs";
import path from "node:path";
import { PAGE_META, SITE_URL, canonicalUrl, metaKeyForPath } from "../src/seo/pageMeta.js";

export const APP_SHELL_FILE = "app.html";
export const NOINDEX_SHELL_FILE = "noindex.html";

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The paths listed in a sitemap.xml, e.g. ["/", "/live"]. */
export function sitemapRoutes(xml, siteUrl = SITE_URL) {
  return [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(([, loc]) => {
    if (loc !== siteUrl && !loc.startsWith(`${siteUrl}/`)) {
      throw new Error(`seo-pages: sitemap URL ${loc} is not on ${siteUrl}`);
    }
    return loc.slice(siteUrl.length) || "/";
  });
}

/** Output file of a route: "/" -> "index.html", "/live" -> "live/index.html". */
export function pageFileName(route) {
  const trimmed = String(route).replace(/^\/+|\/+$/g, "");
  return trimmed ? `${trimmed}/index.html` : "index.html";
}

function replaceTag(html, pattern, label, replacement) {
  const found = html.match(new RegExp(pattern.source, "g")) || [];
  if (found.length !== 1) {
    throw new Error(`seo-pages: expected one ${label} in index.html, found ${found.length}`);
  }
  // A function, so "$&" or "$1" in the copy stays literal.
  return html.replace(pattern, () => replacement);
}

const metaTag = (attr, name) => new RegExp(`<meta ${attr}="${name}" content="[^"]*"\\s*/?>`);

/**
 * The built index.html with one page's title, description and social tags.
 * With a url it also gets the canonical link and og:url; without one (the app
 * shells) it gets neither. With robots it gets that robots meta tag.
 */
export function renderPageHtml(html, { title, description, url, robots }) {
  if (/<meta\b[^>]*name="robots"/i.test(html)) {
    throw new Error("seo-pages: index.html must not have a static robots meta tag; the build adds it to noindex.html");
  }
  if (/<link\b[^>]*rel="canonical"/i.test(html)) {
    throw new Error("seo-pages: index.html must not have a static canonical link; the build adds one per page");
  }
  if (/<meta\b[^>]*property="og:url"/i.test(html)) {
    throw new Error("seo-pages: index.html must not have a static og:url; the build adds one per page");
  }
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const u = url ? escapeHtml(url) : "";
  const newLine = html.includes("\r\n") ? "\r\n    " : "\n    ";
  const robotsTag = robots ? `${newLine}<meta name="robots" content="${escapeHtml(robots)}" />` : "";
  const canonicalTag = u ? `${newLine}<link rel="canonical" href="${u}" />` : "";

  let out = html;
  out = replaceTag(out, /<title>[^<]*<\/title>/, "<title>", `<title>${t}</title>`);
  out = replaceTag(
    out,
    metaTag("name", "description"),
    "meta description",
    `<meta name="description" content="${d}" />${robotsTag}${canonicalTag}`,
  );
  out = replaceTag(out, metaTag("property", "og:title"), "og:title", `<meta property="og:title" content="${t}" />`);
  out = replaceTag(
    out,
    metaTag("property", "og:description"),
    "og:description",
    `<meta property="og:description" content="${d}" />${u ? `${newLine}<meta property="og:url" content="${u}" />` : ""}`,
  );
  out = replaceTag(out, metaTag("name", "twitter:title"), "twitter:title", `<meta name="twitter:title" content="${t}" />`);
  out = replaceTag(
    out,
    metaTag("name", "twitter:description"),
    "twitter:description",
    `<meta name="twitter:description" content="${d}" />`,
  );
  return out;
}

/** Vite plugin: adds the per-route pages and the app shell to the build. */
export function seoPages() {
  let sitemapFile;
  return {
    name: "seo-pages",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      sitemapFile = path.join(config.publicDir, "sitemap.xml");
    },
    generateBundle(_options, bundle) {
      const index = bundle["index.html"];
      if (!index || index.type !== "asset" || typeof index.source !== "string") {
        this.error("seo-pages: the build has no index.html");
      }
      const template = index.source;
      const routes = sitemapRoutes(fs.readFileSync(sitemapFile, "utf8"));

      this.emitFile({ type: "asset", fileName: APP_SHELL_FILE, source: renderPageHtml(template, PAGE_META.home) });
      this.emitFile({
        type: "asset",
        fileName: NOINDEX_SHELL_FILE,
        source: renderPageHtml(template, { ...PAGE_META.home, robots: "noindex" }),
      });
      for (const route of routes) {
        const meta = PAGE_META[metaKeyForPath(route)];
        if (!meta) this.error(`seo-pages: sitemap route ${route} has no entry in PAGE_META (src/seo/pageMeta.js)`);
        const html = renderPageHtml(template, { ...meta, url: canonicalUrl(route) });
        if (route === "/") index.source = html;
        else this.emitFile({ type: "asset", fileName: pageFileName(route), source: html });
      }
    },
  };
}
