import { describe, expect, it } from "vitest";
import { formatMatchTime, teamDisplayName } from "../utils/matchDisplay";

describe("Admin match display helpers", () => {
  it("formats match times in PKT regardless of the browser timezone", () => {
    expect(formatMatchTime("2026-11-01T05:30:00.000Z")).toBe("10:30 AM PKT");
  });

  it("uses the saved short name or initials from every team-name word", () => {
    expect(teamDisplayName({ shortName: "YS", name: "Young Star" })).toBe("YS");
    expect(teamDisplayName({ name: "Young Star" })).toBe("YS");
  });
});
