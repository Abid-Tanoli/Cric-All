/**
 * Admin "Forgot password" (status check, 24 Dec 2026): the link was only
 * written to the server log, so an admin never got it and anyone who could read
 * the log could take over the platform.
 *
 * A real throwaway MongoDB; mail goes to a fake SMTP transport.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-not-a-real-one";

import test, { before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Admin from "../src/models/Admin.js";
import { forgotPassword, resetPassword } from "../src/controllers/adminController.js";
import { __resetMailerForTests } from "../src/utils/mailer.js";
import { redactUrl } from "../src/utils/redactUrl.js";

const EMAIL = "reset.admin@example.test";
const OLD_PASSWORD = "OldPassword!2026";
const NEW_PASSWORD = "NewPassword!2026";
const LINK = /https:\/\/admin\.example\.test\/admin\/reset-password\/([0-9a-f]{64})/;

const ENV_KEYS = ["NODE_ENV", "ADMIN_URL", "MAIL_DRIVER", "MAIL_HOST", "MAIL_USER", "MAIL_PASS", "MAIL_FROM"];
const savedEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

let mongod;
let sent;
let logged;
const consoleMethods = ["log", "info", "warn", "error"];
const originalConsole = Object.fromEntries(consoleMethods.map((name) => [name, console[name]]));

function useSmtp(sendMail = async (message) => { sent.push(message); }) {
  Object.assign(process.env, {
    MAIL_DRIVER: "smtp",
    MAIL_HOST: "smtp.example.test",
    MAIL_USER: "mail-user",
    MAIL_PASS: "mail-pass",
    MAIL_FROM: "CricAll <no-reply@example.test>",
  });
  __resetMailerForTests(() => ({ sendMail }));
}

async function until(check, what) {
  const deadline = Date.now() + 2000;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

async function ask(email = EMAIL) {
  const res = mockRes();
  await forgotPassword(mockReq({ body: { email } }), res);
  return res;
}

async function askForToken() {
  const already = sent.length;
  await ask();
  await until(() => sent.length > already, "the reset mail");
  return sent.at(-1).text.match(LINK)[1];
}

async function reset(token, password = NEW_PASSWORD) {
  const res = mockRes();
  await resetPassword(mockReq({ params: { token }, body: { password } }), res);
  return res;
}

const storedAdmin = () => Admin.findOne({ email: EMAIL }).select("+resetPasswordToken");

before(async () => {
  mongod = await startTestDb();
});

after(async () => {
  await stopTestDb(mongod);
});

beforeEach(async () => {
  await Admin.deleteMany({});
  await Admin.create({ name: "Reset Admin", email: EMAIL, password: OLD_PASSWORD, role: "superadmin" });
  sent = [];
  logged = [];
  process.env.NODE_ENV = "production";
  process.env.ADMIN_URL = "https://admin.example.test/";
  useSmtp();
  for (const name of consoleMethods) console[name] = (...args) => logged.push(args.map(String).join(" "));
});

afterEach(() => {
  Object.assign(console, originalConsole);
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  __resetMailerForTests();
});

test("the reset link is emailed to the admin, stored only as a hash, and never logged", async () => {
  const token = await askForToken();

  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, EMAIL);
  const admin = await storedAdmin();
  assert.notEqual(admin.resetPasswordToken, token);
  assert.ok(admin.resetPasswordExpires > new Date());
  assert.ok(admin.resetPasswordExpires <= new Date(Date.now() + 30 * 60 * 1000));
  assert.equal(logged.join("\n").includes(token), false, "the token must not reach the log");
});

test("a known and an unknown email get the same answer", async () => {
  const known = await ask();
  const unknown = await ask("nobody@example.test");

  assert.equal(known.statusCode, 200);
  assert.equal(unknown.statusCode, known.statusCode);
  assert.deepEqual(unknown.body, known.body);
  await until(() => sent.length === 1, "the reset mail");
  assert.deepEqual(sent.map((message) => message.to), [EMAIL]);
});

test("the answer does not wait for the mail server, whose delay would give the email away", async () => {
  let release;
  useSmtp(() => new Promise((resolve) => { release = resolve; }));

  const res = await ask();

  assert.equal(res.statusCode, 200);
  await until(() => release, "the mail to be handed over");
  release();
});

test("a mail failure is not shown to the caller and does not log the link", async () => {
  useSmtp(async (message) => {
    sent.push(message);
    throw new Error("connection refused");
  });

  const res = await ask();
  await until(() => logged.some((line) => line.includes("mail.error")), "the failure to be logged");

  assert.equal(res.statusCode, 200);
  assert.equal(logged.join("\n").includes(sent[0].text.match(LINK)[1]), false);
});

test("production without SMTP withholds the link from the log and says why", async () => {
  process.env.MAIL_DRIVER = "console";
  __resetMailerForTests();

  const res = await ask();
  await until(() => logged.some((line) => line.includes("mail.withheld")), "the withheld notice");

  assert.equal(res.statusCode, 200);
  assert.doesNotMatch(logged.join("\n"), /reset-password\/|[0-9a-f]{64}/);
});

test("production without ADMIN_URL sends no localhost link", async () => {
  delete process.env.ADMIN_URL;

  const res = await ask();

  assert.equal(res.statusCode, 200);
  assert.equal(sent.length, 0);
  assert.ok(logged.some((line) => line.includes("ADMIN_URL")));
});

test("local development still prints the link", async () => {
  process.env.NODE_ENV = "development";
  process.env.MAIL_DRIVER = "console";
  __resetMailerForTests();

  await ask();
  await until(() => logged.some((line) => LINK.test(line)), "the link in the local log");
});

test("a link sets the new password once and never again", async () => {
  const token = await askForToken();

  assert.equal((await reset(token)).statusCode, 200);
  assert.equal(await (await storedAdmin()).comparePassword(NEW_PASSWORD), true);

  assert.equal((await reset(token, "Another!Pass2026")).statusCode, 400);
  assert.equal(await (await storedAdmin()).comparePassword(NEW_PASSWORD), true);
});

test("two requests with the same link at the same time: only one wins", async () => {
  const token = await askForToken();

  const results = await Promise.all([reset(token, "FirstPass!2026"), reset(token, "SecondPass!2026")]);

  assert.deepEqual(results.map((res) => res.statusCode).sort(), [200, 400]);
});

test("a weak password is refused without using up the link", async () => {
  const token = await askForToken();

  assert.equal((await reset(token, "short")).statusCode, 400);
  assert.equal((await reset(token)).statusCode, 200);
});

test("an expired link, and a link without an expiry, are refused", async () => {
  const token = await askForToken();

  await Admin.updateOne({ email: EMAIL }, { resetPasswordExpires: new Date(Date.now() - 1000) });
  assert.equal((await reset(token)).statusCode, 400);

  await Admin.updateOne({ email: EMAIL }, { $unset: { resetPasswordExpires: "" } });
  assert.equal((await reset(token)).statusCode, 400);
  assert.equal(await (await storedAdmin()).comparePassword(OLD_PASSWORD), true);
});

test("asking again replaces the earlier link", async () => {
  const first = await askForToken();
  const second = await askForToken();

  assert.equal((await reset(first)).statusCode, 400);
  assert.equal((await reset(second)).statusCode, 200);
});

test("an operator object is not an email", async () => {
  const res = await ask({ $gt: "" });

  assert.equal(res.statusCode, 400);
  assert.equal((await storedAdmin()).resetPasswordToken, undefined);
});

test("request logs and error reports hide the token in the reset address", () => {
  const token = "ab".repeat(32);
  assert.equal(redactUrl(`/api/admin/reset-password/${token}`), "/api/admin/reset-password/[redacted]");
  assert.equal(redactUrl(`/api/auth/reset-password/${token}?x=1`), "/api/auth/reset-password/[redacted]?x=1");
  assert.equal(redactUrl("/api/matches/1"), "/api/matches/1");
  assert.equal(redactUrl(undefined), undefined);
});
