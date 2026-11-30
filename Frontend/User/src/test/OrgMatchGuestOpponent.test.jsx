import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("../services/organizationApi", () => ({
  addOrgTeamPlayer: vi.fn(),
  createOrgMatch: vi.fn(),
  createOrganizationIssue: vi.fn(),
  getMatchDetail: vi.fn(),
  getMatchSquads: vi.fn(),
  listOrgMatches: vi.fn(),
  listOrgTeamsManaged: vi.fn(),
  setMatchPlayingXI: vi.fn(),
  setMatchSuperSub: vi.fn(),
  setMatchTeamRoles: vi.fn(),
  setMatchToss: vi.fn(),
  setMatchTwelfthMan: vi.fn(),
  updateOrgMatch: vi.fn(),
}));

import OrgMatches, { MatchForm, NEW_OPPONENT } from "../pages/organization/OrgMatches";
import { createOrgMatch, listOrgMatches, listOrgTeamsManaged } from "../services/organizationApi";

const own = { _id: "own-1", name: "Sky Sports" };
const second = { _id: "own-2", name: "Sky Sports 2nd XI" };
const pastGuest = { _id: "guest-1", name: "Old Rivals", isGuest: true };

function renderForm(props = {}) {
  const onDone = vi.fn();
  render(
    <MemoryRouter>
      <MatchForm orgId="org-1" teams={[own, pastGuest]} onDone={onDone} onCancel={() => {}} {...props} />
    </MemoryRouter>,
  );
  return { onDone };
}

async function submit() {
  await act(async () => {
    fireEvent.submit(screen.getByLabelText("Your team").closest("form"));
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  createOrgMatch.mockResolvedValue({ match: { _id: "match-1" } });
});

describe("match form: opponent not on CricAll", () => {
  it("a one-team club only types the opponent's name", async () => {
    const { onDone } = renderForm();

    expect(screen.getByLabelText("Your team")).toHaveValue("own-1");
    expect(screen.getByLabelText("Opponent")).toHaveValue(NEW_OPPONENT);
    // A past guest is offered as an opponent, never as "your team".
    expect(screen.getByRole("option", { name: "Old Rivals" }).closest("optgroup")).toHaveAttribute("label", "Past opponents");
    expect(screen.getByLabelText("Your team").querySelector('option[value="guest-1"]')).toBeNull();

    fireEvent.change(screen.getByLabelText("Opponent team name"), { target: { value: "  Mohalla Kings " } });
    await submit();

    expect(createOrgMatch).toHaveBeenCalledTimes(1);
    const [orgId, body] = createOrgMatch.mock.calls[0];
    expect(orgId).toBe("org-1");
    expect(body.teams).toEqual(["own-1"]);
    expect(body.guestOpponent).toEqual({ name: "Mohalla Kings" });
    expect(onDone).toHaveBeenCalledWith({ _id: "match-1" });
  });

  it("asks for the opponent's name before sending", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Opponent team name"), { target: { value: " K " } });
    await submit();
    expect(createOrgMatch).not.toHaveBeenCalled();
    expect(screen.getByText("Type the opponent team's name")).toBeInTheDocument();
  });

  it("a past opponent is sent as a normal two-team fixture", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Opponent"), { target: { value: "guest-1" } });
    expect(screen.queryByLabelText("Opponent team name")).toBeNull();
    await submit();
    expect(createOrgMatch.mock.calls[0][1].teams).toEqual(["own-1", "guest-1"]);
    expect(createOrgMatch.mock.calls[0][1].guestOpponent).toBeUndefined();
  });

  it("two of the club's own teams still play each other", async () => {
    renderForm({ teams: [own, second] });
    // With two teams nothing is guessed.
    expect(screen.getByLabelText("Your team")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("Your team"), { target: { value: "own-1" } });
    fireEvent.change(screen.getByLabelText("Opponent"), { target: { value: "own-2" } });
    await submit();
    expect(createOrgMatch.mock.calls[0][1].teams).toEqual(["own-1", "own-2"]);
  });

  it("a series fixture never offers a team that is not on CricAll", () => {
    renderForm({ teams: [own, second, pastGuest], seriesId: "series-1" });
    expect(screen.queryByRole("option", { name: /Team not on CricAll/ })).toBeNull();
    expect(screen.queryByRole("option", { name: "Old Rivals" })).toBeNull();
    expect(screen.getByLabelText("Opponent")).toHaveValue("");
  });
});

describe("Start a match opens the form before the team list arrives", () => {
  it("waits for the teams, then preselects the club's only team", async () => {
    listOrgMatches.mockResolvedValue({ items: [] });
    let resolveTeams;
    listOrgTeamsManaged.mockReturnValue(new Promise((resolve) => (resolveTeams = resolve)));
    render(
      <MemoryRouter>
        <OrgMatches orgId="org-1" initialCreating />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Loading your teams…")).toBeInTheDocument();
    expect(screen.queryByLabelText("Your team")).toBeNull();

    await act(async () => resolveTeams({ items: [own, pastGuest] }));
    await waitFor(() => expect(screen.getByLabelText("Your team")).toHaveValue("own-1"));
    expect(screen.getByLabelText("Opponent")).toHaveValue(NEW_OPPONENT);
  });
});
