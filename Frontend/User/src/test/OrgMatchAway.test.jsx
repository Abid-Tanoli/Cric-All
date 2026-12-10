import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Club vs club fixtures (QA 8 Dec 2026, Abid's rule 10 Dec): the visiting club
// sees the fixture as Away, sets only its own team, and scores only when the
// host has chosen its scorer. Toss, edit, call-off and scorers stay with the host.

vi.mock("../services/organizationApi", () => ({
  addOrgTeamPlayer: vi.fn(),
  createOrgMatch: vi.fn(),
  createOrganizationIssue: vi.fn(),
  getMatchDetail: vi.fn(),
  getMatchScorerCandidates: vi.fn(),
  getMatchScorers: vi.fn(),
  getMatchSquads: vi.fn(),
  listOrgMatches: vi.fn(),
  listOrgTeamsManaged: vi.fn(),
  setMatchPlayingXI: vi.fn(),
  setMatchScorers: vi.fn(),
  setMatchSuperSub: vi.fn(),
  setMatchTeamRoles: vi.fn(),
  setMatchToss: vi.fn(),
  setMatchTwelfthMan: vi.fn(),
  updateOrgMatch: vi.fn(),
}));

import OrgMatches, { MatchSetup } from "../pages/organization/OrgMatches";
import {
  getMatchDetail,
  getMatchSquads,
  listOrgMatches,
  listOrgTeamsManaged,
  setMatchPlayingXI,
  setMatchToss,
} from "../services/organizationApi";

const hostTeam = { _id: "team-a", name: "Lions XI" };
const ownTeam = { _id: "team-b", name: "Tigers XI" };
const squadA = Array.from({ length: 11 }, (_, i) => ({ _id: `a${i + 1}`, name: `Lion ${i + 1}` }));
const squadB = Array.from({ length: 11 }, (_, i) => ({ _id: `b${i + 1}`, name: `Tiger ${i + 1}` }));

const awayMatch = {
  _id: "match-away",
  title: "Lions v Tigers",
  matchType: "T20",
  status: "upcoming",
  teams: [hostTeam, ownTeam],
  isAway: true,
  host: { _id: "org-lions", name: "Lions Club" },
  ownTeamIds: ["team-b"],
  assignedToMe: false,
};
const homeMatch = {
  _id: "match-home",
  title: "Tigers v Hawks",
  matchType: "T20",
  status: "upcoming",
  teams: [ownTeam, { _id: "team-h", name: "Hawks" }],
  isAway: false,
  host: null,
  ownTeamIds: ["team-b"],
  assignedToMe: false,
};

const renderList = () =>
  render(
    <MemoryRouter>
      <OrgMatches orgId="org-tigers" canManage canScore />
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  listOrgTeamsManaged.mockResolvedValue({ items: [ownTeam] });
  listOrgMatches.mockResolvedValue({ items: [awayMatch, homeMatch] });
  getMatchDetail.mockResolvedValue({
    playingXI: [{ team: "team-b", players: squadB }],
    teamRoles: [],
    twelfthMan: [],
    superSub: [],
    tossWinner: "team-a",
    tossDecision: "bat",
  });
  getMatchSquads.mockResolvedValue({
    teams: [
      { team: hostTeam, squad: squadA, squadSource: "roster" },
      { team: ownTeam, squad: squadB, squadSource: "roster" },
    ],
  });
});

describe("away fixtures in the club's Matches list", () => {
  it("names the host and offers only Set our XI, not scoring, editing or scorers", async () => {
    renderList();

    expect(await screen.findByText("Away · hosted by Lions Club")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Set our XI" })).toHaveLength(1);
    // Only the home fixture can be scored, edited or given a scorer.
    expect(screen.getAllByRole("link", { name: /start scoring/i })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Scorer" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Call off" })).toHaveLength(1);
  });

  it("shows Start scoring on an away fixture once the host has chosen this user", async () => {
    listOrgMatches.mockResolvedValue({ items: [{ ...awayMatch, assignedToMe: true }] });
    renderList();

    expect(await screen.findByText("Away · hosted by Lions Club · you are the scorer")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start scoring/i })).toHaveAttribute(
      "href",
      "/organization/org-tigers/matches/match-away/score/live"
    );
  });
});

describe("Set our XI on an away fixture", () => {
  it("shows only the club's own team, no toss, and saves only that team", async () => {
    const onSaved = vi.fn();
    render(<MatchSetup orgId="org-tigers" match={awayMatch} onClose={vi.fn()} onSaved={onSaved} />);

    expect(await screen.findByText(/Lions Club hosts this match/)).toBeInTheDocument();
    expect(screen.queryByText("Toss winner")).toBeNull();
    expect(screen.getByText("Tigers XI")).toBeInTheDocument();
    expect(screen.queryByText("Lions XI")).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save setup" }));
    });

    expect(setMatchToss).not.toHaveBeenCalled();
    expect(setMatchPlayingXI).toHaveBeenCalledTimes(1);
    expect(setMatchPlayingXI).toHaveBeenCalledWith("match-away", "team-b", squadB.map((p) => p._id));
    expect(onSaved).toHaveBeenCalled();
  });

  it("still shows the toss and both teams for a home fixture", async () => {
    render(
      <MatchSetup
        orgId="org-tigers"
        match={{ ...homeMatch, teams: [hostTeam, ownTeam] }}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    expect(await screen.findByText("Toss winner")).toBeInTheDocument();
    // Each team name shows twice: as a toss option and on its Playing XI card.
    expect(screen.getAllByText("Lions XI")).toHaveLength(2);
    expect(screen.getAllByText("Tigers XI")).toHaveLength(2);
  });
});
