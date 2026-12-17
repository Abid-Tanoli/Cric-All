import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EnhancedMatchTabs from "../components/EnhancedMatchTabs";

// QA 16 Dec 2026, on the public match page's commentary:
// - the first over's balls were labelled 1.1, 1.2 while the score and the
//   fall of wickets said 0.2 ov for the same ball;
// - after a wicket the newest over's "At the crease" listed one batter while
//   the new batter was already at the crease.

const players = [
  { _id: "p1", name: "Adil Raza" },
  { _id: "p2", name: "Babar Aslam" },
  { _id: "p3", name: "Faheem Ashraf" },
  { _id: "b1", name: "Shan Ali" },
];

const delivery = (overrides = {}) => ({
  runs: 0,
  batsmanRuns: 0,
  extraRuns: 0,
  isWide: false,
  isNoBall: false,
  isBye: false,
  isLegBye: false,
  isWicket: false,
  bowler: "b1",
  bowlerName: "Shan Ali",
  batsmanName: "Adil Raza",
  batsmanOnStrike: "p1",
  batsmanNonStrike: "p2",
  ...overrides,
});

// Adil plays a dot, then is caught; Faheem walks in and has not faced yet.
const match = {
  _id: "m1",
  status: "live",
  totalOvers: 2,
  currentInnings: 0,
  teams: [
    { _id: "A", name: "Alpha", players: players.slice(0, 3) },
    { _id: "B", name: "Beta", players: players.slice(3) },
  ],
  innings: [
    {
      team: "A",
      status: "live",
      runs: 0,
      wickets: 1,
      balls: 2,
      batting: [{ player: "p1", runs: 0, balls: 2, isOut: true, dismissalType: "caught", dismissedBy: "b1" }],
      bowling: [{ player: "b1", runs: 0, balls: 2, wickets: 1 }],
      currentBatsman1: "p3",
      currentBatsman2: "p2",
      onStrikeBatsman: "p3",
      currentBowler: "b1",
      oversHistory: [
        {
          overNumber: 0,
          bowler: { _id: "b1", name: "Shan Ali" },
          balls: [
            delivery({ ballNumber: 1 }),
            delivery({ ballNumber: 2, isWicket: true, wicketType: "caught", dismissedPlayer: "p1" }),
          ],
        },
      ],
    },
  ],
};

describe("public commentary after a wicket", () => {
  it("numbers the first over's balls 0.1 and 0.2, like the score", () => {
    render(
      <MemoryRouter>
        <EnhancedMatchTabs match={match} matchId="m1" />
      </MemoryRouter>,
    );
    expect(screen.getAllByText("0.1").length).toBeGreaterThan(0);
    expect(screen.getAllByText("0.2").length).toBeGreaterThan(0);
    expect(screen.queryByText("1.1")).toBeNull();
    expect(screen.queryByText("1.2")).toBeNull();
  });

  it("lists the new batter at the crease before he faces a ball", () => {
    render(
      <MemoryRouter>
        <EnhancedMatchTabs match={match} matchId="m1" />
      </MemoryRouter>,
    );
    const band = screen.getAllByText("At the crease")[0].parentElement;
    expect(within(band).getByText("Faheem Ashraf")).toBeInTheDocument();
    expect(within(band).getByText("Babar Aslam")).toBeInTheDocument();
    expect(within(band).queryByText("Adil Raza")).toBeNull();
    // Faheem took the striker's end.
    expect(within(band).getByText("Faheem Ashraf").textContent).toContain("*");
  });
});
