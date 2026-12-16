import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EnhancedMatchTabs from "../components/EnhancedMatchTabs";
import ScorecardTab from "../components/ScorecardTab";
import { battingRowsWithCrease, inningsFinished } from "../utils/matchHelpers";

// QA 15 Dec 2026: on the public scorecard, a batter at the crease who had not
// faced a ball yet (the non-striker, a new batter) has no batting row, so the
// table left them out and "Did not bat" listed them while they were batting.
// The Live tab had the same gap: "Batters will appear after scoring starts".

const players = [
  { _id: "p1", name: "Hamza Khan" },
  { _id: "p2", name: "Babar Aslam" },
  { _id: "p3", name: "Shan Ali" },
  { _id: "p4", name: "Saad Butt" },
  { _id: "p5", name: "Adil Raza" },
  { _id: "b1", name: "Usman Tariq" },
];

// p1 was caught, p3 came in and faced two balls, p2 has been at the
// non-striker's end all along and has not faced a ball.
const liveInnings = (fields = {}) => ({
  team: "A",
  status: "live",
  runs: 7,
  wickets: 1,
  balls: 4,
  batting: [
    { player: "p1", runs: 7, balls: 2, isOut: true, dismissalType: "caught", dismissedBy: "b1", fielder: "p4" },
    { player: "p3", runs: 0, balls: 2, isOut: false },
  ],
  bowling: [],
  currentBatsman1: "p3",
  currentBatsman2: "p2",
  onStrikeBatsman: "p3",
  ...fields,
});

const matchWith = (innings, status = "live") => ({
  _id: "m1",
  status,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  playingXI: [{ team: "A", players: ["p1", "p2", "p3", "p4", "p5"] }],
  innings: [innings],
});

const renderScorecard = (match) =>
  render(
    <ScorecardTab
      match={match}
      innings={match.innings[0]}
      selectedInnings={0}
      setSelectedInnings={() => {}}
      battingTeam={match.teams[0]}
      players={players}
    />,
  );

describe("battingRowsWithCrease", () => {
  it("adds the batters at the crease who have no row yet, after the stored rows", () => {
    const rows = battingRowsWithCrease(liveInnings());
    expect(rows.map((row) => row.player)).toEqual(["p1", "p3", "p2"]);
    expect(rows[2]).toMatchObject({ runs: 0, balls: 0, isOut: false });
  });

  it("never lists a batter twice and skips empty crease fields", () => {
    const populated = liveInnings({ currentBatsman2: { _id: "p2", name: "Babar Aslam" }, onStrikeBatsman: { _id: "p2" } });
    expect(battingRowsWithCrease(populated).map((row) => row.player?._id || row.player)).toEqual(["p1", "p3", "p2"]);
    expect(battingRowsWithCrease(liveInnings({ currentBatsman1: null, currentBatsman2: undefined, onStrikeBatsman: "" })).length).toBe(2);
    expect(battingRowsWithCrease(undefined)).toEqual([]);
  });

  it("knows when an innings is over", () => {
    expect(inningsFinished({ status: "live" }, { status: "live" })).toBe(false);
    expect(inningsFinished({ status: "live" }, { status: "completed" })).toBe(true);
    expect(inningsFinished({ status: "innings_break" }, { status: "innings-break" })).toBe(true);
    expect(inningsFinished({ status: "completed" }, { status: "live" })).toBe(true);
    expect(inningsFinished({ status: "abandoned" }, {})).toBe(true);
  });
});

describe("public scorecard, batters at the crease", () => {
  it("shows the non-striker in the batting table, not under Did not bat", () => {
    renderScorecard(matchWith(liveInnings()));

    const table = screen.getAllByRole("table")[0];
    const row = within(table).getByText("Babar Aslam").closest("tr");
    expect(row).toHaveTextContent("not out");

    // While the innings is on, the rest of the XI is still to come.
    expect(screen.queryByText("Did not bat")).toBeNull();
    const yetToBat = screen.getByText("Yet to bat").parentElement;
    expect(yetToBat).toHaveTextContent("Saad Butt, Adil Raza");
    expect(yetToBat).not.toHaveTextContent("Babar Aslam");
  });

  it("calls the list Did not bat once the innings is over, with the not-out batter in the table", () => {
    renderScorecard(matchWith(liveInnings({ status: "completed" }), "completed"));

    const table = screen.getAllByRole("table")[0];
    expect(within(table).getByText("Babar Aslam")).toBeInTheDocument();
    expect(screen.queryByText("Yet to bat")).toBeNull();
    const didNotBat = screen.getByText("Did not bat").parentElement;
    expect(didNotBat).toHaveTextContent("Saad Butt, Adil Raza");
    expect(didNotBat).not.toHaveTextContent("Babar Aslam");
  });
});

describe("Live tab, batters at the crease", () => {
  it("shows both batters at the crease, even the ones who have not faced a ball", () => {
    // p1 out, p3 new and not yet faced, p2 the non-striker who never faced.
    const innings = liveInnings({
      batting: [{ player: "p1", runs: 7, balls: 2, isOut: true, dismissalType: "caught", dismissedBy: "b1", fielder: "p4" }],
      onStrikeBatsman: "p3",
    });
    const match = {
      ...matchWith(innings),
      currentInnings: 0,
      teams: [
        { _id: "A", name: "Alpha", players: players.slice(0, 5) },
        { _id: "B", name: "Beta", players: players.slice(5) },
      ],
    };
    render(
      <MemoryRouter>
        <EnhancedMatchTabs match={match} matchId="m1" />
      </MemoryRouter>,
    );

    expect(screen.queryByText("Batters will appear after scoring starts.")).toBeNull();
    const batters = screen.getByText("Batters").closest("table");
    const striker = within(batters).getByText("Shan Ali").closest("tr");
    expect(striker).toHaveTextContent("*");
    expect(within(batters).getByText("Babar Aslam")).toBeInTheDocument();
    expect(within(batters).queryByText("Hamza Khan")).toBeNull();
  });
});
