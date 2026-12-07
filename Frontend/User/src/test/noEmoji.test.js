// The UI uses one icon set (Lucide, through Frontend/Shared/ui/icons.jsx), never
// emojis: they look different on every phone and cannot take the theme colour.
// Scans both apps and Shared; tests and console logs are allowed to keep them.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ROOTS = ["User/src", "Admin/src", "Shared", "User/index.html", "Admin/index.html"];
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u;
// An emoji typed as an escape ("🎙" or "\u{1F399}") renders the same, so decode
// escapes before testing the line (a microphone escape hid in the scoring commentary heading).
const decodeEscapes = (line) =>
  line.replace(/\\u\{([0-9a-fA-F]{1,6})\}|\\u([0-9a-fA-F]{4})/g, (m, long, short) => String.fromCodePoint(parseInt(long || short, 16)));

function sourceFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!["node_modules", "dist", "test"].includes(entry.name)) sourceFiles(full, out);
    } else if (/\.(jsx?|mjs|css|html)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe("no emojis in the UI", () => {
  it("app source uses <Icon name> instead of emoji characters", () => {
    const hits = [];
    for (const root of ROOTS) {
      const target = path.join(FRONTEND, root);
      const files = statSync(target).isDirectory() ? sourceFiles(target) : [target];
      for (const file of files) {
        readFileSync(file, "utf8")
          .split(/\r?\n/)
          .forEach((line, i) => {
            if (EMOJI.test(decodeEscapes(line)) && !/console\.(log|warn|error|info|debug)/.test(line)) {
              hits.push(`${path.relative(FRONTEND, file).replace(/\\/g, "/")}:${i + 1}: ${line.trim().slice(0, 80)}`);
            }
          });
      }
    }
    expect(hits).toEqual([]);
  });
});
