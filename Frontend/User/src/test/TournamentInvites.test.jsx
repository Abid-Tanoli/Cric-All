import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

// QA gap 6 (Abid, 14 Dec 2026): another club's team is invited to a
// tournament and joins only when that club accepts.

vi.mock("../services/organizationApi", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    addOrgTournamentTeams: vi.fn(),
    createOrgSeries: vi.fn(),
    createOrgTournament: vi.fn(),
    listOrgSeries: vi.fn(),
    listOrgTeamsManaged: vi.fn(),
    listOrgTournaments: vi.fn(),
    listTournamentInvites: vi.fn(),
    removeOrgTournamentTeam: vi.fn(),
    respondToTournamentInvite: vi.fn(),
    searchOpponentTeams: vi.fn(),
    updateOrgSeries: vi.fn(),
  };
});

import { TournamentForm } from "../pages/organization/CompetitionForms";
import OrgCompetitions from "../pages/organization/OrgCompetitions";
import { TeamsTab } from "../pages/organization/OrgTournamentDetail";
import {
  addOrgTournamentTeams,
  listOrgSeries,
  listOrgTeamsManaged,
  listOrgTournaments,
  listTournamentInvites,
  removeOrgTournamentTeam,
  respondToTournamentInvite,
  searchOpponentTeams,
} from "../services/organizationApi";

const lions = { _id: "team-lions", name: "Lions XI" };
const tigers = { _id: "team-tigers", name: "Tigers XI", club: { _id: "org-tigers", name: "Tigers Club" } };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("new tournament: teams from other clubs", () => {
  it("invites another club's team, counts it toward the minimum and sends it with the own teams", async () => {
    searchOpponentTeams.mockResolvedValue({ items: [tigers] });
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<TournamentForm orgId="org-lions" availableTeams={[lions]} onSave={onSave} onCancel={vi.fn()} />);

    fill("Tournament name *", "Karachi Winter Cup");
    fill("Starts *", "2026-12-20");
    fill("Ends *", "2026-12-24");
    fireEvent.click(screen.getByRole("button", { name: "Lions XI" }));

    fill("Find another club's team", "tig");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Search" }));
    });
    expect(searchOpponentTeams).toHaveBeenCalledWith("org-lions", "tig");
    fireEvent.click(screen.getByRole("button", { name: "Invite Tigers XI" }));
    expect(screen.getByText("Invite goes to Tigers Club")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Invite Tigers XI" })).toBeNull();
    expect(screen.getByText("Every team found is already picked.")).toBeInTheDocument();

    // A league needs three: one own team and one invite are two.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create tournament" }));
    });
    expect(screen.getByText(/needs at least 3 teams \(2 selected\)/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(screen.getByDisplayValue("league"), { target: { value: "knockout" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create tournament" }));
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].teams).toEqual(["team-lions", "team-tigers"]);
  });

  it("counts invites still waiting when the tournament is edited", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <TournamentForm
        orgId="org-lions"
        initial={{ name: "Karachi Winter Cup", type: "knockout", startDate: "2026-12-20", endDate: "2026-12-24", teams: [lions] }}
        availableTeams={[lions]}
        pendingInvites={[{ team: { _id: "team-tigers", name: "Tigers XI" }, club: { name: "Tigers Club" }, status: "pending" }]}
        onSave={onSave}
        onCancel={vi.fn()}
      />
    );
    expect(screen.getByText("Waiting to accept: Tigers XI (Tigers Club)")).toBeInTheDocument();
    expect(screen.queryByLabelText("Find another club's team")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save tournament" }));
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].teams).toEqual(["team-lions"]);
  });
});

const invite = (status) => ({
  tournament: { _id: "cup-1", name: "Karachi Winter Cup", startDate: "2026-12-20", venue: "Kokan Ground" },
  host: { _id: "org-lions", name: "Lions Club" },
  team: { _id: "team-tigers", name: "Tigers XI" },
  status,
});

const renderCompetitions = (permissions) =>
  render(
    <MemoryRouter>
      <OrgCompetitions orgId="org-tigers" access={{ permissions }} />
    </MemoryRouter>
  );

