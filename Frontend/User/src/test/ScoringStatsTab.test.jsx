import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import StatsTab from "@shared/scoring/components/ScoreManagement/StatsTab";

const remaining = (innings, totalOvers) => {
  const { unmount } = render(<StatsTab innings={{ runs: 4, wickets: 0, ...innings }} totalOvers={totalOvers} />);
  const text = screen.getByText("Remaining Overs").nextElementSibling.textContent;
  unmount();
  return text;
};

describe("Live Stats: remaining overs", () => {
  it("counts down in the first innings too (it showed the overs already bowled)", () => {
    expect(remaining({ balls: 1 }, 20)).toBe("19.5");
    expect(remaining({ balls: 0 }, 20)).toBe("20.0");
    expect(remaining({ balls: 120 }, 20)).toBe("0.0");
  });

  it("stays a clean number in a chase", () => {
    for (let balls = 0; balls <= 120; balls += 1) {
      expect(remaining({ balls, target: 143 }, 20)).toMatch(/^\d+\.[0-5]$/);
    }
  });

  it("shows a dash when the match has no over limit", () => {
    expect(remaining({ balls: 30 }, 0)).toBe("—");
  });
});
