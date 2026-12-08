// Design ratchet (docs/brand/07-DESIGN-ARCHITECTURE.md §3). Every count of a
// retired pattern (card shadows, big radii, font-black, italic, gradients,
// extra Night Ink bands, old colour names, hand-made buttons in pages) may only
// go down. If this fails because a count went UP, use the kit or a pattern
// from @shared/ui/patterns instead. If a count went DOWN, run
// `node scripts/designCounts.mjs --write` in Frontend/User and commit the
// lower baseline with your change.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { BASELINE_FILE, RULES, countDesignDebt } from "../../scripts/designCounts.mjs";

const baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf8"));
const { counts, byFile } = countDesignDebt();

describe("design ratchet", () => {
  it("has a baseline for every rule", () => {
    expect(Object.keys(baseline).sort()).toEqual(Object.keys(RULES).sort());
  });

  for (const key of Object.keys(RULES)) {
    it(`${key} does not grow: ${RULES[key].why}`, () => {
      const now = counts[key];
      const allowed = baseline[key];
      if (now > allowed) {
        const files = Object.entries(byFile[key] ?? {})
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([file, n]) => `${file} (${n})`)
          .join(", ");
        throw new Error(`${key}: ${now} now, baseline ${allowed}. ${RULES[key].why} Largest: ${files}`);
      }
      expect(now).toBeLessThanOrEqual(allowed);
    });
  }

  it("the baseline is not stale (lower it when debt is paid off)", () => {
    const stale = Object.keys(RULES).filter((key) => counts[key] < baseline[key]);
    expect(
      stale.map((key) => `${key}: baseline ${baseline[key]}, now ${counts[key]}`),
      "Run `node scripts/designCounts.mjs --write` in Frontend/User",
    ).toEqual([]);
  });
});
