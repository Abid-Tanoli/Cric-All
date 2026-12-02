/**
 * Preloaded by `npm test` and `npm run test:one -- <file>`, and by `npm run
 * start:test` for a local API server that the E2E-style suites talk to.
 *
 * Backend/.env holds the real database and mail credentials, and many modules
 * load it themselves: index.js through `dotenv/config`, and most scripts under
 * src/scripts by its absolute path. A test that imports one of those scripts
 * used to pull the production MONGO_URL and SMTP settings into its own
 * process.env, and pass them on to any script it spawned. Tests were only safe
 * in a checkout that happened to have no .env.
 *
 * This file makes every test process behave as if Backend/.env did not exist:
 *
 *   1. dotenv's loaders become no-ops. `import dotenv from "dotenv"` and
 *      `dotenv/config` both reach the same CommonJS exports object, so patching
 *      it here, before anything else imports dotenv, covers every call style
 *      and every path.
 *   2. NODE_OPTIONS carries this preload to every Node process started below
 *      this one: the per-file test processes and the scripts tests spawn.
 *   3. A MongoDB URI for a non-loopback host in the environment stops the run.
 *      Tests only ever use an in-memory or local throwaway database.
 */

import { createRequire } from "node:module";

const MONGO_URI_KEYS = ["MONGO_URL", "MONGODB_URI", "MONGO_URI", "MIGRATION_MONGO_URL", "E2E_MONGO_URL"];
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

const dotenv = createRequire(import.meta.url)("dotenv");
const skipDotenv = () => ({ parsed: {} });
dotenv.config = skipDotenv;
dotenv.configDotenv = skipDotenv;

// A file URL has no spaces (they are %20), so it is safe inside NODE_OPTIONS.
const preload = `--import=${import.meta.url}`;
const nodeOptions = process.env.NODE_OPTIONS || "";
if (!nodeOptions.includes(preload)) {
  process.env.NODE_OPTIONS = `${nodeOptions} ${preload}`.trim();
}

/** Hosts in a MongoDB connection string, or null when it cannot be read. */
export function mongoHosts(uri) {
  const match = /^mongodb(\+srv)?:\/\/(?:[^@/]*@)?([^/?#]*)/i.exec(uri);
  if (!match) return null;
  if (match[1]) return null; // +srv always resolves through DNS to a remote cluster
  return match[2].split(",").map((hostPort) => {
    const host = hostPort.startsWith("[") ? hostPort.slice(0, hostPort.indexOf("]") + 1) : hostPort.split(":")[0];
    return host.toLowerCase();
  });
}

for (const key of MONGO_URI_KEYS) {
  const value = process.env[key];
  if (!value) continue;
  const hosts = mongoHosts(value);
  if (!hosts || hosts.some((host) => !LOOPBACK_HOSTS.has(host))) {
    // The value itself is never printed: it may carry a password.
    throw new Error(
      `REFUSING TO RUN TESTS: ${key} points at a database that is not on this machine. ` +
        `Tests only use an in-memory or local throwaway database. Unset ${key} and run again.`,
    );
  }
}
