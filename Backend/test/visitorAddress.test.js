// 24 Dec 2026: behind nginx every visitor had the proxy's address, so the whole
// site shared one login budget (25 in 5 minutes). TRUST_PROXY names the proxies
// whose X-Forwarded-For is believed; the limits then count each visitor.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import express from "express";
import { startTestDb, stopTestDb } from "./helpers/testDb.js";
import { resetRateLimiterForTests } from "../src/middleware/rateLimiter.js";

process.env.JWT_SECRET ||= "visitor-address-test-secret";
process.env.MAIL_DRIVER = "console";
// index.js must not open its own port or its own database here.
process.env.VERCEL = "1";
process.env.MONGO_URL = "";
// The test client stands where nginx does.
process.env.TRUST_PROXY = "loopback";

let mongod;
const servers = [];

const listen = async (app) => {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  servers.push(server);
  return `http://127.0.0.1:${server.address().port}`;
};

let base;
before(async () => {
  mongod = await startTestDb();
  const { default: app } = await import("../src/index.js");
  base = await listen(app);
});
after(async () => {
  for (const server of servers) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  delete process.env.TRUST_PROXY;
  await stopTestDb(mongod);
});
beforeEach(() => resetRateLimiterForTests());

/** A login with a wrong password, as nginx would pass it on. */
const login = async (forwardedFor) => {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": forwardedFor },
    body: JSON.stringify({ email: "nobody@example.test", password: "Wrong-pass-1" }),
  });
  await res.arrayBuffer();
  return res.status;
};

test("one visitor's logins do not use up another visitor's", async () => {
  for (let i = 0; i < 25; i += 1) assert.equal(await login("203.0.113.7"), 400);
  assert.equal(await login("203.0.113.7"), 429);
  assert.equal(await login("198.51.100.20"), 400);
});

test("an address the visitor makes up does not give a fresh budget", async () => {
  // nginx adds the real address at the end of whatever the visitor sent.
  for (let i = 0; i < 25; i += 1) assert.equal(await login(`10.0.0.${i}, 192.0.2.${i}, 203.0.113.7`), 400);
  assert.equal(await login("192.0.2.99, 203.0.113.7"), 429);
});

test("an IPv6 visitor counts by network, not by each address in it", async () => {
  for (let i = 0; i < 25; i += 1) assert.equal(await login(`2001:db8:1:2::${i.toString(16)}`), 400);
  assert.equal(await login("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), 429);
  assert.equal(await login("2001:db8:1:3::1"), 400);
});

/** The address a small app sees, with TRUST_PROXY set to `value`. */
const seenWith = async (value) => {
  const { applyTrustProxy } = await import("../src/config/trustProxy.js");
  const app = express();
  applyTrustProxy(app, value);
  app.get("/", (req, res) => res.send(req.ip));
  const res = await fetch(await listen(app), { headers: { "X-Forwarded-For": "203.0.113.7" } });
  return (await res.text()).replace("::ffff:", "");
};

test("the header is believed only from a named proxy", async () => {
  assert.equal(await seenWith("loopback"), "203.0.113.7");
  assert.equal(await seenWith("uniquelocal, 127.0.0.0/8"), "203.0.113.7");
  assert.equal(await seenWith("linklocal,uniquelocal"), "127.0.0.1", "a direct caller cannot pick its address");
  for (const off of ["", " ", "false"]) assert.equal(await seenWith(off), "127.0.0.1", `"${off}"`);
});

test("a wrong TRUST_PROXY trusts nobody, and the server still starts", async () => {
  // "true" would believe every caller.
  for (const wrong of ["true", "1", "nginx", "10.0.0.0/99"]) assert.equal(await seenWith(wrong), "127.0.0.1", wrong);
});

test("Docker Compose trusts private addresses only, which is where the host's nginx comes from", async () => {
  const compose = fs.readFileSync(new URL("../../docker-compose.yml", import.meta.url), "utf8");
  const [, value] = /TRUST_PROXY: \$\{TRUST_PROXY:-([^}]*)\}/.exec(compose) || [];
  assert.ok(value, "docker-compose.yml passes TRUST_PROXY to the backend");
  const { applyTrustProxy } = await import("../src/config/trustProxy.js");
  const app = express();
  applyTrustProxy(app, value);
  const trusts = app.get("trust proxy fn");
  assert.equal(trusts("172.18.0.1", 0), true, "Docker's gateway");
  assert.equal(trusts("::ffff:172.18.0.1", 0), true);
  assert.equal(trusts("8.8.8.8", 0), false, "someone calling the published port directly");
});
