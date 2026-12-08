// Design debt counter (docs/brand/07-DESIGN-ARCHITECTURE.md §3).
// Counts the class patterns the design system retires, across both apps and
// Shared. designGuard.test.js fails when a count goes UP; when one goes down,
// lower the baseline in the same PR:
//   node scripts/designCounts.mjs           print the counts
//   node scripts/designCounts.mjs --write   save them as the new baseline
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const BASELINE_FILE = path.join(FRONTEND, "User/src/test/designGuard.baseline.json");
const ROOTS = ["User/src", "Admin/src", "Shared"];
// Vendored as-is (shadcn's own stylesheet: its gradients are scroll-fade masks).
const SKIP = new Set(["Shared/styles/shadcn-base.css"]);

// Each rule: what it catches, the regex, and which files it applies to.
export const RULES = {
  shadow: {
    why: "Cards use a border; a shadow is only for floating things (menus, dialogs, toasts).",
    pattern: /\bshadow-(?:sm|md|lg|xl|2xl|inner)\b/g,
  },
  bigRadius: {
    why: "Radius: rounded-lg controls, rounded-xl cards, rounded-full chips.",
    pattern: /\brounded-(?:[trblsexy]{1,2}-)?(?:2xl|3xl|\[[^\]]+\])/g,
  },
  fontBlack: {
    why: "Weights 400, 600 and 700 only.",
    pattern: /\bfont-black\b/g,
  },
  italic: {
    why: "No slanted text.",
    pattern: /(?<![\w-])italic\b/g,
  },
  gradient: {
    why: "No gradients: flat token colours.",
    pattern: /\bbg-gradient-to-|\bbg-linear-|linear-gradient\(|radial-gradient\(/g,
  },
  nightBand: {
    why: "Night Ink band only on the Home hero and the match score band (decision 1).",
    pattern: /\bbg-night\b/g,
  },
  oldColourNames: {
    why: "New code uses the tokens.css names, not cric-* / ui-*.",
    pattern: /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|divide|placeholder|accent|caret|decoration)-(?:cric|ui)-[a-z0-9-]+/g,
  },
  rawButtonInPages: {
    why: "Pages use the kit Button (or a pattern), not a hand-made <button>.",
    pattern: /<button\b/g,
    only: /^(User|Admin)\/src\/pages\//,
  },
};

function sourceFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!["node_modules", "dist", "test", "dev-dist"].includes(entry.name)) sourceFiles(full, out);
    } else if (/\.(jsx?|mjs|css)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/** @returns {{ counts: Record<string, number>, byFile: Record<string, Record<string, number>> }} */
export function countDesignDebt() {
  const counts = Object.fromEntries(Object.keys(RULES).map((key) => [key, 0]));
  const byFile = {};
  for (const root of ROOTS) {
    for (const file of sourceFiles(path.join(FRONTEND, root))) {
      const rel = path.relative(FRONTEND, file).replace(/\\/g, "/");
      if (SKIP.has(rel)) continue;
      const text = readFileSync(file, "utf8");
      for (const [key, rule] of Object.entries(RULES)) {
        if (rule.only && !rule.only.test(rel)) continue;
        const hits = text.match(rule.pattern)?.length ?? 0;
        if (!hits) continue;
        counts[key] += hits;
        (byFile[key] ??= {})[rel] = hits;
      }
    }
  }
  return { counts, byFile };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { counts, byFile } = countDesignDebt();
  if (process.argv.includes("--write")) {
    writeFileSync(BASELINE_FILE, `${JSON.stringify(counts, null, 2)}\n`);
    console.log(`Baseline written to ${path.relative(FRONTEND, BASELINE_FILE)}`);
  }
  for (const [key, value] of Object.entries(counts)) {
    const top = Object.entries(byFile[key] ?? {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([file, n]) => `${file} (${n})`)
      .join(", ");
    console.log(`${key.padEnd(18)} ${String(value).padStart(5)}   ${top}`);
  }
}
