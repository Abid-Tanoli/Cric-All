// Head tags for public detail pages: a match, team, club, tournament or player
// (design D5, docs/brand/07-DESIGN-ARCHITECTURE.md). The backend builds their
// title, description, share picture and JSON-LD (Backend/src/services/
// seoPageService.js). On a fresh visit nginx serves these URLs through
// GET /api/seo/page, so the HTML already carries them; after an in-app
// navigation the app asks GET /api/seo/meta and applies the same values here.
// One builder, so the server, the browser and link previews always agree.
//
// Plain DOM code with no React, so usePageMeta and useEntityMeta share it.

import { SITE_URL } from "./pageMeta.js";

const ID = "[a-f0-9]{24}";

// The same paths the backend answers for (ROUTES in seoPageService.js).
const ENTITY_ROUTES = [
  new RegExp(`^/(?:match|matches|summary)/${ID}$`, "i"),
  new RegExp(`^/teams/${ID}$`, "i"),
  /^\/club\/[a-z0-9][a-z0-9-]{0,99}$/i,
  /^\/series\/[a-z0-9][a-z0-9-]{0,99}(?:\/[a-z-]{1,30})?$/i,
  new RegExp(`^/players/${ID}$`, "i"),
];

/** The share picture for pages without their own (public/social-share.png). */
export const DEFAULT_SHARE_IMAGE = `${SITE_URL}/social-share.png`;

const PAGE_LD = 'script[type="application/ld+json"][data-page-meta]';

/** The detail-page path of a URL (no query, no trailing slash), or null. */
export function entityPath(pathname) {
  const path = String(pathname || "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return ENTITY_ROUTES.some((pattern) => pattern.test(path)) ? path : null;
}

/**
 * Whether the document already describes this detail page: the server HTML
 * or an earlier apply marks its JSON-LD blocks with the page's path.
 */
export function hasPageMeta(path) {
  return [...document.querySelectorAll(PAGE_LD)].some((el) => el.getAttribute("data-page-meta") === path);
}

/** Removes the JSON-LD of a detail page, so it never outlives its page. */
export function clearPageMeta() {
  document.querySelectorAll(PAGE_LD).forEach((el) => el.remove());
}

function upsert(selector, create, attribute, value) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement(create.tag);
    for (const [name, val] of Object.entries(create.attrs)) element.setAttribute(name, val);
    document.head.appendChild(element);
  }
  element.setAttribute(attribute, value);
}

/** Sets <meta name|property="…" content="…">, creating it when missing. */
export function setMetaTag(kind, name, content) {
  upsert(`meta[${kind}="${name}"]`, { tag: "meta", attrs: { [kind]: name } }, "content", content);
}

export function setCanonical(url) {
  upsert('link[rel="canonical"]', { tag: "link", attrs: { rel: "canonical" } }, "href", url);
}

/**
 * The Open Graph and Twitter tags. The share menu reads og:title, so they
 * follow the page even though link previews only see the server HTML.
 */
export function setSocialMeta({ title, description, url, image = DEFAULT_SHARE_IMAGE, type = "website" }) {
  if (title) {
    setMetaTag("property", "og:title", title);
    setMetaTag("name", "twitter:title", title);
  }
  if (description) {
    setMetaTag("property", "og:description", description);
    setMetaTag("name", "twitter:description", description);
  }
  if (url) setMetaTag("property", "og:url", url);
  else document.head.querySelector('meta[property="og:url"]')?.remove();
  setMetaTag("property", "og:image", image);
  setMetaTag("name", "twitter:image", image);
  setMetaTag("property", "og:type", type);
}

/** Applies meta from GET /api/seo/meta: tags, canonical and JSON-LD. */
export function applyPageMeta(meta) {
  if (!meta?.path || !meta.title) return;
  document.title = meta.title;
  setMetaTag("name", "description", meta.description || "");
  setCanonical(meta.url);
  setSocialMeta({
    title: meta.title,
    description: meta.description,
    url: meta.url,
    image: meta.image || DEFAULT_SHARE_IMAGE,
    type: meta.ogType || "website",
  });
  clearPageMeta();
  for (const block of meta.jsonLd || []) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.setAttribute("data-page-meta", meta.path);
    // textContent, not innerHTML: a name holding "</script>" stays text.
    script.textContent = JSON.stringify(block);
    document.head.appendChild(script);
  }
}
