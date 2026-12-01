import { describe, expect, it } from "vitest";
import { defaultFormatFor, estimateFixtures, teamCountProblem } from "../lib/fixtureWizard";

// Same numbers as Backend/test/fixtureFormats.test.js (countFixtures).
describe("fixture wizard estimate", () => {
  it.each([
    ["round-robin", 5, { legs: 1 }, { matches: 10, rounds: 5 }],
    ["round-robin", 3, { legs: 2, playoffs: "final" }, { matches: 7, rounds: 7 }],
    ["round-robin", 6, { playoffs: "top4" }, { matches: 18, rounds: 7 }],
    ["knockout", 6, { thirdPlace: true }, { matches: 6, rounds: 3 }],
    ["knockout", 16, {}, { matches: 15, rounds: 4 }],
    ["group", 8, { groupCount: 2, qualifiersPerGroup: 2 }, { matches: 15, rounds: 5 }],
    ["series", 2, { bestOf: 5 }, { matches: 5, rounds: 5 }],
    ["single", 2, {}, { matches: 1, rounds: 1 }],
  ])("%s with %i teams", (format, n, options, expected) => {
    expect(estimateFixtures(format, n, options)).toEqual(expected);
  });

  it("checks the team count for each format", () => {
    expect(teamCountProblem("series", 3)).toBe("Pick exactly 2 teams.");
    expect(teamCountProblem("group", 3)).toBe("Pick at least 4 teams.");
    expect(teamCountProblem("knockout", 5)).toBe("");
  });

  it("organization type only picks the starting format", () => {
    expect(defaultFormatFor({ orgType: "school" }, 6)).toBe("knockout");
    expect(defaultFormatFor({ orgType: "local_club" }, 6)).toBe("round-robin");
    expect(defaultFormatFor({ orgType: "school" }, 12)).toBe("group");
    expect(defaultFormatFor(null, 2)).toBe("series");
  });
});

describe("series state from fixtures", () => {
  it("is decided once a team cannot be caught", async () => {
    const { seriesStateFromFixtures } = await import("../lib/fixtureWizard");
    const teams = [{ _id: "a" }, { _id: "b" }];
    const won = (w) => ({ status: "completed", result: { winner: w } });
    const state = seriesStateFromFixtures([won("a"), won("a"), { status: "upcoming" }], teams, 3);
    expect(state.winner).toBe("a");
    expect(state.deadRubbers).toBe(1);
    expect(seriesStateFromFixtures([won("a")], teams, 3).decided).toBe(false);
    expect(seriesStateFromFixtures([won("a")], teams, 0)).toBeNull();
  });
});
