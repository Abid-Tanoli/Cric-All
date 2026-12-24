import React from "react";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import EnhancedMatchTabs from "../components/EnhancedMatchTabs";
import { chaseOf, withOwnCrease } from "../utils/matchHelpers";
import { matchBandLabel, matchBandRows } from "../utils/matchRow";

// Status check, 24 Dec 2026: a finished match opened on a Live tab that said
// "Live", its score band showed one team, a chase never showed its target, and
// through the innings break the Live tab listed the fielding side as batting.

const player = (id, name) => ({ _id: id, name });
const ALPHA = { _id: "ta", name: "Alpha Club", players: [player("a1", "Asad Alpha"), player("a2", "Amir Alpha")] };
const BETA = { _id: "tb", name: "Beta Club", players: [player("b1", "Bilal Beta"), player("b2", "Babar Beta")] };

const row = (id, runs, balls) => ({ player: id, runs, balls, fours: 0, sixes: 0, isOut: false });
const first = (over = {}) => ({
  _id: "i1", team: "ta", runs: 45, wickets: 2, balls: 30, status: "completed",
  batting: [row("a1", 30, 18), row("a2", 15, 12)], bowling: [], oversHistory: [], ...over,
});
const second = (over = {}) => ({
  _id: "i2", team: "tb", runs: 20, wickets: 1, balls: 12, target: 46, status: "live",
  batting: [row("b1", 12, 7), row("b2", 8, 5)], bowling: [], oversHistory: [],
  currentBatsman1: "b1", currentBatsman2: "b2", onStrikeBatsman: "b1", ...over,
});
const notStarted = (over = {}) => second({
  runs: 0, wickets: 0, balls: 0, status: "upcoming", batting: [],
  currentBatsman1: null, currentBatsman2: null, onStrikeBatsman: null, ...over,
});

const chase = (over = {}) => ({
  _id: "m1", status: "live", matchType: "Custom", totalOvers: 5, currentInnings: 1,
  teams: [ALPHA, BETA], innings: [first(), second()], ...over,
});
const finished = (over = {}) => chase({
  status: "completed",
  innings: [first(), second({ runs: 46, wickets: 3, balls: 28, status: "completed" })],
  result: { winner: "tb", description: "Beta Club won by 7 wickets" },
  ...over,
});
const atTheBreak = (crease = {}) => chase({ status: "innings_break", innings: [first(), notStarted(crease)] });

const renderMatch = (match) => render(
  <MemoryRouter>
    <EnhancedMatchTabs match={match} matchId="m1" />
  </MemoryRouter>
);
const band = () => screen.getByRole("heading", { level: 1 }).closest("section");
const scoreRows = () => within(within(band()).getByRole("list", { name: "Score" })).getAllByRole("listitem");
const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

