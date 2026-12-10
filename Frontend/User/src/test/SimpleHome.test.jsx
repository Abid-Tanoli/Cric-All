import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SimpleHome, { LEVEL_TILES } from "../pages/home/SimpleHome";
import { homeSections } from "../pages/home/homeSections";
import CommunityConfigContext from "../community/CommunityConfigContext";
import { getFeed } from "../services/communityApi";
import useBlogs from "../components/useBlogs";

vi.mock("../services/communityApi", () => ({ getFeed: vi.fn(), getCommunityConfig: vi.fn() }));
vi.mock("../components/BlogGallery", () => ({
  default: () => null,
  BlogList: ({ blogs }) => (
    <ul>
      {blogs.map((b) => (
        <li key={b._id}>{b.title}</li>
      ))}
    </ul>
  ),
}));
vi.mock("../components/useBlogs", () => ({ default: vi.fn() }));
vi.mock("../components/GlobalSearch", () => ({ default: () => null }));
vi.mock("../components/ads/AdSlot", () => ({ default: () => null }));

const team = (id, name, shortName) => ({ _id: id, name, shortName });
const opl = { _id: "t-opl", name: "Orangi Premier League" };
const hours = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();

const matches = [
  { _id: "next-late", status: "upcoming", startAt: hours(48), tournament: opl, venue: "KMC Ground", teams: [team("a", "Sky Sports", "SKY"), team("b", "Young Star", "YST")] },
  { _id: "old", status: "completed", startAt: hours(-200), tournament: opl, teams: [team("c", "Old A"), team("d", "Old B")], result: { description: "Old A won by 2 runs" } },
  {
    _id: "live",
    status: "live",
    startAt: hours(-1),
    tournament: opl,
    teams: [team("e", "Baldia Zalmi", "BAL"), team("f", "Khan Associates", "KHA")],
    innings: [{ team: { _id: "f" }, runs: 98, wickets: 4, balls: 75 }],
    result: { description: "stale draft result" },
  },
  {
    _id: "done",
    status: "completed",
    source: "manual",
    startAt: hours(-20),
    tournament: opl,
    teams: [team("g", "Orangi United", "ORU"), team("h", "Family Stallions", "FST")],
    result: { description: "Orangi United won by 5 wickets" },
  },
  { _id: "next-soon", status: "upcoming", startAt: hours(3), teams: [team("i", "Ittehad Sports", "ITS"), team("j", "Orangi Warriors", "ORW")] },
];

const renderHome = (props = {}, community = { enabled: false }) =>
  render(
    <CommunityConfigContext.Provider value={{ status: "ready", postMode: "auto", refresh: () => {}, ...community }}>
      <MemoryRouter>
        <SimpleHome matches={matches} tournaments={[{ _id: "t-opl", slug: "opl-2026", name: "Orangi Premier League" }]} {...props} />
      </MemoryRouter>
    </CommunityConfigContext.Provider>
  );

// Plain selectors: role queries compute accessible names, which is slow in jsdom.
const section = (id) => document.querySelector(`section[aria-labelledby="${id}"]`);
const hrefs = (el) => [...el.querySelectorAll("a")].map((a) => a.getAttribute("href"));

const rows = (id) => [...section(id).querySelectorAll('[data-slot="match-row"]')];

beforeEach(() => {
  getFeed.mockReset().mockResolvedValue({ posts: [] });
  useBlogs.mockReset().mockReturnValue({ blogs: [], loading: false, failed: false, slow: false });
});

