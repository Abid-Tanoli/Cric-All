import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import StatsTab from "../components/StatsTab";
import { api } from "../services/api";

vi.mock("../services/api", () => ({
  api: { get: vi.fn() },
}));

// The Analytics tab's partnership wheel shows the current innings' stands.
// Their share of the score must come from that innings' total, not always
// from the first innings' total.

const match = {
  _id: "m1",
  currentInnings: 1,
  innings: [
    { runs: 150, wickets: 6, overs: 20, balls: 0, team: { name: "Gulberg Stars" }, oversHistory: [] },
    { runs: 40, wickets: 1, overs: 5, balls: 0, team: { name: "Model Town" }, oversHistory: [] },
  ],
};

beforeEach(() => {
  api.get.mockReset();
  api.get.mockImplementation((url) =>
    Promise.resolve({
      data: url.includes("/partnerships/2")
        ? [
            { wicketNumber: 1, runs: 30, balls: 20, isActive: false },
            { wicketNumber: 2, runs: 10, balls: 6, isActive: true },
          ]
        : {},
    }),
  );
});

describe("Analytics tab partnership wheel", () => {
  it("asks for the current innings' stands and measures them against that innings' score", async () => {
    render(<StatsTab match={match} players={[]} />);

    expect(await screen.findByText("Wkt 1:")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/matches/m1/partnerships/2");
    expect(screen.getByText("(75.0%)")).toBeInTheDocument();
    expect(screen.getByText("(25.0%)")).toBeInTheDocument();
  });
});
