import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

// QA gap 2 (Abid, 11 Dec 2026): a club asks another CricAll club's real team
// for a match. The fixture is a request until that club accepts; until then
// nobody sets it up or scores it, and declining calls it off.

vi.mock("../services/organizationApi", () => ({
  addOrgTeamPlayer: vi.fn(),
  createOrgMatch: vi.fn(),
  createOrganizationIssue: vi.fn(),
  getMatchDetail: vi.fn(),
  getMatchScorerCandidates: vi.fn(),
  getMatchScorers: vi.fn(),
  getMatchSquads: vi.fn(),
  getMyOrgAccess: vi.fn(),
  listOrgMatches: vi.fn(),
  listOrgTeamsManaged: vi.fn(),
  respondToMatchRequest: vi.fn(),
  searchOpponentTeams: vi.fn(),
  setMatchPlayingXI: vi.fn(),
  setMatchScorers: vi.fn(),
  setMatchSuperSub: vi.fn(),
  setMatchTeamRoles: vi.fn(),
  setMatchToss: vi.fn(),
  setMatchTwelfthMan: vi.fn(),
  updateOrgMatch: vi.fn(),
}));
vi.mock("../services/socket", () => ({
  initSocket: () => ({}),
  joinMatchRoom: vi.fn(),
  leaveMatchRoom: vi.fn(),
}));
vi.mock("@shared/scoring/ManageScore", () => ({
  default: () => <div data-testid="scoring-screen">Scoring screen</div>,
}));

import OrgMatches, { MatchForm, OTHER_CLUB } from "../pages/organization/OrgMatches";
import OrgMatchScoring from "../pages/organization/OrgMatchScoring";
import {
  createOrgMatch,
  getMatchDetail,
  getMyOrgAccess,
  listOrgMatches,
  listOrgTeamsManaged,
  respondToMatchRequest,
  searchOpponentTeams,
} from "../services/organizationApi";

const ownTeam = { _id: "team-lions", name: "Lions XI" };
const tigers = { _id: "team-tigers", name: "Tigers XI", club: { _id: "org-tigers", name: "Tigers Club" } };

const base = {
  title: "Lions XI v Tigers XI",
  matchType: "T20",
  status: "upcoming",
  teams: [ownTeam, { _id: "team-tigers", name: "Tigers XI" }],
  ownTeamIds: [],
  assignedToMe: false,
};
const hostPending = {
  ...base,
  _id: "match-out",
  isAway: false,
  host: null,
  ownTeamIds: ["team-lions"],
  request: { status: "pending", club: { _id: "org-tigers", name: "Tigers Club" } },
};
const awayPending = {
  ...base,
  _id: "match-in",
  isAway: true,
  host: { _id: "org-lions", name: "Lions Club" },
  ownTeamIds: ["team-tigers"],
  request: { status: "pending", club: { _id: "org-tigers", name: "Tigers Club" } },
};
const hostDeclined = {
  ...hostPending,
  _id: "match-no",
  status: "abandoned",
  request: { status: "declined", club: { _id: "org-tigers", name: "Tigers Club" } },
};

beforeEach(() => {
  vi.clearAllMocks();
  listOrgTeamsManaged.mockResolvedValue({ items: [ownTeam] });
});

