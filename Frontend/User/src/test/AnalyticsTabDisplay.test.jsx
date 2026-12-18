import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import StatsTab from "../components/StatsTab";
import PartnershipWheel from "../components/PartnershipWheel";
import { api } from "../services/api";

vi.mock("../services/api", () => ({
  api: { get: vi.fn() },
}));

// Seen on 17 Dec 2026 at 375 px, on a live match scored 4, 1, wicket, 2: the
// Analytics tab's partnership wheel printed its "Total" in white on a white
// card in light mode, and the Projected Score card read
// "7/1 (0.6666666666666666 ov)", its chart bars labelled "Over 0: 480".

const stands = [
  { wicketNumber: 1, runs: 5, balls: 2, isActive: false },
  { wicketNumber: 2, runs: 2, balls: 1, isActive: true },
];

describe("Analytics tab: partnership wheel", () => {
  it("draws the centre total in theme colours, so it shows on a light card", () => {
    render(<PartnershipWheel partnerships={stands} totalScore={7} />);

    const label = screen.getByText("Total");
    const total = screen.getByText("7");
    expect(label.getAttribute("fill")).toBe("var(--muted-foreground)");
    expect(total.getAttribute("fill")).toBe("var(--foreground)");
    for (const text of [label, total]) {
      expect(text.getAttribute("class") || "").not.toMatch(/fill-white/);
    }
  });

  it("colours the slices from the chart palette and keeps to the design rules", () => {
    const { container } = render(<PartnershipWheel partnerships={stands} totalScore={7} />);

    const slices = Array.from(container.querySelectorAll("circle[stroke^='var(--chart-']"));
    expect(slices.map((slice) => slice.getAttribute("stroke"))).toEqual(["var(--chart-1)", "var(--chart-2)"]);
    expect(container.innerHTML).not.toMatch(/rounded-3xl|font-black|cric-/);
  });
});

// The engine keeps an innings' legal balls in `balls` (the whole innings) and
// the completed overs in `overs` (floor(balls / 6)).
const inningsOne = (score) => ({
  _id: "m1",
  currentInnings: 0,
  innings: [{ team: { name: "Gulberg Stars" }, oversHistory: [], ...score }],
});

const analyticsWith = (history) => ({
  inning1ProjectedScore: 200,
  inning1ProjectedRangeLow: 176,
  inning1ProjectedRangeHigh: 216,
  inning1ProjectionHistory: history,
});

const serve = (analytics) =>
  api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith("/analytics") ? analytics : [] }));

beforeEach(() => {
  api.get.mockReset();
});

describe("Analytics tab: projected score", () => {
  it("shows the overs in cricket notation, not as a decimal", async () => {
    serve(analyticsWith([]));
    render(<StatsTab match={inningsOne({ runs: 7, wickets: 1, overs: 0, balls: 4 })} players={[]} />);

    expect(await screen.findByText("7/1 (0.4 ov)")).toBeInTheDocument();
    expect(screen.queryByText(/0\.666/)).toBeNull();
    expect(screen.getByText("10.50")).toBeInTheDocument();
  });

  it("counts the overs once after the first over", async () => {
    serve(analyticsWith([]));
    render(<StatsTab match={inningsOne({ runs: 12, wickets: 1, overs: 1, balls: 7 })} players={[]} />);

    expect(await screen.findByText("12/1 (1.1 ov)")).toBeInTheDocument();
    // 12 runs from 7 balls is 10.29 an over.
    expect(screen.getByText("10.29")).toBeInTheDocument();
  });

  it("labels the chart bars in words a reader understands, starting with the first over", async () => {
    serve(
      analyticsWith([
        { over: 0, projectedScore: 480 },
        { over: 0, projectedScore: 300 },
        { over: 1, projectedScore: 190 },
        { over: 3, projectedScore: 200 },
      ]),
    );
    render(<StatsTab match={inningsOne({ runs: 30, wickets: 1, overs: 3, balls: 19 })} players={[]} />);

    expect(await screen.findByTitle("First over: projected 480")).toBeInTheDocument();
    expect(screen.getByTitle("First over: projected 300")).toBeInTheDocument();
    expect(screen.getByTitle("After 1 over: projected 190")).toBeInTheDocument();
    expect(screen.getByTitle("After 3 overs: projected 200")).toBeInTheDocument();
    expect(screen.queryByTitle(/Over 0/)).toBeNull();
  });
});