// T8.4 / docs/product/10-LOCAL-BROWSE.md §3.1: CricAll's own Home, not a copy of
// any big site's layout.
describe("Simple Home", () => {
  it("splits matches into live, coming up (soonest first) and results (latest first)", () => {
    const { live, next, results } = homeSections(matches);
    expect(live.map((m) => m._id)).toEqual(["live"]);
    expect(next.map((m) => m._id)).toEqual(["next-soon", "next-late"]);
    expect(results.map((m) => m._id)).toEqual(["done", "old"]);
  });

  it("opens with one hero: fixed words and one big button", () => {
    renderHome();
    const hero = section("home-hero");
    expect(hero).toHaveTextContent("Local cricket, live");
    // D3: no counts in the hero ("7 results" read like search results, and the
    // text changed size when matches loaded).
    expect(hero).toHaveTextContent("Clubs, schools and colleges score their matches here, ball by ball.");
    expect(hero.textContent).not.toMatch(/\d/);
    expect(hrefs(hero)).toEqual(["/register"]);
    expect(hero).toHaveTextContent("Score your match free");
  });

  it("signed in, the hero button opens My club", () => {
    renderHome({ user: { _id: "u1" } });
    expect(section("home-hero")).toHaveTextContent("Open My club");
    expect(hrefs(section("home-hero"))).toEqual(["/organization"]);
  });

  it("a live match is a full-width card: full names, big score, Follow live", () => {
    renderHome();
    const live = section("home-live");
    expect(live).toHaveTextContent("Baldia Zalmi");
    expect(live).toHaveTextContent("Khan Associates");
    expect(live).toHaveTextContent("98/4");
    expect(live).toHaveTextContent("12.3 overs");
    expect(live).toHaveTextContent("Yet to bat");
    // A live match may carry a stale draft result; it is not shown.
    expect(live).not.toHaveTextContent("stale draft result");
    expect(hrefs(live)).toEqual(["/match/live"]);
    expect(live).toHaveTextContent("Follow live");
  });

  it("a side whose innings has not begun is yet to bat, not 0/0", () => {
    // The scorer app adds an empty innings for the chasing side; Matches already
    // shows "Yet to bat" for it, and Home must say the same.
    const chasing = {
      _id: "live-chase",
      status: "live",
      startAt: hours(-1),
      teams: [team("e", "Baldia Zalmi", "BAL"), team("f", "Khan Associates", "KHA")],
      innings: [
        { team: { _id: "f" }, runs: 30, wickets: 0, balls: 12 },
        { team: { _id: "e" }, runs: 0, wickets: 0, balls: 0 },
      ],
    };
    renderHome({ matches: [chasing] });
    const rows = [...section("home-live").querySelectorAll("li li")];
    const batting = rows.find((li) => li.textContent.includes("Khan Associates"));
    const waiting = rows.find((li) => li.textContent.includes("Baldia Zalmi"));
    expect(batting).toHaveTextContent("30/0");
    expect(waiting).toHaveTextContent("Yet to bat");
    expect(waiting.textContent).not.toMatch(/\d+\/\d+/);
  });

  it("coming up lists the next matches with their start time, soonest first", () => {
    renderHome();
    const [first, second] = rows("home-next");
    expect(first).toHaveTextContent("Ittehad Sports");
    expect(first).toHaveTextContent("Orangi Warriors");
    expect(second).toHaveTextContent("Sky Sports");
    expect(second).toHaveTextContent("Young Star");
    expect(second).toHaveTextContent("Orangi Premier League · KMC Ground");
    // The badge is the start day and time, not the word "Upcoming".
    expect(first.textContent).not.toMatch(/Upcoming/);
    expect(first).toHaveAttribute("href", "/match/next-soon");
  });

  it("latest results show the result and mark paper scorecards", () => {
    renderHome();
    const results = section("home-results");
    const [first] = rows("home-results");
    expect(first).toHaveTextContent("Orangi United");
    expect(first).toHaveTextContent("Family Stallions");
    expect(first).toHaveTextContent("Orangi United won by 5 wickets");
    expect(first).toHaveTextContent("Scorecard only");
    expect(hrefs(results)).toContain("/live");
  });

  it("find your team: the local levels as tiles", () => {
    renderHome();
    expect(hrefs(section("home-levels"))).toEqual(LEVEL_TILES.map((t) => `/teams?orgType=${t.value}`));
    expect(section("home-levels")).toHaveTextContent("Schools");
  });

  it("lists tournaments by their public link", () => {
    renderHome();
    expect(hrefs(section("home-tournaments")).sort()).toEqual(["/series/opl-2026", "/tournaments"]);
  });

  it("with no matches it says so and still offers the levels", () => {
    renderHome({ matches: [] });
    expect(screen.getByText("No matches yet")).toBeInTheDocument();
    expect(screen.getByText("Be the first club to score one.")).toBeInTheDocument();
    expect(section("home-live")).toBeNull();
    expect(section("home-levels")).not.toBeNull();
  });

  it("shows the latest community posts when Community is on and has posts", async () => {
    getFeed.mockResolvedValue({
      posts: [{ _id: "p1", title: "Welcome to CricAll", createdAt: hours(-2), authorUser: { _id: "u1", name: "Abid" } }],
    });
    renderHome({}, { enabled: true });
    const text = await screen.findByText("Welcome to CricAll");
    expect(text.closest("a")).toHaveAttribute("href", "/community/post/p1");
    expect(text.closest("a")).toHaveTextContent("Abid");
    expect(getFeed).toHaveBeenCalledWith({ limit: 3 });
  });

  it("hides Community when it is on but empty", async () => {
    renderHome({}, { enabled: true });
    await waitFor(() => expect(getFeed).toHaveBeenCalled());
    expect(section("home-community")).toBeNull();
  });

  it("leaves Stories out while there are none, or they fail or are slow to load", () => {
    useBlogs.mockReturnValue({ blogs: [], loading: false, failed: true, slow: true });
    renderHome();
    expect(section("home-stories")).toBeNull();
    expect(screen.queryByText(/taking longer than expected/)).toBeNull();
  });

  it("shows Stories with a link to all of them once some have loaded", () => {
    useBlogs.mockReturnValue({ blogs: [{ _id: "b1", title: "Final day at KMC" }], loading: false, failed: false, slow: false });
    renderHome();
    const stories = section("home-stories");
    expect(stories).toHaveTextContent("Final day at KMC");
    expect(hrefs(stories)).toContain("/news");
  });
});
