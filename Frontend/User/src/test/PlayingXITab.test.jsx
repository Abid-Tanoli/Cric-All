import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PlayingXITab from "../components/PlayingXITab";

const players = Array.from({ length: 19 }, (_, index) => ({
  _id: `player-${index + 1}`,
  name: `Squad Player ${index + 1}`,
}));

describe("PlayingXITab", () => {
  it("does not display the first squad players as a Playing XI before one is saved", () => {
    render(
      <PlayingXITab
        players={players}
        match={{
          teams: [
            { _id: "team-1", name: "Sky Sports", players },
            { _id: "team-2", name: "Young Star", players },
          ],
          playingXI: [],
          innings: [
            { team: "team-1", runs: 0, wickets: 0, balls: 0, batting: [] },
            { team: "team-2", runs: 0, wickets: 0, balls: 0, batting: [] },
          ],
        }}
      />
    );

    expect(screen.getAllByText("Playing XI not announced")).toHaveLength(2);
    expect(screen.queryByText("Player 1")).toBeNull();
    expect(screen.getAllByText(/Series Squad \(Not Playing\)/)).toHaveLength(2);
  });
});
