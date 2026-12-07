// Design tokens, route B "Tape Ball" (Frontend/Shared/styles/tokens.css, docs/brand).
// Reads the CSS files themselves, so the checks hold for both apps that import them.
// readableUiTheme.test.js covers the older --ui-* names that point at these tokens.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STYLES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../Shared/styles");
const tokensCss = readFileSync(path.join(STYLES, "tokens.css"), "utf8");
const themeCss = readFileSync(path.join(STYLES, "theme.css"), "utf8");

// Comments and block-less statements (@custom-variant, @import) are not rules.
const clean = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@(custom-variant|import)[^;{]*;/g, "");

// Top-level rules only: { selectors: [".dark", ...], body }. Nested blocks stay inside body.
function topLevelRules(source) {
  const rules = [];
  let depth = 0;
  let start = 0;
  let selector = "";
  const text = clean(source);
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "{") {
      if (depth === 0) {
        selector = text.slice(start, i).trim();
        start = i + 1;
      }
      depth += 1;
    } else if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        rules.push({ selectors: selector.split(",").map((s) => s.trim()), body: text.slice(start, i) });
        start = i + 1;
      }
    }
  }
  return rules;
}

function declarations(body) {
  const out = {};
  for (const part of body.split(";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const property = part.slice(0, colon).trim();
    if (property.startsWith("--")) out[property] = part.slice(colon + 1).trim();
  }
  return out;
}

function tokensFor(themeName) {
  const tokens = {};
  for (const source of [tokensCss, themeCss]) {
    for (const rule of topLevelRules(source)) {
      if (rule.selectors.length === 1 && rule.selectors[0] === ":root") Object.assign(tokens, declarations(rule.body));
    }
  }
  if (themeName === "dark") {
    for (const source of [tokensCss, themeCss]) {
      for (const rule of topLevelRules(source)) {
        if (rule.selectors.length === 1 && rule.selectors[0] === ".dark") Object.assign(tokens, declarations(rule.body));
      }
    }
  }
  return tokens;
}

function resolve(value, tokens, seen = new Set()) {
  return value.replace(/var\((--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_, name, fallback) => {
    if (seen.has(name)) throw new Error(`Circular token ${name}`);
    if (tokens[name] === undefined) {
      if (fallback !== undefined) return fallback.trim();
      throw new Error(`Undefined token ${name}`);
    }
    return resolve(tokens[name], tokens, new Set([...seen, name]));
  });
}

const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// sRGB channels 0..1 for "#rrggbb" or "oklch(L% C H)". Translucent colours have no fixed contrast.
function toRgb(colour) {
  const value = colour.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16) / 255);
  const ok = /^oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)$/i.exec(value);
  if (!ok) throw new Error(`Colour pairs must be solid hex or oklch(L% C H), got "${value}"`);
  const L = Number(ok[1]) / 100;
  const C = Number(ok[2]);
  const H = (Number(ok[3]) * Math.PI) / 180;
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, toGamma(c))));
}

function luminance(colour) {
  const [r, g, b] = toRgb(colour).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background]: text on a surface, 4.5:1 (WCAG 2.2 AA, 1.4.3).
const TEXT_PAIRS = [
  ["--foreground", "--background"],
  ["--card-foreground", "--card"],
  ["--popover-foreground", "--popover"],
  ["--primary-foreground", "--primary"],
  ["--secondary-foreground", "--secondary"],
  ["--muted-foreground", "--muted"],
  ["--muted-foreground", "--card"],
  ["--muted-foreground", "--background"],
  ["--accent-foreground", "--accent"],
  ["--destructive-foreground", "--destructive"],
  ["--destructive", "--card"],
  ["--destructive", "--background"],
  ["--link", "--card"],
  ["--link", "--background"],
  ["--link-foreground", "--link"],
  ["--success-foreground", "--success"],
  ["--success", "--card"],
  ["--warning-foreground", "--warning"],
  ["--warning", "--card"],
  ["--warning-soft-foreground", "--warning-soft"],
  ["--info-foreground", "--info"],
  ["--live-foreground", "--live"],
  ["--disabled-foreground", "--disabled"],
  ["--ball-dot-foreground", "--ball-dot"],
  ["--ball-run-foreground", "--ball-run"],
  ["--ball-four-foreground", "--ball-four"],
  ["--ball-six-foreground", "--ball-six"],
  ["--ball-wicket-foreground", "--ball-wicket"],
  ["--ball-extra-foreground", "--ball-extra"],
  // A six written as text (counts, labels): Tape Yellow itself is a fill only.
  ["--ball-six-text", "--card"],
  ["--ball-six-text", "--background"],
  // Night Ink bands (page heroes, the wagon wheel ground) look the same in both themes.
  ["--night-foreground", "--night"],
  ["--night-muted", "--night"],
  ["--sidebar-foreground", "--sidebar"],
  ["--sidebar-primary-foreground", "--sidebar-primary"],
  ["--sidebar-accent-foreground", "--sidebar-accent"],
  // Older page names: accent fills carry on-accent text.
  ["--cric-on-accent", "--cric-accent"],
  ["--cric-accent", "--cric-card"],
  ["--cric-accent", "--cric-bg"],
];

