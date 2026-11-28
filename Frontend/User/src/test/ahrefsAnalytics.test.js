// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AHREFS_DEFAULT_KEY, AHREFS_SCRIPT_SRC, ahrefsAnalytics, ahrefsAnalyticsKey } from "../../scripts/ahrefsAnalytics.mjs";

describe("Ahrefs Web Analytics build plugin", () => {
  it("adds one async script with the site key to the head of production builds", () => {
    const plugin = ahrefsAnalytics(undefined);
    expect(plugin.apply).toBe("build");
    expect(plugin.transformIndexHtml()).toEqual([
      {
        tag: "script",
        attrs: { src: AHREFS_SCRIPT_SRC, "data-key": AHREFS_DEFAULT_KEY, async: true },
        injectTo: "head",
      },
    ]);
  });

  it("uses VITE_AHREFS_ANALYTICS_KEY when it is set", () => {
    expect(ahrefsAnalytics(" other-key ").transformIndexHtml()[0].attrs["data-key"]).toBe("other-key");
  });

  it("leaves the script out when switched off or empty", () => {
    for (const value of ["off", "OFF", "", "  "]) {
      expect(ahrefsAnalyticsKey(value)).toBe("");
      expect(ahrefsAnalytics(value).transformIndexHtml()).toEqual([]);
    }
  });
});
