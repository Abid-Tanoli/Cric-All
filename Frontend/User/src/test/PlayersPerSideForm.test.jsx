import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/organizationApi", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    createOrgMatch: vi.fn(),
    updateOrgMatch: vi.fn(),
    getMatchDetail: vi.fn(),
    getMatchSquads: vi.fn(),
    setMatchPlayingXI: vi.fn(),
  };
});

import { MatchForm, MatchSetup } from "../pages/organization/OrgMatches";
import {
  createOrgMatch,
  getMatchDetail,
  getMatchSquads,
  updateOrgMatch,
} from "../services/organizationApi";

const ORG_ID = "a".repeat(24);
const teams = [{ _id: "t1", name: "Alpha CC" }, { _id: "t2", name: "Bravo CC" }];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Players a side on the fixture form", () => {
  it("starts at 11, offers 2 to 11, and sends the chosen size on create", async () => {
    createOrgMatch.mockResolvedValue({ match: { _id: "m1" } });
    render(<MatchForm orgId={ORG_ID} teams={teams} onDone={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Your team"), { target: { value: "t1" } });
    fireEvent.change(screen.getByLabelText("Opponent"), { target: { value: "t2" } });

    const select = screen.getByLabelText("Players a side");
    expect(select).toHaveValue("11");
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      "2", "3", "4", "5", "6", "7", "8", "9", "10", "11",
    ]);

    fireEvent.change(select, { target: { value: "6" } });
    fireEvent.click(screen.getByRole("button", { name: "Create fixture" }));

    await waitFor(() => expect(createOrgMatch).toHaveBeenCalledTimes(1));
    expect(createOrgMatch).toHaveBeenCalledWith(ORG_ID, expect.objectContaining({
      teams: ["t1", "t2"],
      playersPerSide: 6,
    }));
  });

  it("shows the saved size when editing and sends a changed size", async () => {
    updateOrgMatch.mockResolvedValue({ match: { _id: "m1" } });
    render(
      <MatchForm
        orgId={ORG_ID}
        teams={teams}
        initial={{ _id: "m1", matchType: "T20", playersPerSide: 6 }}
        onDone={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    const select = screen.getByLabelText("Players a side");
    expect(select).toHaveValue("6");
    fireEvent.change(select, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Save fixture" }));

    await waitFor(() => expect(updateOrgMatch).toHaveBeenCalledTimes(1));
    expect(updateOrgMatch).toHaveBeenCalledWith(ORG_ID, "m1", expect.objectContaining({
      playersPerSide: 8,
    }));
  });
});

describe("six-a-side Playing XI setup", () => {
  const squad = (prefix, name) =>
    Array.from({ length: 7 }, (_, index) => ({ _id: `${prefix}${index + 1}`, name: `${name} ${index + 1}` }));

  it("caps the XI at six players and shows six as the target", async () => {
    getMatchDetail.mockResolvedValue({
      playersPerSide: 6,
      playingXI: [],
      twelfthMan: [],
      superSub: [],
      teamRoles: [],
    });
    getMatchSquads.mockResolvedValue({
      teams: [
        { team: teams[0], squad: squad("a", "Alpha Player"), squadSource: "roster" },
        { team: teams[1], squad: squad("b", "Bravo Player"), squadSource: "roster" },
      ],
    });
    render(
      <MatchSetup
        orgId="org-1"
        match={{ _id: "match-six", teams, playersPerSide: 6 }}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );

    const buttons = [];
    for (let i = 1; i <= 7; i += 1) {
      buttons.push(await screen.findByRole("button", { name: new RegExp(`Alpha Player ${i}\\b`) }));
    }
    buttons.slice(0, 6).forEach((button) => fireEvent.click(button));
    expect(screen.getByText("6/6")).toBeInTheDocument();

    expect(buttons[6]).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(buttons[6]);
    expect(buttons[6]).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("6/6")).toBeInTheDocument();
  });
});
