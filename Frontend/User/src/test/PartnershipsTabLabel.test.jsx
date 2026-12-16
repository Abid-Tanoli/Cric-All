import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import PartnershipsTab from "../components/PartnershipsTab";
import { api } from "../services/api";

vi.mock("../services/api", () => ({
  api: { get: vi.fn() },
}));

// The heading printed the wicket number twice ("11st Wicket Partnership",
// "22nd ..."): ordinal(1) already gives "1st", and the number was put in front.

describe("Partnerships tab headings", () => {
  it("names each stand by its wicket once, and marks only the open stand current", async () => {
    api.get.mockResolvedValue({
      data: {
        innings: [
          {
            partnerships: [
              { wicket: 1, wicketNumber: 1, runs: 5, balls: 3, batsmen: ["Adil Raza", "Babar Aslam"], isCurrent: false },
              { wicket: 2, wicketNumber: 2, runs: 2, balls: 1, batsmen: ["Faheem Ashraf", "Adil Raza"], isCurrent: true },
            ],
          },
        ],
      },
    });

    render(<PartnershipsTab match={{ _id: "m1", innings: [{ runs: 7 }] }} />);

    const first = await screen.findByText(/1st Wicket Partnership/);
    expect(first).toHaveTextContent(/^1st Wicket Partnership$/);
    expect(first).not.toHaveTextContent("(Current)");
    const second = screen.getByText(/2nd Wicket Partnership/);
    expect(second).toHaveTextContent(/^2nd Wicket Partnership\s*\(Current\)$/);
  });
});
