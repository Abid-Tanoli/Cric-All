import { describe, expect, it } from "vitest";
import { superOverSides } from "@shared/scoring/utils/superOver";

// 24 Dec 2026: the super over picker always gave the first bat to teams[1], but
// the server gives it to the side that batted second in the match. When teams[1]
// had batted first, the scorer picked the wrong side's players.
const ALPHA = { _id: "ta", name: "Alpha" };
const BETA = { _id: "tb", name: "Beta" };
const names = (match) => {
  const { battingTeam, bowlingTeam } = superOverSides(match);
  return [battingTeam?.name, bowlingTeam?.name];
};
const match = (...order) => ({ teams: [ALPHA, BETA], innings: order.map((team) => ({ team })) });

describe("superOverSides", () => {
  it("gives the first bat to the side that batted second in the match", () => {
    expect(names(match("ta", "tb"))).toEqual(["Beta", "Alpha"]);
    expect(names(match("tb", "ta"))).toEqual(["Alpha", "Beta"]);
    expect(names(match(BETA, ALPHA))).toEqual(["Alpha", "Beta"]);
  });

  it("swaps the sides for the second half, and starts a second super over the same way", () => {
    expect(names(match("tb", "ta", "ta"))).toEqual(["Beta", "Alpha"]);
    expect(names(match("tb", "ta", "ta", "tb"))).toEqual(["Alpha", "Beta"]);
  });

  it("falls back to the order of the teams when the innings do not name one", () => {
    expect(names(match(undefined, undefined))).toEqual(["Beta", "Alpha"]);
    expect(superOverSides(null)).toEqual({ battingTeam: undefined, bowlingTeam: undefined });
  });
});
