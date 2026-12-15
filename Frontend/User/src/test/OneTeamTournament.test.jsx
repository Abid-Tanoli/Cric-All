import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// QA gap 3 (Abid, 15 Dec 2026): a club with one team starts a tournament with
// just that team and fills it up; fixtures wait for the type's minimum.

vi.mock("../services/organizationApi", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    previewOrgTournamentFixtures: vi.fn(),
    applyOrgTournamentFixtures: vi.fn(),
    createOrgTournamentMatch: vi.fn(),
    searchOpponentTeams: vi.fn(),
  };
});

import { TournamentForm } from "../pages/organization/CompetitionForms";
import { FixturesTab } from "../pages/organization/OrgTournamentDetail";

const lions = { _id: "team-lions", name: "Lions XI" };
const tigers = { _id: "team-tigers", name: "Tigers XI" };
const hawks = { _id: "team-hawks", name: "Hawks XI" };

const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("a one-team club starts a tournament", () => {
  it("creates a league with its only team", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<TournamentForm orgId="org-lions" availableTeams={[lions]} onSave={onSave} onCancel={vi.fn()} />);

    fill("Tournament name *", "Lyari Winter Cup");
    fill("Starts *", "2027-01-10");
    fill("Ends *", "2027-01-20");
    fireEvent.click(screen.getByRole("button", { name: "Lions XI" }));
    expect(screen.getByText("You can add teams later. Fixtures need at least 3 teams for a league.")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create tournament" }));
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({ type: "league", teams: ["team-lions"] });
  });
});

describe("the Fixtures tab waits for enough teams", () => {
  const renderTab = (detail, waitingCount = 0) =>
    render(
      <FixturesTab
        orgId="org-lions"
        tournamentId="cup-1"
        detail={{ _id: "cup-1", name: "Lyari Winter Cup", ...detail }}
        fixtures={[]}
        waitingCount={waitingCount}
        canManage
        canFixture
        onSaved={vi.fn()}
        onError={vi.fn()}
      />
    );

  it("says how many teams are missing, counting invites still waiting apart", () => {
    renderTab({ type: "league", teams: [lions] }, 1);
    expect(screen.getByRole("heading", { name: "Add 2 more teams first" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "A league needs at least 3 teams before fixtures. It has 1, and 1 invite is waiting for an answer. Add your own teams or invite other clubs on the Teams tab."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add fixture/i })).toBeNull();
    expect(screen.queryByText("Add a tournament match")).toBeNull();
  });

  it("names one missing team for a group stage of three", () => {
    renderTab({ type: "group-stage", teams: [lions, tigers, hawks] });
    expect(screen.getByRole("heading", { name: "Add 1 more team first" })).toBeInTheDocument();
    expect(screen.getByText(/A group stage needs at least 4 teams before fixtures\. It has 3\. Add/)).toBeInTheDocument();
  });

  it("opens the fixture tools once the league has three teams", () => {
    renderTab({ type: "league", teams: [lions, tigers, hawks] });
    expect(screen.queryByText(/more teams? first/)).toBeNull();
    expect(screen.getByText("Add a tournament match")).toBeInTheDocument();
  });
});
