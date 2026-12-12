import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import usePageMeta, { PAGE_META, metaKeyForPath } from "../hooks/usePageMeta";
import useEntityMeta from "../hooks/useEntityMeta";
import { applyPageMeta, entityPath, hasPageMeta } from "../seo/entityMeta.js";
import { api } from "../services/api";

vi.mock("../services/api", () => ({ api: { get: vi.fn() } }));

// Design D5: a public detail page (match, team, club, tournament, player) gets
// the title, description, share tags and JSON-LD the backend builds. A fresh
// visit has them in the server HTML; an in-app visit fetches them.

const MATCH = "/match/0123456789abcdef01234567";
const TEAM = "/teams/89abcdef0123456789abcdef";

const META = {
  path: TEAM,
  title: "Baldia Zalmi – Cricket Team | CricAll",
  description: "Baldia Zalmi from Karachi: squad, fixtures, results and player stats on CricAll.",
  url: `https://cricall.online${TEAM}`,
  image: "https://api.cricall.online/uploads/teams/zalmi.png",
  ogType: "profile",
  jsonLd: [
    { "@context": "https://schema.org", "@type": "SportsTeam", name: 'Baldia "</script>" Zalmi' },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [] },
  ],
};

function RouteProbe({ path }) {
  usePageMeta(metaKeyForPath(path), path);
  useEntityMeta(path);
  return null;
}

const head = (selector, attribute = "content") => document.head.querySelector(selector)?.getAttribute(attribute);
const pageLd = () => [...document.head.querySelectorAll('script[type="application/ld+json"][data-page-meta]')];

beforeEach(() => {
  vi.clearAllMocks();
  document.head.innerHTML = [
    '<meta name="description" content="Home description" />',
    '<meta property="og:title" content="Home" />',
    '<meta property="og:image" content="https://cricall.online/social-share.png" />',
    '<script type="application/ld+json">{"@type":"Organization"}</script>',
  ].join("");
  document.body.innerHTML = '<div id="seo-fallback"><h2>CricAll</h2></div>';
  document.title = "Home";
});

describe("entityPath", () => {
  it("knows the detail pages the server describes, and nothing else", () => {
    expect(entityPath(`${MATCH}/`)).toBe(MATCH);
    expect(entityPath("/matches/0123456789abcdef01234567")).toBe("/matches/0123456789abcdef01234567");
    expect(entityPath("/club/Crescent-Club")).toBe("/club/Crescent-Club");
    expect(entityPath("/series/karachi-cup/table")).toBe("/series/karachi-cup/table");
    expect(entityPath("/series/karachi-cup/articles/preview")).toBeNull();
    expect(entityPath("/teams/leagues")).toBeNull();
    expect(entityPath("/players")).toBeNull();
    expect(entityPath("/about")).toBeNull();
  });
});

describe("applyPageMeta", () => {
  it("sets the title, description, canonical, share tags and JSON-LD of the page", () => {
    applyPageMeta(META);
    expect(document.title).toBe(META.title);
    expect(head('meta[name="description"]')).toBe(META.description);
    expect(head('link[rel="canonical"]', "href")).toBe(META.url);
    expect(head('meta[property="og:title"]')).toBe(META.title);
    expect(head('meta[name="twitter:title"]')).toBe(META.title);
    expect(head('meta[property="og:url"]')).toBe(META.url);
    expect(head('meta[property="og:image"]')).toBe(META.image);
    expect(head('meta[property="og:type"]')).toBe("profile");
    const blocks = pageLd();
    expect(blocks.map((el) => JSON.parse(el.textContent)["@type"])).toEqual(["SportsTeam", "BreadcrumbList"]);
    // The name stays text inside the script; nothing else is injected.
    expect(JSON.parse(blocks[0].textContent).name).toBe('Baldia "</script>" Zalmi');
    expect(hasPageMeta(TEAM)).toBe(true);
    // The site-wide Organization block is left alone.
    expect(document.head.querySelectorAll('script[type="application/ld+json"]:not([data-page-meta])')).toHaveLength(1);
  });
});

describe("RouteMeta on detail pages", () => {
  it("keeps the server's meta on a fresh visit and does not fetch it again", () => {
    document.title = "Server title | CricAll";
    document.head.insertAdjacentHTML(
      "beforeend",
      `<link rel="canonical" href="https://cricall.online/club/crescent-club" /><script type="application/ld+json" data-page-meta="/club/Crescent-Club">{}</script>`,
    );
    render(<RouteProbe path="/club/Crescent-Club" />);
    expect(document.title).toBe("Server title | CricAll");
    expect(head('link[rel="canonical"]', "href")).toBe("https://cricall.online/club/crescent-club");
    expect(pageLd()).toHaveLength(1);
    expect(api.get).not.toHaveBeenCalled();
    expect(document.getElementById("seo-fallback")).toHaveAttribute("hidden");
  });

  it("fetches the page's meta after an in-app navigation and drops the previous page's JSON-LD", async () => {
    document.head.insertAdjacentHTML("beforeend", `<script type="application/ld+json" data-page-meta="${MATCH}">{}</script>`);
    api.get.mockResolvedValue({ data: { meta: META } });
    render(<RouteProbe path={TEAM} />);

    // Straight away: the route's generic texts, and no stale match JSON-LD.
    expect(document.title).toBe(PAGE_META.teams.title);
    expect(head('meta[property="og:title"]')).toBe(PAGE_META.teams.title);
    expect(hasPageMeta(MATCH)).toBe(false);
    expect(api.get).toHaveBeenCalledWith("/seo/meta", { params: { path: TEAM } });

    await waitFor(() => expect(document.title).toBe(META.title));
    expect(head('meta[property="og:image"]')).toBe(META.image);
    expect(hasPageMeta(TEAM)).toBe(true);
  });

  it("keeps the generic texts when the record is hidden (meta null) or the request fails", async () => {
    api.get.mockResolvedValueOnce({ data: { meta: null } });
    const { rerender } = render(<RouteProbe path={MATCH} />);
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(1));
    expect(document.title).toBe(PAGE_META.match.title);
    expect(pageLd()).toHaveLength(0);

    api.get.mockRejectedValueOnce(new Error("offline"));
    rerender(<RouteProbe path={TEAM} />);
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(document.title).toBe(PAGE_META.teams.title);
  });

  it("ignores an answer that arrives after the visitor has moved on", async () => {
    let resolveTeam;
    api.get.mockImplementationOnce(() => new Promise((resolve) => (resolveTeam = resolve)));
    const { rerender } = render(<RouteProbe path={TEAM} />);
    rerender(<RouteProbe path="/about" />);
    resolveTeam({ data: { meta: META } });
    await Promise.resolve();
    await Promise.resolve();
    expect(document.title).toBe(PAGE_META.about.title);
    expect(hasPageMeta(TEAM)).toBe(false);
  });

  it("does not ask the API on pages that are not detail pages", () => {
    render(<RouteProbe path="/tournaments" />);
    expect(api.get).not.toHaveBeenCalled();
    expect(document.title).toBe(PAGE_META.tournaments.title);
    expect(head('meta[property="og:url"]')).toBe("https://cricall.online/tournaments");
  });

  it("drops og:url on private pages", () => {
    document.head.insertAdjacentHTML("beforeend", '<meta property="og:url" content="https://cricall.online/" />');
    render(<RouteProbe path="/login" />);
    expect(head('meta[property="og:url"]')).toBeUndefined();
    expect(head('meta[name="robots"]')).toBe("noindex");
  });
});