describe("match form: another club on CricAll", () => {
  it("finds the other club's team, says a request will go out, and sends both team ids", async () => {
    searchOpponentTeams.mockResolvedValue({ items: [tigers] });
    createOrgMatch.mockResolvedValue({ match: { ...hostPending } });
    const onDone = vi.fn();
    render(<MatchForm orgId="org-lions" teams={[ownTeam]} events={[{ _id: "event-1", name: "Winter Cup" }]} onDone={onDone} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Opponent"), { target: { value: OTHER_CLUB } });
    expect(screen.queryByText("Event")).toBeNull();
    fireEvent.change(screen.getByLabelText("Find the other club's team"), { target: { value: "tig" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Search" }));
    });
    expect(searchOpponentTeams).toHaveBeenCalledWith("org-lions", "tig");

    fireEvent.click(screen.getByRole("button", { name: /Tigers XI/ }));
    expect(screen.getByRole("button", { name: /Tigers XI/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Tigers Club will get a match request/)).toBeInTheDocument();

    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Opponent").closest("form"));
    });
    expect(createOrgMatch).toHaveBeenCalledWith(
      "org-lions",
      expect.objectContaining({ teams: ["team-lions", "team-tigers"] })
    );
    expect(createOrgMatch.mock.calls[0][1]).not.toHaveProperty("eventId");
    expect(createOrgMatch.mock.calls[0][1]).not.toHaveProperty("guestOpponent");
    expect(onDone).toHaveBeenCalled();
  });

  it("asks the owner to pick a team before saving, and says when nothing was found", async () => {
    searchOpponentTeams.mockResolvedValue({ items: [] });
    render(<MatchForm orgId="org-lions" teams={[ownTeam]} events={[]} onDone={vi.fn()} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Opponent"), { target: { value: OTHER_CLUB } });
    fireEvent.change(screen.getByLabelText("Find the other club's team"), { target: { value: "zebras" } });
    await act(async () => {
      fireEvent.keyDown(screen.getByLabelText("Find the other club's team"), { key: "Enter" });
    });
    expect(screen.getByText(/No club team found/)).toBeInTheDocument();

    await act(async () => {
      fireEvent.submit(screen.getByLabelText("Opponent").closest("form"));
    });
    expect(screen.getByText("Search for the other club's team and pick it")).toBeInTheDocument();
    expect(createOrgMatch).not.toHaveBeenCalled();
  });
});

const renderList = (orgId) =>
  render(
    <MemoryRouter>
      <OrgMatches orgId={orgId} canManage canScore />
    </MemoryRouter>
  );

describe("match requests in the Matches list", () => {
  it("the asking club waits: no scoring, scorer or XI until the other club accepts", async () => {
    listOrgMatches.mockResolvedValue({ items: [hostPending] });
    renderList("org-lions");

    expect(await screen.findByText("Waiting for Tigers Club to accept")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /start scoring/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Scorer" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Setup XI" })).toBeNull();
    expect(screen.queryByRole("button", { name: /OBS/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Call off" })).toBeInTheDocument();
  });

  it("the asked club accepts or declines the request", async () => {
    listOrgMatches.mockResolvedValue({ items: [awayPending] });
    respondToMatchRequest.mockResolvedValue({ match: { ...awayPending, request: { status: "accepted" } } });
    renderList("org-tigers");

    expect(await screen.findByText(/Match request from Lions Club/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Set our XI" })).toBeNull();
    expect(screen.getByRole("button", { name: "Decline" })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    });
    expect(respondToMatchRequest).toHaveBeenCalledWith("org-tigers", "match-in", "accept");
    expect(await screen.findByText("Match accepted. Set your Playing XI when you are ready.")).toBeInTheDocument();
  });

  it("the asking club sees a declined request, which can no longer be edited or scored", async () => {
    listOrgMatches.mockResolvedValue({ items: [hostDeclined] });
    renderList("org-lions");

    expect(await screen.findByText("Tigers Club declined this match")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("link", { name: /start scoring/i })).toBeNull();
  });
});

describe("scoring page for a request", () => {
  it("explains that the other club has to accept first, without loading the match", async () => {
    localStorage.setItem("bq_user", JSON.stringify({ _id: "user-owner", name: "Owner" }));
    getMyOrgAccess.mockResolvedValue({
      roles: ["owner"],
      permissions: ["create_match", "score_match", "view_analytics"],
      isPlatformAdmin: false,
    });
    listOrgMatches.mockResolvedValue({ items: [hostPending] });
    render(
      <MemoryRouter initialEntries={["/organization/org-lions/matches/match-out/score/live"]}>
        <Routes>
          <Route path="/organization/:orgId/matches/:matchId/score/:tab" element={<OrgMatchScoring />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Waiting for the other club")).toBeInTheDocument();
    expect(screen.getByText(/Tigers Club has not accepted this match yet/)).toBeInTheDocument();
    expect(getMatchDetail).not.toHaveBeenCalled();
    expect(screen.queryByTestId("scoring-screen")).toBeNull();
  });
});