// Non-text: field edges, focus rings and the two team colours in charts, 3:1 (1.4.11).
const NON_TEXT_PAIRS = [
  ["--input", "--card"],
  ["--input", "--background"],
  ["--ring", "--card"],
  ["--ring", "--background"],
  ["--chart-1", "--card"],
  ["--chart-2", "--card"],
];

// Every variable shadcn/ui components expect (ui.shadcn.com/docs/theming).
const SHADCN_VARIABLES = [
  "--background", "--foreground", "--card", "--card-foreground", "--popover", "--popover-foreground",
  "--primary", "--primary-foreground", "--secondary", "--secondary-foreground", "--muted", "--muted-foreground",
  "--accent", "--accent-foreground", "--destructive", "--border", "--input", "--ring",
  "--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5",
  "--sidebar", "--sidebar-foreground", "--sidebar-primary", "--sidebar-primary-foreground",
  "--sidebar-accent", "--sidebar-accent-foreground", "--sidebar-border", "--sidebar-ring", "--radius",
];

const themes = { light: tokensFor("light"), dark: tokensFor("dark") };
const themeBlock = () => {
  const block = topLevelRules(tokensCss).find((r) => r.selectors[0].startsWith("@theme"));
  return block ? block.body : "";
};

describe("design tokens: shadcn contract", () => {
  for (const [themeName, tokens] of Object.entries(themes)) {
    it(`${themeName}: defines every variable shadcn components use`, () => {
      const missing = SHADCN_VARIABLES.filter((name) => tokens[name] === undefined);
      expect(missing).toEqual([]);
    });
  }

  it("maps every Tailwind colour to a token that exists", () => {
    const mapped = declarations(themeBlock());
    const colours = Object.entries(mapped).filter(([name]) => name.startsWith("--color-"));
    expect(colours.length).toBeGreaterThan(40);
    for (const [name, value] of colours) {
      const ref = /^var\((--[\w-]+)\)$/.exec(value);
      expect(ref, name).not.toBeNull();
      expect(themes.light[ref[1]], `${name} -> ${ref[1]}`).toBeDefined();
    }
  });

  it("does not override Tailwind's radius or font-size scales (existing pages keep their sizes)", () => {
    expect(themeBlock()).not.toMatch(/--radius-|--text-/);
  });

  it("uses the self-hosted fonts: Atkinson Hyperlegible Next for text, Barlow Semi Condensed for scores", () => {
    expect(themes.light["--font-text"]).toMatch(/^"Atkinson Hyperlegible Next Variable"/);
    expect(themes.light["--font-score"]).toMatch(/^"Barlow Semi Condensed"/);
    expect(declarations(themeBlock())["--font-sans"]).toBe("var(--font-text)");
  });

  it("makes dark: utilities follow the .dark class (the theme button)", () => {
    expect(tokensCss).toMatch(/@custom-variant dark \(&:where\(\.dark, \.dark \*\)\);/);
  });
});

describe("design tokens: Tape Ball rules", () => {
  it("Tape Yellow is the main action fill with Night Ink on it, in both themes", () => {
    for (const tokens of Object.values(themes)) {
      expect(resolve("var(--primary)", tokens).toLowerCase()).toBe("#ffc20e");
      expect(resolve("var(--primary-foreground)", tokens).toLowerCase()).toBe("#14213d");
    }
  });

  it("never uses Tape Yellow as accent text, ring or field edge (1.62:1 on white)", () => {
    for (const name of ["--link", "--ring", "--input", "--ui-accent", "--ui-focus", "--cric-accent"]) {
      expect(resolve(`var(${name})`, themes.light).toLowerCase(), name).not.toBe("#ffc20e");
    }
  });
});

describe("design tokens: contrast (WCAG 2.2 AA)", () => {
  for (const [themeName, tokens] of Object.entries(themes)) {
    for (const [fg, bg] of TEXT_PAIRS) {
      it(`${themeName}: ${fg} on ${bg} is at least 4.5:1`, () => {
        const ratio = contrast(resolve(`var(${fg})`, tokens), resolve(`var(${bg})`, tokens));
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      });
    }
    for (const [fg, bg] of NON_TEXT_PAIRS) {
      it(`${themeName}: ${fg} on ${bg} is at least 3:1`, () => {
        const ratio = contrast(resolve(`var(${fg})`, tokens), resolve(`var(${bg})`, tokens));
        expect(ratio).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it("dark chart colours all reach 3:1 on the dark card", () => {
    for (const slot of [1, 2, 3, 4, 5]) {
      const ratio = contrast(resolve(`var(--chart-${slot})`, themes.dark), resolve("var(--card)", themes.dark));
      expect(ratio, `--chart-${slot}`).toBeGreaterThanOrEqual(3);
    }
  });
});
