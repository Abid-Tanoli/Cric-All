import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MatchMiniScore from "../components/MatchMiniScore";

const LHR = { _id: "t1", name: "Lahore Lions", shortName: "LHR" };
const KHI = { _id: "t2", name: "Karachi Kings", shortName: "KHI" };

const first = { _id: "i1", team: "t1", runs: 145, wickets: 6, balls: 120 };
const second = { _id: "i2", team: "t2", runs: 98, wickets: 3, balls: 76 };

// Brand refresh step 3.6.
describe("Match mini scoreboard", () => {
  it("shows both innings with overs, the chase and the word Live", () => {
    const match = { status: "live", teams: [LHR, KHI], innings: [first, second], currentInnings: 1 };
    render(<MatchMiniScore match={match} currentInnings={second} target={146} rrr="10.86" />);
    const bar = screen.getByTestId("mini-scoreboard");
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar).toHaveTextContent("Live");
    expect(bar).toHaveTextContent("LHR145/6(20.0)");
    expect(bar).toHaveTextContent("KHI98/3(12.4)");
    expect(bar).toHaveTextContent("Target 146 · RRR 10.86");
    // The innings in play is the strong one.
    expect(within(bar).getByText("KHI").parentElement).toHaveClass("text-foreground");
    expect(within(bar).getByText("LHR").parentElement).toHaveClass("text-muted-foreground");
  });

  it("after the match, shows the result and no Live", () => {
    const match = {
      status: "completed",
      teams: [LHR, KHI],
      innings: [first, { ...second, runs: 120, wickets: 10, balls: 110 }],
      result: { description: "Lahore Lions won by 25 runs" },
    };
    render(<MatchMiniScore match={match} currentInnings={null} target={146} rrr="10.86" />);
    const bar = screen.getByTestId("mini-scoreboard");
    expect(bar).not.toHaveTextContent("Live");
    expect(bar).not.toHaveTextContent("Target");
    expect(bar).toHaveTextContent("Lahore Lions won by 25 runs");
  });

  it("before a ball is bowled, names the two sides", () => {
    render(<MatchMiniScore match={{ status: "scheduled", teams: [LHR, KHI], innings: [] }} />);
    expect(screen.getByTestId("mini-scoreboard")).toHaveTextContent("LHR vs KHI");
  });
});
