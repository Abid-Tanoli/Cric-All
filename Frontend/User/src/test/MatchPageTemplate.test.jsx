import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import EnhancedMatchTabs from "../components/EnhancedMatchTabs";
import ScorecardTab from "../components/ScorecardTab";
import SummaryTab from "../components/SummaryTab";
import MatchActions from "../components/match/MatchActions";
import { matchBandLabel } from "../utils/matchRow";

// D3 (docs/brand/07-DESIGN-ARCHITECTURE.md §6, template C): one Back and one
// "…" menu, a score band that says Live, a neutral innings switch and the
// Player of the Match as an award, not a warning.

const LHR = { _id: "t1", name: "Lahore Lions", shortName: "LHR" };
const KHI = { _id: "t2", name: "Karachi Kings", shortName: "KHI" };
const first = { _id: "i1", team: "t1", runs: 145, wickets: 6, balls: 120, batting: [], bowling: [] };
const second = { _id: "i2", team: "t2", runs: 98, wickets: 3, balls: 76, batting: [], bowling: [] };

const renderTabs = (match) =>
  render(
    <MemoryRouter>
      <EnhancedMatchTabs match={match} matchId="m1" afterContent={<p>After the tab content</p>} />
    </MemoryRouter>
  );

describe("match score band", () => {
  it("says Live, with the live colour, while the match is on", () => {
    renderTabs({ _id: "m1", status: "live", teams: [LHR, KHI], innings: [first, second], currentInnings: 1 });
    const band = screen.getByRole("heading", { level: 1, name: "Lahore Lions vs Karachi Kings" }).closest("section");
    const badge = within(band).getByText("Live");
    expect(badge.closest("[data-slot=badge]")).toHaveClass("bg-live");
  });

  it("names the state between innings and after the match", () => {
    expect(matchBandLabel({ status: "innings_break" })).toBe("Live · Innings break");
    expect(matchBandLabel({ status: "toss_done" })).toBe("Live · Toss done");
    expect(matchBandLabel({ status: "completed" })).toBe("Result");
    expect(matchBandLabel({ status: "upcoming" })).toBe("Upcoming");
  });

  it("puts the page's extra content (the Z3 ad) under the open tab", () => {
    renderTabs({ _id: "m1", status: "completed", teams: [LHR, KHI], innings: [first, second], currentInnings: 1 });
    expect(screen.getByText("Result").closest("[data-slot=badge]")).not.toHaveClass("bg-live");
    expect(screen.getByText("After the tab content")).toBeInTheDocument();
  });
});

const renderScorecard = (match) =>
  render(
    <MemoryRouter>
      <ScorecardTab match={match} innings={match.innings[0]} selectedInnings={0} setSelectedInnings={() => {}} battingTeam={LHR} players={[]} />
    </MemoryRouter>
  );

describe("scorecard", () => {
  it("switches innings with a neutral switch that uses full team names", () => {
    renderScorecard({ teams: [LHR, KHI], innings: [first, second] });
    const innings = screen.getByRole("group", { name: "Innings" });
    expect(within(innings).getByRole("button", { name: "Lahore Lions" })).toHaveAttribute("aria-pressed", "true");
    expect(within(innings).getByRole("button", { name: "Karachi Kings" })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows no switch for a single innings", () => {
    renderScorecard({ teams: [LHR, KHI], innings: [first] });
    expect(screen.queryByRole("group", { name: "Innings" })).toBeNull();
  });

  it("shows the Player of the Match as an award callout, not in warning colours", () => {
    renderScorecard({ teams: [LHR, KHI], innings: [first, second], manOfMatch: { _id: "p1", name: "Ann" } });
    const card = screen.getByTestId("player-of-the-match");
    expect(card).toHaveAttribute("data-slot", "callout");
    expect(card.className).not.toMatch(/warning/);
  });
});

describe("summary", () => {
  it("prints a saved address as text, never [object Object]", () => {
    render(
      <SummaryTab
        match={{ teams: [LHR, KHI], innings: [], venue: "KMC Ground", address: { town: "Central", district: "Karachi", city: "Karachi", province: "Sindh" } }}
        allPlayers={[]}
      />
    );
    expect(screen.getByText("KMC Ground, Central, Karachi, Sindh")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/object Object/);
  });
});

describe("match actions menu", () => {
  const original = { share: navigator.share, clipboard: navigator.clipboard };
  afterEach(() => {
    Object.defineProperty(navigator, "share", { value: original.share, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: original.clipboard, configurable: true });
  });

  it("holds Share and Print in one menu; without a share sheet it copies the link", async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<MatchActions match={{ teams: [LHR, KHI] }} />);

    const trigger = screen.getByRole("button", { name: "Share or print this match" });
    // jsdom has no PointerEvent; the keyboard opens a Radix menu the same way.
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "Print or save as PDF" })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("menuitem", { name: "Share" }));
    });
    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");
  });
});
