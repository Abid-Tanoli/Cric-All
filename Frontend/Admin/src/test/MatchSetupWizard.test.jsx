import React, { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("../components/ScoreManagement/ImpactPlayerSetup", () => ({
  default: () => null,
}));

import MatchSetupWizard from "../components/ScoreManagement/MatchSetupWizard";

const createPlayers = (prefix, count) =>
  Array.from({ length: count }, (_, index) => ({
    _id: `${prefix}-${index + 1}`,
    name: `${prefix} Player ${index + 1}`,
  }));

const match = {
  _id: "match-1",
  teams: [
    { _id: "team-1", name: "Sky Sports" },
    { _id: "team-2", name: "Young Star" },
  ],
  setupSquads: [
    { team: "team-1", players: createPlayers("Sky", 19) },
    { team: "team-2", players: createPlayers("Young", 16) },
  ],
  playingXI: [],
};

function WizardHarness() {
  const [setupState, setSetupState] = useState({
    team1XI: [],
    team2XI: [],
    matchFormat: "T20",
    totalOvers: 20,
    tossWinner: "",
    tossDecision: "bat",
  });
  const [wizardStep, setWizardStep] = useState(2);
  return (
    <MatchSetupWizard
      wizardStep={wizardStep}
      setWizardStep={setWizardStep}
      selectedMatch={match}
      setSelectedMatch={vi.fn()}
      setupState={setupState}
      setSetupState={setSetupState}
      handleSavePlayingXI={vi.fn()}
      handleSaveToss={vi.fn()}
      handleSaveOpeners={vi.fn()}
      handleSaveFormat={vi.fn()}
      battingPlayingXI={[]}
      bowlingPlayingXI={[]}
    />
  );
}

describe("MatchSetupWizard squad selection", () => {
  it("shows all 19 squad members, searches the scrollable picker, and blocks save until both teams have 11", () => {
    render(<WizardHarness />);

    expect(screen.getByRole("button", { name: "Sky Player 19" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Young Player 16" })).toBeInTheDocument();
    expect(screen.getAllByText("0 / 11 selected")).toHaveLength(2);

    const search = screen.getByRole("searchbox", { name: "Search Sky Sports squad" });
    fireEvent.change(search, { target: { value: "Player 19" } });
    expect(screen.getByRole("button", { name: "Sky Player 19" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sky Player 1" })).toBeNull();
    fireEvent.change(search, { target: { value: "" } });

    const saveButton = screen.getByRole("button", { name: "Save Playing XIs" });
    expect(saveButton).toBeDisabled();
    for (let index = 1; index <= 11; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: `Sky Player ${index}` }));
    }
    expect(saveButton).toBeDisabled();
    for (let index = 1; index <= 11; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: `Young Player ${index}` }));
    }
    expect(saveButton).toBeEnabled();
    expect(screen.getAllByText("11 / 11 selected")).toHaveLength(2);
  });

  it("offers the toss step only when both saved XIs match the current selections", () => {
    const xiA = match.setupSquads[0].players.slice(0, 11);
    const xiB = match.setupSquads[1].players.slice(0, 11);
    const selectedMatch = {
      ...match,
      playingXI: [
        { team: "team-1", players: xiA },
        { team: "team-2", players: xiB },
      ],
    };

    function SavedWizard() {
      const [wizardStep, setWizardStep] = useState(2);
      return (
        <MatchSetupWizard
          wizardStep={wizardStep}
          setWizardStep={setWizardStep}
          selectedMatch={selectedMatch}
          setSelectedMatch={vi.fn()}
          setupState={{
            team1XI: xiA.map((player) => player._id),
            team2XI: xiB.map((player) => player._id),
            matchFormat: "T20",
            totalOvers: 20,
          }}
          setSetupState={vi.fn()}
          handleSavePlayingXI={vi.fn()}
          handleSaveToss={vi.fn()}
          handleSaveOpeners={vi.fn()}
          handleSaveFormat={vi.fn()}
          battingPlayingXI={[]}
          bowlingPlayingXI={[]}
        />
      );
    }

    render(<SavedWizard />);
    fireEvent.click(screen.getByRole("button", { name: "Continue to Toss" }));
    expect(screen.getByText("Step 3 of 4: Toss Result")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit Team Rosters" })).toBeInTheDocument();
  });
});
