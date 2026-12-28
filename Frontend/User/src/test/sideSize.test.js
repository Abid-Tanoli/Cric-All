import { describe, expect, it } from "vitest";
import { allOutWickets, playersPerSide } from "@shared/scoring/utils/sideSize";

describe("sideSize", () => {
  it("keeps old or invalid matches at eleven players a side", () => {
    expect(playersPerSide({})).toBe(11);
    expect(playersPerSide({ playersPerSide: 1 })).toBe(11);
    expect(playersPerSide({ playersPerSide: 6.5 })).toBe(11);
    expect(playersPerSide({ playersPerSide: 6 })).toBe(6);
  });

  it("ends an innings one wicket before the side size, except a super over", () => {
    expect(allOutWickets({ playersPerSide: 6 })).toBe(5);
    expect(allOutWickets({})).toBe(10);
    expect(allOutWickets({ matchType: "Super Over", playersPerSide: 11 })).toBe(2);
    expect(allOutWickets({ matchType: "Super Over", playersPerSide: 2 })).toBe(1);
  });
});
