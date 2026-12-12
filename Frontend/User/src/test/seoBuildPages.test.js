// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { build } from "vite";
import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_META, canonicalUrl, metaKeyForPath } from "../seo/pageMeta.js";
import { APP_SHELL_FILE, NOINDEX_SHELL_FILE, escapeHtml, pageFileName, sitemapRoutes } from "../../scripts/seoPages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const routes = sitemapRoutes(readFileSync(path.join(root, "public/sitemap.xml"), "utf8"));

let outDir;
const builtPage = (file) => readFileSync(path.join(outDir, file), "utf8");
const count = (html, pattern) => (html.match(pattern) || []).length;
// Everything a page loads: scripts, stylesheets, the manifest and the JSON-LD block.
const appParts = (html) => [
  ...[...html.matchAll(/<script\b[^>]*>/g)].map((match) => match[0]),
  ...[...html.matchAll(/<link rel="(?:stylesheet|modulepreload|manifest)"[^>]*>/g)].map((match) => match[0]),
  html.match(/<script type="application\/ld\+json">[\s\S]*?<\/script>/)?.[0],
];

describe("production build: static HTML per sitemap route", () => {
  beforeAll(async () => {
    outDir = await fs.mkdtemp(path.join(os.tmpdir(), "cricall-seo-pages-"));
    await build({
      configFile: path.resolve(root, "vite.config.js"),
      mode: "production",
      logLevel: "silent",
      build: { outDir, emptyOutDir: true },
    });
  }, 180000);

  afterAll(async () => {
    if (outDir) await fs.rm(outDir, { recursive: true, force: true });
  });

  it.each(routes)("%s has its own title, description and canonical", (route) => {
    const html = builtPage(pageFileName(route));
    const meta = PAGE_META[metaKeyForPath(route)];
    const title = escapeHtml(meta.title);
    const description = escapeHtml(meta.description);
    const url = canonicalUrl(route);

    expect(count(html, /<title>/g)).toBe(1);
    expect(html).toContain(`<title>${title}</title>`);
    expect(count(html, /name="description"/g)).toBe(1);
    expect(html).toContain(`<meta name="description" content="${description}" />`);
    expect(count(html, /rel="canonical"/g)).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="${url}" />`);
    expect(html).toContain(`<meta property="og:url" content="${url}" />`);
    expect(html).toContain(`<meta property="og:title" content="${title}" />`);
    expect(html).toContain(`<meta name="twitter:title" content="${title}" />`);
    expect(html).toContain(`<meta name="twitter:description" content="${description}" />`);
    expect(html).not.toContain('name="robots"');
  });

  it("serves the same app as the home page on every route page", () => {
    const home = appParts(builtPage("index.html"));
    expect(home.some((part) => /\/assets\/[^"]+\.js/.test(part))).toBe(true);
    expect(JSON.parse(home.at(-1).replace(/<\/?script[^>]*>/g, ""))["@type"]).toBe("Organization");
    for (const route of routes) {
      expect(appParts(builtPage(pageFileName(route))), route).toEqual(home);
    }
    expect(appParts(builtPage(APP_SHELL_FILE))).toEqual(home);
    expect(appParts(builtPage(NOINDEX_SHELL_FILE))).toEqual(home);
  });

  it("keeps the Ahrefs site-verification tag on the built home page", () => {
    // Ahrefs checks the home page's <head> for this tag to verify ownership.
    expect(builtPage("index.html")).toMatch(/<head>[\s\S]*<meta name="ahrefs-site-verification" content="[0-9a-f]{64}"\s*\/?>[\s\S]*<\/head>/);
  });

  it("writes an app shell with no canonical or og:url for every other route", () => {
    const html = builtPage(APP_SHELL_FILE);
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('property="og:url"');
    expect(html).not.toContain('name="robots"');
    expect(html).toContain(`<title>${escapeHtml(PAGE_META.home.title)}</title>`);
    expect(html).toContain('<div id="root"></div>');
  });

  it("writes a noindex shell for login, account and organization pages", () => {
    const html = builtPage(NOINDEX_SHELL_FILE);
    expect(count(html, /name="robots"/g)).toBe(1);
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('property="og:url"');
    expect(html).toContain('<div id="root"></div>');
  });
});