describe("a finished match", () => {
  it("opens on the scorecard and never says Live", () => {
    renderMatch(finished());
    expect(screen.getByRole("tab", { name: "Scorecard" })).toHaveAttribute("aria-selected", "true");
    expect(tabNames()).not.toContain("Live");
    expect(screen.queryByText("Live")).toBeNull();
    expect(tabNames().slice(0, 5)).toEqual(["Scorecard", "Commentary", "Info", "Partnerships", "Graphs"]);
  });

  it("shows both scores in the band, with the winner standing out", () => {
    renderMatch(finished());
    const [alpha, beta] = scoreRows();
    expect(alpha).toHaveTextContent("Alpha Club45/2(5.0 ov)");
    expect(beta).toHaveTextContent("Beta Club46/3(4.4 ov)");
    expect(within(beta).getByText("46/3")).not.toHaveClass("text-muted-foreground");
    expect(within(alpha).getByText("45/2")).toHaveClass("text-muted-foreground");
    expect(within(band()).queryByText(/Target/)).toBeNull();
  });

  it("moves off the Live tab when the match ends while it is open", () => {
    const { rerender } = renderMatch(chase());
    expect(screen.getByRole("tab", { name: "Live" })).toHaveAttribute("aria-selected", "true");
    rerender(<MemoryRouter><EnhancedMatchTabs match={finished()} matchId="m1" /></MemoryRouter>);
    expect(screen.getByRole("tab", { name: "Scorecard" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows the match itself, not the super over that settled it", () => {
    const level = second({ runs: 45, balls: 30, status: "completed" });
    const superOver = [first({ _id: "i3", runs: 9, balls: 6 }), second({ _id: "i4", runs: 10, balls: 4, target: 10 })];
    const rows = matchBandRows(finished({ innings: [first(), level, ...superOver], currentInnings: 3 }));
    expect(rows.map((r) => r.score)).toEqual(["45/2", "45/1"]);
  });
});

describe("a chase", () => {
  it("shows both scores, the target and what is needed", () => {
    renderMatch(chase());
    const [alpha, beta] = scoreRows();
    expect(alpha).toHaveTextContent("45/2");
    expect(beta).toHaveTextContent("20/1");
    expect(within(beta).getByText("20/1")).toHaveClass("text-score-hero");
    expect(within(band()).getByText("Target 46 · RRR 8.67")).toBeInTheDocument();
    expect(screen.getByText("Need 26 runs from 18 balls.")).toBeInTheDocument();
    expect(screen.getByText("Batting against Alpha Club")).toBeInTheDocument();
  });

  it("counts the same way as the server, and only in the second innings", () => {
    const match = chase();
    expect(chaseOf(match, match.innings[1])).toEqual({ target: 46, runsNeeded: 26, ballsLeft: 18, rrr: "8.67" });
    // The engine writes a target on the finished first innings too.
    const wrong = chase({ innings: [first({ target: 46 }), second()], currentInnings: 0 });
    expect(chaseOf(wrong, wrong.innings[0])).toBeNull();
    expect(chaseOf({ ...match, matchType: "Test" }, match.innings[1])).toBeNull();
    expect(chaseOf(match, null)).toBeNull();
  });

  it("writes one run and one ball in the singular", () => {
    renderMatch(chase({ innings: [first(), second({ runs: 45, balls: 29 })] }));
    expect(screen.getByText("Need 1 run from 1 ball.")).toBeInTheDocument();
  });

  it("shows the first innings with the other side yet to bat", () => {
    renderMatch(chase({ currentInnings: 0, innings: [first({ runs: 0, wickets: 0, balls: 0, status: "live" }), notStarted({ target: 0 })] }));
    const [alpha, beta] = scoreRows();
    expect(alpha).toHaveTextContent("0/0");
    expect(beta).toHaveTextContent("Yet to bat");
  });
});

describe("the innings break", () => {
  it("names the break, the finished score and who bats next", () => {
    renderMatch(atTheBreak());
    const [alpha, beta] = scoreRows();
    expect(alpha).toHaveTextContent("45/2");
    expect(beta).toHaveTextContent("Yet to bat");
    expect(screen.getAllByText("Live · Innings break").length).toBe(2);
    expect(screen.getByText("Batting next, against Alpha Club")).toBeInTheDocument();
    expect(screen.getByText("Need 46 runs from 30 balls.")).toBeInTheDocument();
    expect(screen.getByText("Batters will appear after scoring starts.")).toBeInTheDocument();
  });

  it("does not list the fielding side's batters a match saved before the fix still holds", () => {
    const match = atTheBreak({ currentBatsman1: "a1", currentBatsman2: "a2", onStrikeBatsman: "a1" });
    renderMatch(match);
    expect(screen.queryByText("Asad Alpha")).toBeNull();
    expect(screen.queryByText("Amir Alpha")).toBeNull();
    expect(screen.getByText("Batters will appear after scoring starts.")).toBeInTheDocument();
  });

  it("keeps the real openers, and leaves an innings that has begun alone", () => {
    const openers = atTheBreak({ currentBatsman1: "b1", currentBatsman2: "b2", onStrikeBatsman: "b1" });
    expect(withOwnCrease(openers)).toBe(openers);
    const begun = chase({ innings: [first(), second({ currentBatsman1: "a1" })] });
    expect(withOwnCrease(begun)).toBe(begun);
    // An innings with rows ready but no team saved is not its own other side.
    const unnamed = chase({ currentInnings: 0, innings: [second({ team: undefined, runs: 0, wickets: 0, balls: 0 })] });
    expect(withOwnCrease(unnamed)).toBe(unnamed);
    expect(withOwnCrease(null)).toBeNull();
  });
});

describe("before the start and at a tie", () => {
  it("shows no score card, and no Live, for a match that has not started", () => {
    renderMatch(chase({ status: "upcoming", currentInnings: 0, innings: [first({ runs: 0, wickets: 0, balls: 0, status: "upcoming", batting: [] }), notStarted({ target: 0 })] }));
    expect(within(band()).queryByRole("list", { name: "Score" })).toBeNull();
    expect(screen.queryAllByText("Live").filter((el) => el.getAttribute("role") !== "tab")).toEqual([]);
    expect(screen.queryByText(/Batting against/)).toBeNull();
  });

  it("does not call a tied match waiting for its super over upcoming", () => {
    expect(matchBandLabel({ status: "pending_tie_resolution" })).toBe("Live · Match tied");
    expect(matchBandLabel({ status: "pending_tie_resolution", result: { resultType: "super_over" } })).toBe("Live · Super over");
  });
});

it("shows every innings of a Test, and the super over while it is on", () => {
  const four = [first(), second(), first({ runs: 90, wickets: 9 }), second({ runs: 5, wickets: 0, balls: 6 })];
  expect(matchBandRows(chase({ matchType: "Test", innings: four, currentInnings: 3 })).map((r) => r.score)).toEqual(["45/2 & 90/9", "20/1 & 5/0"]);
  const on = [first(), second(), second({ runs: 7, wickets: 0, balls: 4 })];
  expect(matchBandRows(chase({ innings: on, currentInnings: 2 })).map((r) => [r.name, r.score])).toEqual([["Beta Club", "7/0"], ["Alpha Club", undefined]]);
});
