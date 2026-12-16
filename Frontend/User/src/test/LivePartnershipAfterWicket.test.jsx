import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EnhancedMatchTabs from "../components/EnhancedMatchTabs";
import ScoreBreakdown from "../components/ScoreBreakdown";
import { currentPartnershipOf } from "../../../Shared/scoring/utils/partnership.js";

// Since #161 (16 Dec 2026) the scoring engine closes a stand on the wicket
// ball (endedAt) and opens the next pair's stand on their first ball. Between
// a wicket and the next delivery the last stand is the one that just ended,
// so the Live tab's "Part:" showed the out batter's stand instead of 0 (0b)
// for the new pair.

const players = [
  { _id: "p1", name: "Hamza Khan" },
  { _id: "p2", name: "Babar Aslam" },
  { _id: "p3", name: "Shan Ali" },
  { _id: "b1", name: "Usman Tariq" },
];

const ended = { batsman1: "p1", batsman2: "p2", runs: 7, balls: 4, startedAt: 1, endedAt: 1, endedBy: "p1" };
const open = { batsman1: "p3", batsman2: "p2", runs: 2, balls: 1, startedAt: 2, endedAt: null, endedBy: null };

const liveInnings = (partnerships) => ({
  team: "A",
  status: "live",
  runs: 7 + partnerships.filter((p) => p !== ended).reduce((sum, p) => sum + p.runs, 0),
  wickets: 1,
  balls: 4,
  batting: [
    { player: "p1", runs: 7, balls: 4, isOut: true, dismissalType: "bowled", dismissedBy: "b1" },
  ],
  bowling: [],
  currentBatsman1: "p3",
  currentBatsman2: "p2",
  onStrikeBatsman: "p3",
  partnerships,
});

const matchWith = (innings) => ({
  _id: "m1",
  status: "live",
  currentInnings: 0,
  totalOvers: 20,
  teams: [
    { _id: "A", name: "Alpha", players: players.slice(0, 3) },
    { _id: "B", name: "Beta", players: players.slice(3) },
  ],
  playingXI: [{ team: "A", players: ["p1", "p2", "p3"] }],
  innings: [innings],
});

const renderLiveTab = (match) =>
  render(
    <MemoryRouter>
      <EnhancedMatchTabs match={match} matchId="m1" />
    </MemoryRouter>,
  );

const partLine = () => screen.getByText(/^Part:/).closest("span");

describe("currentPartnershipOf", () => {
  it("is the last stand while it is open", () => {
    expect(currentPartnershipOf({ partnerships: [ended, open] })).toBe(open);
  });

  it("is nothing between a wicket and the next pair's first ball", () => {
    expect(currentPartnershipOf({ partnerships: [ended] })).toBeNull();
  });

  it("reads a stand saved before endedAt was kept as open", () => {
    const old = { batsman1: "p1", batsman2: "p2", runs: 3, balls: 2 };
    expect(currentPartnershipOf({ partnerships: [old] })).toBe(old);
  });

  it("is nothing for an innings with no stands", () => {
    expect(currentPartnershipOf({ partnerships: [] })).toBeNull();
    expect(currentPartnershipOf({})).toBeNull();
    expect(currentPartnershipOf(undefined)).toBeNull();
  });
});

describe("Live tab partnership after a wicket", () => {
  it("shows 0 (0b) for the new pair before they face a ball, not the ended stand", () => {
    renderLiveTab(matchWith(liveInnings([ended])));
    expect(partLine()).toHaveTextContent("Part: 0 (0b)");
  });

  it("shows the new pair's stand once they have faced a ball", () => {
    renderLiveTab(matchWith(liveInnings([ended, open])));
    expect(partLine()).toHaveTextContent("Part: 2 (1b)");
  });
});

describe("Score breakdown partnership after a wicket", () => {
  it("shows no runs for the current partnership until the new pair faces a ball", () => {
    render(<ScoreBreakdown match={matchWith(liveInnings([ended]))} />);
    const card = screen.getByText("Current Partnership").parentElement;
    expect(card).toHaveTextContent("0 runs");
    expect(card).toHaveTextContent("0 balls");
  });
});
