import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const get = vi.fn();
vi.mock("../services/api", () => ({ api: { get: (...args) => get(...args) } }));

import LeagueDetails from "../pages/LeagueDetails";
import LeagueTeams from "../pages/LeagueTeams";
import PlayerComparison from "../pages/PlayerComparison";
import Summary from "../pages/Summary";
import Videos from "../pages/Videos";

const show = (path, route, element) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={route} element={element} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  get.mockReset();
});

describe("Compare players", () => {
  const players = {
    a1: { _id: "a1", name: "Ali Khan", playingRole: "Batsman", stats: { matches: 3, runs: 90 } },
    b2: { _id: "b2", name: "Bilal Shah", playingRole: "Bowler", stats: { matches: 3, runs: 12 } },
  };

  it("opens with the player named in the link (the player page's Compare button)", async () => {
    get.mockImplementation((url) => Promise.resolve({ data: players[url.split("/").pop()] }));
    show("/compare?p1=a1", "/compare", <PlayerComparison />);
    expect(await screen.findByDisplayValue("Ali Khan")).toBeInTheDocument();
    expect(screen.getByText("Pick one more player")).toBeInTheDocument();
  });

  it("compares two players named in the path", async () => {
    get.mockImplementation((url) => Promise.resolve({ data: players[url.split("/").pop()] }));
    show("/compare/a1/b2", "/compare/:player1Id/:player2Id?", <PlayerComparison />);
    expect(await screen.findByRole("heading", { name: "Batting" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Bilal Shah" })).toBeInTheDocument();
  });

  it("stays usable when the link names a player that is gone", async () => {
    get.mockRejectedValue(new Error("404"));
    show("/compare?p1=gone", "/compare", <PlayerComparison />);
    expect(await screen.findByText("Pick two players above")).toBeInTheDocument();
  });
});

describe("Videos", () => {
  it("opens the video itself, and only for a web link", async () => {
    get.mockResolvedValue({
      data: [
        { _id: "v1", title: "Final highlights", videoUrl: "https://video.example/1" },
        { _id: "v2", title: "Odd link", videoUrl: "javascript:alert(1)" },
        { _id: "v3", title: "No video" },
      ],
    });
    show("/videos", "/videos", <Videos />);
    const link = await screen.findByRole("link", { name: "Final highlights" });
    expect(link).toHaveAttribute("href", "https://video.example/1");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByText("Odd link").closest("a")).toBeNull();
    expect(screen.queryByText("No video")).not.toBeInTheDocument();
  });
});

describe("Match summary", () => {
  it("shows each innings under the team that batted, with its top batter", async () => {
    const batting = [
      { player: { _id: "p1", name: "Opener" }, runs: 12, balls: 10 },
      { player: { _id: "p2", name: "Finisher" }, runs: 40, balls: 21 },
    ];
    get.mockResolvedValue({
      data: {
        _id: "m1", status: "completed", venue: "KMC Ground", startAt: "2026-12-12T09:00:00Z",
        teams: [{ _id: "t1", name: "Alpha" }, { _id: "t2", name: "Beta" }],
        result: { description: "Beta won by 5 wickets" },
        manOfMatch: { name: "Finisher" },
        innings: [{ team: { _id: "t2", name: "Beta" }, runs: 90, wickets: 3, overs: 10, balls: 60, status: "completed", batting }],
      },
    });
    show("/summary/m1", "/summary/:matchId", <Summary />);
    expect(await screen.findByRole("heading", { level: 1, name: "Match summary" })).toBeInTheDocument();
    expect(screen.getAllByText("Beta won by 5 wickets").length).toBeGreaterThan(0);
    const innings = screen.getByRole("heading", { level: 2, name: "Beta" }).closest("section");
    expect(within(innings).getByText("90/3", { exact: false })).toBeInTheDocument();
    expect(within(innings).getByText("Finisher")).toBeInTheDocument();
    // The page used to sort the scorecard's own list in place.
    expect(batting[0].player.name).toBe("Opener");
  });

  it("says so when the match is gone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    get.mockRejectedValue(new Error("404"));
    show("/summary/gone", "/summary/:matchId", <Summary />);
    expect(await screen.findByText("Match not found")).toBeInTheDocument();
  });
});

describe("League pages", () => {
  it("each league card is a link", async () => {
    get.mockResolvedValue({ data: [{ _id: "l1", name: "Karachi League", teams: [{}], format: "T10" }] });
    show("/teams/leagues", "/teams/leagues", <LeagueTeams />);
    const link = await screen.findByRole("link", { name: /Karachi League/ });
    expect(link).toHaveAttribute("href", "/teams/leagues/l1");
    expect(link).toHaveTextContent("1 team");
  });

  it("a league opens on its teams and has tabs for the rest", async () => {
    get.mockResolvedValue({
      data: { _id: "l1", name: "Karachi League", format: "T10", totalTeams: 1, totalPlayers: 2, teams: [{ _id: "t1", name: "Alpha", players: [{}, {}] }] },
    });
    show("/teams/leagues/l1", "/teams/leagues/:leagueId", <LeagueDetails />);
    expect(await screen.findByRole("heading", { level: 1, name: "Karachi League" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alpha" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Matches" })).toBeInTheDocument();
  });
});
