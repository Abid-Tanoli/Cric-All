# OpenCode handover

Likha: 24 Dec 2026, master `dea055a` (#202). Har kaam ka ek brief. Abhi ek hi hai: **B32**. Bade kaam (T3.1, T3.3, T3.4, T3.5, T4.2, T4.3, T4.5, T6.1) Abid ne filhal rok diye hain; un ke brief yahan baad mein aayenge.

## Abid ke liye: B32 kya hai

Database mein "index" do kaam karta hai: cheez jaldi dhoondna, aur dohri entry rokna. Code mein 174 index likhe hain. Server unhein khud banata hi nahi, aur koi ghalti bhi nahi dikhata.

- **Khatra:** ek hi shakhs ek club mein do dafa member ban sakta hai, agar do requests ek saath aayein. Data barhne par pages bhi dheere honge.
- **Deploy nahi rukta.** VPS band hai, is liye wahan kaunse index hain yeh **verify nahi hua**.
- **Hal chhota hai aur aazmaya hua:** ek nayi file, `index.js` mein do lines, aur ek test. Neeche ka code 24 Dec ko asli server start par chala: 174 mein se 173 index bane.

**Aap ka ek faisla:** `Tournament.name` poori site par unique likha hai. Yeh index ban gaya to do clubs ek hi naam ka tournament (jaise "Ramadan Cup") nahi bana sakenge. Is liye OpenCode isay **roke rakhega**, jab tak aap na batayein. Mera mashwara: naam har club ke andar unique ho, jaise teams ka hai; yeh alag PR ho.

## Qaide (har brief par)

1. Ek agent, ek folder, ek branch. Kisi doosre agent ke folder ya branch ko na chhuein.
2. `master` par kabhi commit ya push nahi. Force-push, merge aur deploy nahi.
3. Push se pehle Abid se poochhein. PR Abid khud kholte hain: compare link, title aur body dein.
4. Password, key ya `.env` ki value chat, commit ya command mein nahi. `Backend/.env` asli hai: tests mein kabhi nahi.
5. VPS par kuch na chalayein. Backup ke baghair deploy ya data ka koi kaam nahi.
6. Abid ko jawab aasan Roman Urdu mein; code, commit aur docs ki CHANGELOG line English mein.
7. Jo na chalaya ho, usay "verify nahi hua" likhein.

---

## Brief 1: B32, build the declared indexes at server start

### Problem

The backend does not build its Mongoose models' indexes when it starts, and logs nothing about it.

Measured on 24 Dec 2026 by starting `Backend/src/index.js` on throwaway databases (Mongoose 9.10.3):

| | Normal start | With the fix below |
|---|---|---|
| Indexes built, of 174 declared in 39 models | 3 (Community only) | 173 (one on hold) |
| Unique ones present, of 28 | 3 | 27 |
| Time until they are there | never | about 3 s after the server answers; under 1 s on the next start |

### Cause

- `Backend/src/utils/db.js` calls `mongoose.set("bufferCommands", false)`.
- `index.js` imports every model before `connectDB()` has connected.
- With buffering off, Mongoose does not wait for the connection. Its automatic `createCollection` step throws `Cannot read properties of undefined (reading 'createCollection')`, and the index step after it never runs. Mongoose swallows that error.

Do **not** turn buffering back on: requests must fail fast when the database is down.

Three helpers already work around this for a few indexes: `identityIndexes.js`, `invitationIndexes.js` and `communityIndexes.js` in `Backend/src/utils/`. Leave them as they are. The first two also replace old versions of an index, so they must run first. They have gaps the new function covers: the first two give up when their collection does not exist yet, and the third says nothing when duplicate likes or reports stop its index.

### Set up

From the main checkout, in PowerShell, one line at a time:

```powershell
git fetch origin
```
```powershell
git worktree add .worktrees/model-indexes -b fix/model-indexes origin/master
```
```powershell
npm ci --prefix .worktrees/model-indexes/Backend
```

Work only inside `.worktrees/model-indexes`.

### Step 1: the failing test

Create `Backend/test/modelIndexes.test.js`:

```js
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
// The server's own order matters here: db.js, then the models, then the
// connection. testDb.js alone leaves buffering on and hides the problem.
import connectDB from "../src/utils/db.js";
import Membership from "../src/models/Membership.js";
import Tournament from "../src/models/Tournament.js";
import TeamRanking from "../src/models/TeamRanking.js";
import { ensureModelIndexes } from "../src/utils/modelIndexes.js";

let mongod;
const id = () => new mongoose.Types.ObjectId();
const names = async (Model) => (await Model.collection.indexes().catch(() => [])).map((index) => index.name);

before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } });
  process.env.MONGO_URL = `${mongod.getUri()}cricall_index_test`;
  await connectDB();
});
after(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

test("the declared indexes are built once the connection is open, and a second run is quiet", async () => {
  assert.deepEqual(await names(TeamRanking), [], "Mongoose builds none by itself");

  assert.deepEqual(await ensureModelIndexes(), { failed: [] });
  assert.equal((await names(TeamRanking)).length, TeamRanking.schema.indexes().length + 1);
  assert.deepEqual(await ensureModelIndexes(), { failed: [] });
});

test("duplicate rows stop only their own index, and no row is touched", async () => {
  await Membership.collection.drop();
  const organization = id();
  const user = id();
  await Membership.collection.insertMany([{ organization, user }, { organization, user }]);

  const { failed } = await ensureModelIndexes();

  assert.deepEqual(failed, [{ index: "memberships: organization+user", code: 11000, reason: "DuplicateKey" }]);
  assert.equal((await names(Membership)).length, Membership.schema.indexes().length);
  assert.equal(await Membership.collection.countDocuments(), 2);
});

test("the global unique tournament name waits for Abid's decision", async () => {
  assert.equal((await names(Tournament)).includes("name_1"), false);
  assert.equal((await names(Tournament)).length, Tournament.schema.indexes().length);
});
```

Create `Backend/src/utils/modelIndexes.js` with only this, and run the test. All 3 must fail:

```js
export async function ensureModelIndexes() { return { failed: [] }; }
```
```powershell
npm run test:one -- test/modelIndexes.test.js
```

(Run it inside `Backend`. Never use bare `node --test`.)

### Step 2: the fix

Replace `Backend/src/utils/modelIndexes.js` with:

```js
import mongoose from "mongoose";
import logger from "./logger.js";

const log = logger.child({ service: "modelIndexes" });

// Declared unique, but not built until Abid decides: see B32 in
// docs/product/06-BUGS-AND-RISKS.md.
const ON_HOLD = new Set(["tournaments: name"]);

/**
 * Build the indexes the models declare, once the connection is open.
 *
 * Mongoose does not do it here: db.js turns bufferCommands off, so its own
 * step runs before there is a connection, fails, and says nothing.
 *
 * One failure never stops the rest and never throws. The driver's message is
 * not logged: for a duplicate it holds the value, which can be an email.
 */
export async function ensureModelIndexes() {
  const failed = [];
  for (const name of mongoose.modelNames()) {
    const { schema, collection } = mongoose.model(name);
    for (const [spec, options] of schema.indexes()) {
      const index = `${collection.name}: ${Object.keys(spec).join("+")}`;
      if (ON_HOLD.has(index)) continue;
      try {
        await collection.createIndex(spec, options);
      } catch (err) {
        failed.push({ index, code: err.code, reason: err.codeName || err.name });
        log.warn({ event: "index.model_failed", index, code: err.code, reason: err.codeName || err.name },
          "a declared index was not built");
      }
    }
  }
  log.info({ event: "index.models_checked", failed: failed.length }, "model indexes checked");
  return { failed };
}
```

In `Backend/src/index.js`, next to the other index helpers:

```js
import { ensureModelIndexes } from "./utils/modelIndexes.js";
```

and in the same `async` block, **after** `await ensureCommunityIndexes();`:

```js
    await ensureModelIndexes();
```

Run the test again: 3 pass. This code and test passed on Mongoose 9.10.3 and on 9.13.6 (branch `chore/dependency-security`).

### Step 3: a read-only check script

Not written yet. Create `Backend/src/scripts/checkModelIndexes.js`, following `checkPlayerMergeIntegrity.js`: refuse `--apply`, use `MONGO_URL`, need an explicit database name (`getMongoTarget`), support `--json`, disconnect at the end.

1. Load every model in `src/models` (`locationRefs.js` there is not a model).
2. Connect with `{ autoIndex: false, autoCreate: false }`. **This matters:** the script does not import `db.js`, so buffering is on, and without these two options Mongoose would build indexes from a "read-only" script.
3. For each model call `Model.diffIndexes()`. It only reads (checked), and treats a missing collection as "all missing". `toCreate` = declared but not there. A name in `toDrop` that is also in `toCreate` = there, but with other options.
4. For each missing `unique` index, count the groups of duplicate rows with an aggregation. Respect the index's own rules: `partialFilterExpression` as the first `$match`; for `sparse`, skip rows without the field; pass `collation` (the two team name indexes have one).
5. Print the index, the number of duplicate groups, and at most 5 row `_id`s per group. **Never print the values:** they can be emails or phone numbers.

Test it in the same test file: a database with two equal memberships reports one group, and the collections, indexes and rows are the same before and after.

### Step 4: docs

- `CHANGELOG.md`: one line at the end of `### Fixed` under `## [Unreleased]`.
- `docs/DEPLOY-CHECKLIST.md` §6 and `docs/product/06-BUGS-AND-RISKS.md` B32, if they are on master by then: say the indexes are now built at start, and give the script's command in the form of `docs/vps-deploy-runbook.md` §8 (`docker compose --profile local-mongo exec backend …`). Mark it "verify nahi hua" for the VPS.

### Do not

- Delete, merge or change any row to make a unique index fit. List it; Abid decides.
- Use `syncIndexes()`: it **drops** indexes that are not in the models.
- Drop or rebuild an index that exists with other options. Creating it fails with code 86 (or 85), which is logged and left alone.
- Log or print the driver's error message for code 11000: it holds the duplicate value.
- Take `tournaments: name` off `ON_HOLD` without Abid's answer.
- Touch the three existing helpers, `db.js`, or any other branch's files.

### Tests to run

Only `modelIndexes`. No existing test imports the three helpers, and `index.js` itself is started by the Backend job of CI on the PR (`npm run start:test`). No Docker, e2e or live-server suites locally.

### Done when

- [ ] The test failed before the fix (3 of 3) and passes after it.
- [ ] The script exists, is tested, and changes nothing.
- [ ] Exact test totals are in the report.
- [ ] One branch, `fix/model-indexes`, with no unrelated change (`git status` clean).
- [ ] Abid has the compare link, title, body, and a list of what was not run.

### PR

```
fix(db): build the models' indexes at server start
```
```
Mongoose never built the declared indexes here: with bufferCommands off, its automatic step ran before the connection opened and failed without a word. 174 are declared; a normal start built only the Community ones.

They are now built in the background once the connection is open. One that cannot be built (for example because of duplicate rows) is logged by name and left; no row or existing index is changed. The global unique tournament name stays off until it is decided.

Adds checkModelIndexes.js, a read-only list of missing indexes and of duplicate rows that would stop a unique one.

Tests: <totals>. Not run on the VPS.
```