describe("the invited club", () => {
  beforeEach(() => {
    listOrgTournaments.mockResolvedValue({ items: [] });
    listOrgSeries.mockResolvedValue({ items: [] });
    listOrgTeamsManaged.mockResolvedValue({ items: [] });
  });

  it("accepts an invite, and sees the tournaments its teams play in", async () => {
    listTournamentInvites.mockResolvedValue({ items: [invite("pending"), { ...invite("accepted"), tournament: { _id: "cup-2", name: "Lyari Cup" } }] });
    respondToTournamentInvite.mockResolvedValue({ invite: { status: "accepted" } });
    renderCompetitions(["manage_competitions", "create_match"]);

    expect(await screen.findByText("Karachi Winter Cup")).toBeInTheDocument();
    expect(screen.getByText(/Lions Club invited Tigers XI/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lyari Cup" })).toHaveAttribute("href", "/series/cup-2");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    });
    expect(respondToTournamentInvite).toHaveBeenCalledWith("org-tigers", "cup-1", "team-tigers", "accept");
    expect(await screen.findByText("Tigers XI is in Karachi Winter Cup. Lions Club sets the fixtures.")).toBeInTheDocument();
  });

  it("a member without the right sees the invite but cannot answer it", async () => {
    listTournamentInvites.mockResolvedValue({ items: [invite("pending")] });
    renderCompetitions(["view_analytics"]);

    expect(await screen.findByText("Karachi Winter Cup")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    expect(screen.getByText("An owner or admin of your club answers this.")).toBeInTheDocument();
  });
});

describe("the host's Teams tab", () => {
  const detail = { _id: "cup-1", name: "Karachi Winter Cup", teams: [lions] };
  const renderTeams = (invites) => {
    const onSaved = vi.fn();
    const onError = vi.fn();
    render(
      <TeamsTab
        orgId="org-lions"
        tournamentId="cup-1"
        detail={detail}
        invites={invites}
        ownTeams={[lions]}
        canManage
        onSaved={onSaved}
        onError={onError}
      />
    );
    return { onSaved, onError };
  };

  it("shows a waiting invite, which can be withdrawn", async () => {
    removeOrgTournamentTeam.mockResolvedValue({ withdrawn: true });
    const { onSaved } = renderTeams([{ team: { _id: "team-tigers", name: "Tigers XI" }, club: { name: "Tigers Club" }, status: "pending" }]);

    expect(screen.getByText("Waiting for Tigers Club to accept")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Withdraw" }));
    });
    expect(removeOrgTournamentTeam).toHaveBeenCalledWith("org-lions", "cup-1", "team-tigers");
    expect(onSaved).toHaveBeenCalledWith("Invite to Tigers XI withdrawn.");
  });

  it("shows a declined invite, and asks again", async () => {
    addOrgTournamentTeams.mockResolvedValue({
      invited: [{ team: { _id: "team-tigers", name: "Tigers XI" }, club: { _id: "org-tigers", name: "Tigers Club" } }],
    });
    const { onSaved } = renderTeams([{ team: { _id: "team-tigers", name: "Tigers XI" }, club: { name: "Tigers Club" }, status: "declined" }]);

    expect(screen.getByText("Tigers Club declined")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Ask again" }));
    });
    expect(addOrgTournamentTeams).toHaveBeenCalledWith("org-lions", "cup-1", ["team-tigers"]);
    expect(onSaved).toHaveBeenCalledWith("Invite sent to Tigers Club. Tigers XI joins once they accept.");
  });

  it("invites another club's team found by search, and hides teams already invited", async () => {
    searchOpponentTeams.mockResolvedValue({
      items: [tigers, { _id: "team-hawks", name: "Hawks XI", club: { _id: "org-hawks", name: "Hawks Club" } }],
    });
    addOrgTournamentTeams.mockResolvedValue({
      invited: [{ team: { _id: "team-hawks", name: "Hawks XI" }, club: { _id: "org-hawks", name: "Hawks Club" } }],
    });
    const { onSaved } = renderTeams([{ team: { _id: "team-tigers", name: "Tigers XI" }, club: { name: "Tigers Club" }, status: "pending" }]);

    fill("Find another club's team", "xi");
    await act(async () => {
      fireEvent.keyDown(screen.getByLabelText("Find another club's team"), { key: "Enter" });
    });
    expect(screen.queryByRole("button", { name: "Invite Tigers XI" })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Invite Hawks XI" }));
    });
    expect(addOrgTournamentTeams).toHaveBeenCalledWith("org-lions", "cup-1", ["team-hawks"]);
    expect(onSaved).toHaveBeenCalledWith("Invite sent to Hawks Club. Hawks XI joins once they accept.");
  });
});
