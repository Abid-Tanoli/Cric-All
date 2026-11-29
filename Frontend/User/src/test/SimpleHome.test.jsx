import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SimpleHome, { stripMatches, tournamentOf } from "../pages/home/SimpleHome";
import CommunityConfigContext from "../community/CommunityConfigContext";
import { getFeed } from "../services/communityApi";

vi.mock("../services/communityApi", () => ({ getFeed: vi.fn(), getCommunityConfig: vi.fn() }));
vi.mock("../components/BlogGallery", () => ({ default: () => null }));
vi.mock("../components/GlobalSearch", () => ({ default: () => null }));
vi.mock("../components/ads/AdSlot", () => ({ default: () => null }));

const team = (id, name, shortName) => ({ _id: id, name, shortName });
const opl = { _id: "t-opl", name: "Orangi Premier League" };
const cup = { _id: "t-cup", name: "Baldia Cup" };
const hours = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();

const matches = [
  { _id: "next-late", status: "upcoming", startAt: hours(48), tournament: cup, teams: [team("a", "Sky Sports", "SKY"), team("b", "Young Star", "YST")] },
  { _id: "old", status: "completed", startAt: hours(-200), tournament: opl, teams: [team("c", "Old A"), team("d", "Old B")], result: { description: "Old A won by 2 runs" } },
  {
    _id: "live",
    status: "live",
    matchNumber: 3,
    venue: "KMC Ground",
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
    result: { description: "ORU won by 5 wickets" },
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
const cards = () => [...document.querySelectorAll('section[aria-label="Matches"] article')];
const cardText = () => cards().map((c) => c.textContent);

beforeEach(() => getFeed.mockReset().mockResolvedValue({ posts: [] }));

// T8.4 / docs/product/10-LOCAL-BROWSE.md §3.1.
describe("Simple Home", () => {
  it("orders the score strip live, then latest results, then next matches", () => {
    expect(stripMatches(matches).map((m) => m._id)).toEqual(["live", "done", "old", "next-soon", "next-late"]);
  });

  it("names a match's tournament, or none", () => {
    expect(tournamentOf(matches[2])).toEqual({ key: "t-opl", id: "t-opl", name: "Orangi Premier League" });
    expect(tournamentOf(matches[4]).key).toBeNull();
  });

  it("shows each match as a card with status, score, result and links", () => {
    renderHome();
    const [live, done] = cards();
    expect(live).toHaveTextContent("Live");
    expect(live).toHaveTextContent("Match 3 • KMC Ground");
    expect(live).toHaveTextContent("(12.3)98/4");
    expect(live).not.toHaveTextContent("stale draft result");
    expect([...live.querySelectorAll("a")].map((a) => [a.textContent.includes("BAL") ? "match" : a.textContent, a.getAttribute("href")])).toEqual([
      ["match", "/match/live"],
      ["Table", "/series/t-opl/table"],
    ]);
    // A paper scorecard says so (Cricinfo's "not covered live").
    expect(done).toHaveTextContent("Scorecard only");
    expect(done).toHaveTextContent("ORU won by 5 wickets");
    expect(cardText()[3]).toMatch(/Today|Tomorrow/);
  });

  it("tournament chips with counts filter the strip", () => {
    renderHome();
    const chips = [...document.querySelectorAll('[role="group"][aria-label="Tournaments"] button')];
    expect(chips.map((b) => b.textContent)).toEqual(["All (5)", "Orangi Premier League (3)", "Baldia Cup (1)"]);
    fireEvent.click(chips[2]);
    expect(cards()).toHaveLength(1);
    expect(cardText()[0]).toMatch(/SKY/);
    fireEvent.click(chips[0]);
    expect(cards()).toHaveLength(5);
  });

  it("one big button: Join free when signed out, Open My club when signed in", () => {
    const { unmount } = renderHome();
    expect(screen.getByRole("link", { name: "Join free" })).toHaveAttribute("href", "/register");
    unmount();
    renderHome({ user: { _id: "u1" } });
    expect(screen.getByRole("link", { name: "Open My club" })).toHaveAttribute("href", "/organization");
  });

  it("lists tournaments by their public link", () => {
    renderHome();
    const section = screen.getByRole("region", { name: "Tournaments" });
    expect(within(section).getByRole("link", { name: /Orangi Premier League/ })).toHaveAttribute("href", "/series/opl-2026");
  });

  it("says so when there are no matches", () => {
    renderHome({ matches: [] });
    expect(screen.getByText("No live or upcoming matches right now.")).toBeInTheDocument();
  });

  it("shows the latest community posts when Community is on and has posts", async () => {
    getFeed.mockResolvedValue({
      posts: [{ _id: "p1", title: "Welcome to CricAll", createdAt: hours(-2), authorUser: { _id: "u1", name: "Abid" } }],
    });
    renderHome({}, { enabled: true });
    const link = await screen.findByRole("link", { name: /Welcome to CricAll/ });
    expect(link).toHaveAttribute("href", "/community/post/p1");
    expect(link).toHaveTextContent("Abid");
    expect(getFeed).toHaveBeenCalledWith({ limit: 3 });
  });

  it("hides Community when it is off or empty", async () => {
    renderHome({}, { enabled: true });
    await waitFor(() => expect(getFeed).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Community" })).not.toBeInTheDocument();
  });
});
