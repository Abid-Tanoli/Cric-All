// `npm test` preloads this helper already; importing it here keeps the file
// meaningful when it is run on its own.
import "./helpers/isolateTestEnv.js";

import test, { after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { mongoHosts } from "./helpers/isolateTestEnv.js";

const BACKEND_ROOT = fileURLToPath(new URL("..", import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cricall-env-"));
const envFile = path.join(tmp, ".env");
fs.writeFileSync(envFile, "CRICALL_ENV_SENTINEL=leaked\n");

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

// What a script started by a test does: both ways the codebase loads .env.
const LOAD_BOTH_WAYS = [
  'import "dotenv/config";',
  'import dotenv from "dotenv";',
  `dotenv.config({ path: ${JSON.stringify(envFile)} });`,
  "process.stdout.write(String(process.env.CRICALL_ENV_SENTINEL));",
].join("\n");

function runNode(args, env) {
  return spawnSync(process.execPath, args, { cwd: BACKEND_ROOT, env, encoding: "utf8" });
}

test("dotenv loads nothing inside a test process", () => {
  const result = dotenv.config({ path: envFile });
  assert.deepEqual(result.parsed, {});
  assert.equal(process.env.CRICALL_ENV_SENTINEL, undefined);
});

test("a process a test starts loads nothing from .env either", () => {
  const child = runNode(["--input-type=module", "-e", LOAD_BOTH_WAYS], {
    ...process.env,
    DOTENV_CONFIG_PATH: envFile,
  });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, "undefined");
});

test("control: without the preload the same child does read the file", () => {
  const env = { ...process.env, DOTENV_CONFIG_PATH: envFile };
  delete env.NODE_OPTIONS;
  const child = runNode(["--input-type=module", "-e", LOAD_BOTH_WAYS], env);
  assert.equal(child.status, 0, child.stderr);
  assert.match(child.stdout, /leaked$/); // dotenv also logs a line of its own
});

test("a MongoDB URI for another machine stops the run without printing it", () => {
  const remote = [
    ["MONGO_URL", "mongodb+srv://owner:hunter2@cluster0.example.net/cric-all"],
    ["MONGODB_URI", "mongodb://owner:hunter2@db.example.com:27017/cric-all"],
    ["MONGO_URI", "mongodb://127.0.0.1:27017,db.example.com:27017/cric-all?replicaSet=rs0"],
    ["MIGRATION_MONGO_URL", "not a connection string hunter2"],
  ];
  for (const [key, value] of remote) {
    const child = runNode(["-e", ""], { ...process.env, [key]: value });
    assert.notEqual(child.status, 0, `${key} was accepted`);
    assert.match(child.stderr, new RegExp(`REFUSING TO RUN TESTS: ${key} `));
    assert.ok(!child.stderr.includes("hunter2"), `${key}'s value was printed`);
  }
});

test("a MongoDB URI on this machine is allowed", () => {
  for (const value of [
    "mongodb://127.0.0.1:27017/cric-all-e2e",
    "mongodb://localhost/cricall_test",
    "mongodb://user:pw@[::1]:27017/x",
    "",
  ]) {
    const child = runNode(["-e", ""], { ...process.env, MONGO_URL: value });
    assert.equal(child.status, 0, `${value}: ${child.stderr}`);
  }
});

test("mongoHosts reads every host and treats +srv as unreadable", () => {
  assert.deepEqual(mongoHosts("mongodb://a:b@LocalHost:27017,127.0.0.1/db?x=1"), ["localhost", "127.0.0.1"]);
  assert.deepEqual(mongoHosts("mongodb://[::1]:27017/db"), ["[::1]"]);
  assert.equal(mongoHosts("mongodb+srv://cluster0.example.net/db"), null);
  assert.equal(mongoHosts("postgres://localhost/db"), null);
});

test("npm test, test:one and the local test server all use this preload", () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(BACKEND_ROOT, "package.json"), "utf8"));
  for (const name of ["test", "test:one"]) {
    assert.match(scripts[name], /^node --import \.\/test\/helpers\/isolateTestEnv\.js --test\b/, name);
  }
  assert.equal(scripts["start:test"], "node --import ./test/helpers/isolateTestEnv.js src/index.js");
});
