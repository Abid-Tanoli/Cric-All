# OpenCode handover

Likha: 24 Dec 2026, master `6dd49b4` (#203). Baqi code ka kaam OpenCode karega. Neeche tarteeb hai, phir har kaam ka alag brief. Line numbers isi master ke hain; aage chal kar thore badal sakte hain, is liye naam se dhoondein.

## 1. Tarteeb

Pehle yeh 5 tayyar branches merge hon (PR Abid kholte hain): `docs/deploy-checklist` (yeh file), `fix/innings-break-batters`, `fix/e2e-ball-scenario`, `fix/admin-forgot-password-email`, `chore/dependency-security`.

| Brief | Kaam | Branch | Faida | Pehle kya chahiye | Size |
|---|---|---|---|---|---|
| 1 | **B32** indexes | `fix/model-indexes` | Dohri entry ruke, pages tez | Kuch nahi | S |
| 7a | **B33** innings dobara khatam | `fix/innings-retry-safe` | Kamzor net par match peeche na jaye | Kuch nahi | S |
| 2 | **T3.1** `recordBall` | `refactor/record-ball` | Nayi scoring screen ki bunyad; user ko kuch nazar nahi aata | 5 branches merge | M |
| 3 | **T4.3** 2 se 11 khilari | `feat/flexible-side` | 6 a side match | Brief 2 merge, **faisla 1** | M |
| 4 | **T3.3** aasan scoring screen | `feat/simple-scorer` | Har run ek tap | Brief 2 merge | L |
| 5 | **T3.4** OUT, bowler, strike | `feat/simple-wicket` | Wicket 3 taps | Brief 3 aur 4 merge | M |
| 6 | **T4.2** match 4 qadam | `feat/quick-match` | 2 minute mein match shuru | Brief 3 merge | L |
| 7b, 7c | **T3.5** bina net scoring | `feat/scoring-session`, `feat/offline-scoring` | Net jaye to bhi match chale | Brief 5 aur 7a merge | L |
| 8 | **T6.1** bachon ki privacy | `docs/minors-privacy`, phir `feat/minors-privacy` | Schools ke liye zaroori | Design kabhi bhi; code **faisla 2** ke baad | L |
| 9 | **T4.5** purana setup hatana | `chore/remove-old-setup` | Saaf code | Brief 5, 6 live, **faisla 3** | M |

Saath saath chal sakte hain: Brief 1, 7a aur 8 ka design. Baqi ek ek kar ke: woh ek hi files badalte hain. Faisla 1 "nahi" ho to Brief 3 chhor dein; Brief 5 aur 6 phir bhi chalte hain, 11 khilari par.

## 2. Abid ke faisle

| # | Sawal | Mera mashwara | Jawab na ho to |
|---|---|---|---|
| 1 | 11 se kam khilari (2 se 11) ki ijazat? (PRD F7) | Haan | T4.3 shuru nahi hota |
| 2 | Bachon ki privacy ka design manzoor? "Bacha" kis umar tak? | 18 se kam | Sirf design likha jata hai, code nahi |
| 3 | Naye flow par ek poora tournament ho gaya? | Us se pehle purana mat hatayein | T4.5 shuru nahi hota |
| 4 | Nayi screens kab on karni hain? | Pehle apne ek mashq match par | Nayi screens ke flags band rehte hain, users ko purana hi dikhta hai |

Tournament ke naam wala faisla B32 ke neeche likha hai.

## 3. OpenCode ko yeh bhejein

Ek waqt mein ek kaam. `<number>` ki jagah brief ka number likhein (1, 7a, 2 …):

```text
Read docs/OPENCODE-HANDOVER.md: section 4, section 5 and "Brief <number>" only.
Do that brief, nothing else. Follow its steps in order. If the code does not match
the brief, stop and tell me what differs. Write the failing test first. Do not push
until I say yes. Reply to me in simple Roman Urdu: what changed, exact test totals,
and what you did not run.
```

OpenCode ko yeh file `docs/deploy-checklist` ka PR merge hone ke baad master par milegi.

## 4. Qaide (har brief par)

1. Ek agent, ek folder, ek branch. Kisi doosre agent ke folder ya branch ko na chhuein.
2. `master` par kabhi commit ya push nahi. Force-push, merge aur deploy nahi.
3. Push se pehle Abid se poochhein. PR Abid khud kholte hain: compare link, title aur body dein.
4. Password, key ya `.env` ki value chat, commit ya command mein nahi. `Backend/.env` asli hai: tests mein kabhi nahi.
5. VPS par kuch na chalayein. Backup ke baghair deploy ya data ka koi kaam nahi. Purane matches ka data na badlein.
6. Abid ko jawab aasan Roman Urdu mein; code, commit aur docs ki CHANGELOG line English mein.
7. Jo na chalaya ho, usay "verify nahi hua" likhein.
8. Brief aur code na milein to ruk kar batayein. Apni taraf se koi qadam na barhayein.

## 5. Working on any brief

**Set up**, from the main checkout, in PowerShell, one line at a time:

```powershell
git fetch origin
```
```powershell
git worktree add .worktrees/<folder> -b <branch> origin/master
```
```powershell
npm ci --prefix .worktrees/<folder>/Backend
```
```powershell
npm ci --prefix .worktrees/<folder>/Frontend/User
```
```powershell
npm ci --prefix .worktrees/<folder>/Frontend/Admin
```

Work only inside that folder.

**Tests**

| What | Command |
|---|---|
| Some backend files | in `Backend`: `npm run test:one -- test/a.test.js test/b.test.js` (never bare `node --test`) |
| Some frontend files | in `Frontend/User` or `Frontend/Admin`: `npx vitest run src/test/A.test.jsx` |
| Before the report | in both frontends: `npm test`, `npm run lint`, `npm run build` |
| Whole backend | CI runs it on the PR. Some files need a running server; do not start one against `Backend/.env` |

**Every change**

- The failing test comes first. A route is tested through its zod validator, not only the controller.
- UI: read `.claude/skills/cricall-design-system/SKILL.md`. Use the kit in `Frontend/Shared/ui/shadcn` and `Frontend/Shared/ui/patterns`. English UI; Urdu only as `UrduHint` under form fields. No emojis: `<Icon name>` from `Frontend/Shared/ui/icons.jsx`. Touch targets at least 44 px.
- `VITE_SIMPLE_UI` is **on** by default (the TRD still says off) and Docker does not pass it, so it cannot hide new work. Each new screen below has its own flag, off by default. A new `VITE_` name must be added in five places: `Frontend/User/src/config/features.js`, `Frontend/User/Dockerfile` (`ARG` and `ENV`), `docker-compose.yml` (build args), `.env.example`, `Frontend/User/.env.example`. Copy how `VITE_HELP_WHATSAPP` does it.
- One line in `CHANGELOG.md` under `## [Unreleased]`. Do not move rows to `COMPLETED.md`; that happens after a deploy.

**Report**: files changed, exact test totals, how to try it by hand, how to undo it, what was not run. Then the compare link, PR title and body.

---

## Brief 1: B32, build the declared indexes at server start

### Abid ke liye

Database mein "index" do kaam karta hai: cheez jaldi dhoondna, aur dohri entry rokna. Code mein 174 index likhe hain. Server unhein khud banata hi nahi, aur koi ghalti bhi nahi dikhata.

- **Khatra:** ek hi shakhs ek club mein do dafa member ban sakta hai, agar do requests ek saath aayein. Data barhne par pages bhi dheere honge.
- **Deploy nahi rukta.** VPS band hai, is liye wahan kaunse index hain yeh **verify nahi hua**.
- **Hal chhota hai aur aazmaya hua:** ek nayi file, `index.js` mein do lines, aur ek test. Neeche ka code 24 Dec ko asli server start par chala: 174 mein se 173 index bane.

**Aap ka ek faisla:** `Tournament.name` poori site par unique likha hai. Yeh index ban gaya to do clubs ek hi naam ka tournament (jaise "Ramadan Cup") nahi bana sakenge. Is liye OpenCode isay **roke rakhega**, jab tak aap na batayein. Mera mashwara: naam har club ke andar unique ho, jaise teams ka hai; yeh alag PR ho.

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

---

## Brief 2: T3.1, take `recordBall` out of `submitBall`

**Goal.** One function that records the ball it is *given*. Today `submitBall` reads the ball from what is selected on the pad, so a one-tap screen cannot use it. Nothing the scorer sees may change.

**File.** `Frontend/Shared/scoring/hooks/useMatchScoring.js` (`submitBall`, line 480). User and Admin both use it. New test: `Frontend/Admin/src/test/RecordBall.test.jsx`.

### The new function

```js
recordBall({ runs = 0, extra = null, wicket = null, fielderId = '', commentary = '', shot = null })
// extra:  null | 'WIDE' | 'NO BALL' | 'BYE' | 'LEG BYE'
// wicket: null | { type, dismissed: 'striker' | 'nonStriker', runs, didCross, newBatterId }
// shot:   the object of AI commentary fields submitBall sends today, or null
// returns { ok: true, duplicate, match } or { ok: false, error }
```

### Step 1: the failing test

```jsx
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { ScoringAdaptersProvider } from "@shared/scoring/ScoringAdapters";
import useMatchScoring from "@shared/scoring/hooks/useMatchScoring";

const ID = "m-record-1";
const buildMatch = () => ({
  _id: ID, status: "live", matchType: "T20", totalOvers: 20, currentInnings: 0,
  teams: [{ _id: "A", name: "Alpha" }, { _id: "B", name: "Beta" }],
  innings: [{
    team: "A", status: "live", runs: 0, wickets: 0, balls: 0,
    onStrikeBatsman: "p1", currentBatsman1: "p1", currentBatsman2: "p2", currentBowler: "b1",
    batting: [{ player: "p1" }, { player: "p2" }], bowling: [{ player: "b1", balls: 0 }], oversHistory: [],
  }],
  playingXI: [], twelfthMan: [], superSub: [],
});

async function openScorer(match = buildMatch()) {
  const post = vi.fn().mockResolvedValue({ data: { match } });
  const get = vi.fn((url) => Promise.resolve({ data: url === `/matches/${ID}` ? match : [] }));
  const adapters = {
    api: { defaults: { baseURL: "" }, get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
    apiBaseUrl: "", getToken: () => null, socket: null, buildScorePath: (path) => path,
    fetchMatches: vi.fn().mockResolvedValue([{ _id: ID }]),
    showToast: vi.fn(), joinMatchRoom: vi.fn(), leaveMatchRoom: vi.fn(),
  };
  const { result } = renderHook(() => useMatchScoring({ matchId: ID, tabId: "admin" }), {
    wrapper: ({ children }) => <ScoringAdaptersProvider value={adapters}>{children}</ScoringAdaptersProvider>,
  });
  await waitFor(() => expect(result.current.selectedMatch?._id).toBe(ID));
  return { result, post };
}

describe("recordBall", () => {
  it("records the ball it is given, not the one selected on the pad", async () => {
    const { result, post } = await openScorer();
    act(() => { result.current.setSelectedRuns(6); });

    let answer;
    await act(async () => { answer = await result.current.recordBall({ runs: 4, extra: "BYE" }); });

    expect(answer).toMatchObject({ ok: true, duplicate: false });
    const [url, body] = post.mock.calls[0];
    expect(url).toBe(`/matches/${ID}/score`);
    expect(body).toMatchObject({
      runs: 4, isBye: true, isWide: false, isNoBall: false, isLegBye: false, isWicket: false,
      batsmanOnStrikeId: "p1", batsmanNonStrikeId: "p2", bowlerId: "b1",
    });
    expect(result.current.selectedRuns).toBe(6);
  });

  it("sends a run-out of the non-striker with the completed runs", async () => {
    const { result, post } = await openScorer();
    await act(async () => {
      await result.current.recordBall({
        wicket: { type: "run out", dismissed: "nonStriker", runs: 1, didCross: true, newBatterId: "p3" },
        fielderId: "b2",
      });
    });
    expect(post.mock.calls[0][1]).toMatchObject({
      runs: 1, isWicket: true, wicketType: "run out", dismissedPlayerId: "p2",
      didCross: true, nextBatsmanId: "p3", fielderId: "b2",
    });
  });

  it("answers ok: false and sends nothing when a next bowler is needed", async () => {
    const match = buildMatch();
    match.innings[0].balls = 6;
    match.innings[0].oversHistory = [{ overNumber: 0, bowler: "b1", balls: Array.from({ length: 6 }, () => ({ runs: 0 })) }];
    const { result, post } = await openScorer(match);
    let answer;
    await act(async () => { answer = await result.current.recordBall({ runs: 1 }); });
    expect(answer.ok).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it("answers ok: false when the send fails, and a retry of the same ball keeps its id", async () => {
    const { result, post } = await openScorer();
    post.mockRejectedValueOnce(new Error("Network Error"));
    let answer;
    await act(async () => { answer = await result.current.recordBall({ runs: 2 }); });
    expect(answer.ok).toBe(false);
    await act(async () => { await result.current.recordBall({ runs: 2 }); });
    const [first, retry] = post.mock.calls.map(([, body]) => body.clientBallId);
    expect(retry).toBe(first);
  });
});
```

All 4 must fail with `recordBall is not a function`.

### Step 2: split

`recordBall` takes these parts of `submitBall`, **in the same order**: the checks (next bowler, players, striker already out, next batter needed), the batter ids and run-out logic, `ballData`, `clientIdForTap`, the POST, `settleClientId`, the toasts, `setSelectedMatch`, `checkRoles`. Every early `return;` becomes `return { ok: false };`.

Inside it, replace what is read from state:

| Was | Now |
|---|---|
| `selectedRuns`, `selectedExtra`, `selectedWicket` | `runs`, `extra`, `wicket?.type \|\| ''` |
| `setupState.wicketNewBatter` | `wicket?.newBatterId` |
| `setupState.wicketDismissedPlayer` | `wicket?.dismissed` |
| `setupState.wicketRuns`, `.wicketDidCross` | `wicket.runs`, `wicket.didCross` |
| `setupState.wicketFielder \|\| fieldedById` | `fielderId` |
| `manualCommentary` | `commentary` |
| `...(useAICommentary ? { fieldingZone … } : {})` | `...(shot \|\| {})` |

`customCommentary: !useAICommentary` stays.

`submitBall` keeps: `tapsAtSend`, `sentDetails` and `keepIfChanged` **before** the call; then

```js
const { ok } = await recordBall({
    runs: selectedRuns,
    extra: selectedExtra,
    wicket: selectedWicket ? {
        type: selectedWicket,
        dismissed: setupState.wicketDismissedPlayer,
        runs: setupState.wicketRuns,
        didCross: setupState.wicketDidCross,
        newBatterId: setupState.wicketNewBatter,
    } : null,
    fielderId: setupState.wicketFielder || fieldedById,
    commentary: manualCommentary,
    shot: useAICommentary ? { /* the same fields as today */ } : null,
});
if (!ok) return;
```

and after it, the two blocks that clear the pad: `tapsNow …`, and the wicket details. Return `recordBall` from the hook next to `submitBall`.

### Do not

- Change a message, the order of the checks, the key given to `clientIdForTap`, or `< 9` (Brief 3 does that).
- Send `fieldedById` when AI commentary is off. Today only `fielderId` goes then.

### Done when

- [ ] The 4 tests failed, then pass.
- [ ] These pass unchanged. Admin: `BallRetryId`, `MatchAiCommentary`, `MatchSetupWizard`. User: `ScoringSmallBugs`, `ScoringOpenRace`, `UndoAfterMatchEnds`, `ScoringResetVisibility`, `OrgMatchScoringAssignment`, `OrgMatchScoringReset`, `ScorerOpeners`, `OrgMatchRequest`, `EditBallStrikeMessage`, `MatchAiCommentary`.
- [ ] Both frontends: all tests, lint, build.

The plan also asks for the e2e suite. It calls the API directly and never runs this hook, so it proves nothing here.

*Tried on 24 Dec, on `6dd49b4`:* the 4 tests failed, then passed with a draft of exactly this split; so did `BallRetryId` and Admin `MatchAiCommentary` (17 tests together) and the ten User files above (45 tests).

**PR title:** `refactor(scoring): record a ball from a payload`

---

## Brief 3: T4.3, two to eleven players a side

**Needs Abid's yes on decision 1.** Design: `docs/product/02-TRD.md` §4.3.

**Goal.** A match can be 2 to 11 a side. Six a side is all out at 5 wickets. Every match without the new field stays 11 a side; no data is changed. "The last batter bats alone" is **not** part of this.

### Step 1: the failing test

`Backend/test/playersPerSide.test.js`:

```js
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import { setPlayingXI } from "../src/controllers/matchController.js";
import { chargedBalls } from "../src/services/netRunRate.js";
import { computeShouldEndInnings } from "../src/services/scoring/controllerAdapter.js";
import { resultFigures } from "../src/services/scoring/editResult.js";
import { ScoringEngine } from "../src/services/scoring/ScoringEngine.js";
import { createOrgMatchSchema } from "../src/validators/matchValidators.js";

const match = (extra = {}) => ({
  matchType: "Custom", totalOvers: 5, status: "live", currentInnings: 0,
  innings: [{ team: "A", status: "live", runs: 20, wickets: 0, balls: 12 }, { team: "B", status: "upcoming", runs: 0, wickets: 0, balls: 0 }],
  ...extra,
});

test("six a side is all out at five wickets; eleven a side at ten", () => {
  for (const [side, wickets, over] of [[6, 4, false], [6, 5, true], [undefined, 9, false], [undefined, 10, true]]) {
    const m = match({ playersPerSide: side });
    m.innings[0].wickets = wickets;
    assert.equal(new ScoringEngine(m).isInningsOver(0), over, `engine ${side}/${wickets}`);
    assert.equal(computeShouldEndInnings({ wickets, overs: 2 }, m, 0), over, `adapter ${side}/${wickets}`);
  }
});

test("run rate charges the full overs to a six-a-side team bowled out", () => {
  assert.equal(chargedBalls({ wickets: 5, balls: 12 }, { totalOvers: 5, playersPerSide: 6 }), 30);
  assert.equal(chargedBalls({ wickets: 5, balls: 12 }, { totalOvers: 5 }), 12);
});

test("a ball edit still knows the side size", () => {
  assert.equal(resultFigures(match({ playersPerSide: 6 })).playersPerSide, 6);
});

test("the fixture form accepts 2 to 11 and nothing else", () => {
  const teams = ["a".repeat(24), "b".repeat(24)];
  for (const [size, ok] of [[2, true], [6, true], [11, true], [1, false], [12, false], [6.5, false]]) {
    assert.equal(createOrgMatchSchema.safeParse({ teams, playersPerSide: size }).success, ok, String(size));
  }
});

let mongod;
before(async () => { mongod = await startTestDb(); });
after(async () => { await stopTestDb(mongod); });

test("a six-a-side XI is six players, no more", async () => {
  const [a, b] = await Team.create([{ name: "Side Lions" }, { name: "Side Tigers" }]);
  const players = await Player.insertMany(Array.from({ length: 7 }, (_, i) => ({ name: `Side ${i}`, team: a._id })));
  a.players = players.map((player) => player._id);
  await a.save();
  const fixture = await Match.create({ title: "Six", matchType: "Custom", totalOvers: 5, playersPerSide: 6, teams: [a._id, b._id] });
  const save = async (count) => {
    const res = mockRes();
    const body = { teamId: String(a._id), players: players.slice(0, count).map((player) => String(player._id)) };
    await setPlayingXI(mockReq({ params: { matchId: String(fixture._id) }, body }), res);
    return res.statusCode;
  };
  assert.equal(await save(7), 400);
  assert.equal(await save(6), 200);
});
```

### Step 2: one rule, `Backend/src/utils/sideSize.js`

```js
// How many players a side has in this match (2-11), and the wickets that end
// its innings. A match saved before `playersPerSide` existed is eleven a side.
export function playersPerSide(match) {
  const size = Number(match?.playersPerSide);
  return Number.isInteger(size) && size >= 2 && size <= 11 ? size : 11;
}

export function allOutWickets(match) {
  const wickets = playersPerSide(match) - 1;
  return match?.matchType === "Super Over" ? Math.min(2, wickets) : wickets;
}
```

### Step 3: the server

The TRD lists six places. The code now has more; all of these:

| Place | Change |
|---|---|
| `models/Match.js`, by `maxBowlerOvers` | `playersPerSide: { type: Number, default: 11, min: 2, max: 11 }` |
| `services/scoring/ScoringEngine.js` constructor | `this.format = { ...(FORMATS[matchType] \|\| FORMATS.T20), maxWickets: allOutWickets(match) }` |
| `services/scoring/controllerAdapter.js`, `computeShouldEndInnings` | `isSuperOver ? 2 : allOutWickets(match)` |
| `services/scoring/editResult.js`, `resultFigures` | also copy `playersPerSide`. **Easy to miss:** without it an edited ball judges a six-a-side match as eleven a side |
| `services/netRunRate.js`, `chargedBalls` | `allOutWickets(match)` |
| `controllers/inningsController.js:75` | `allOutWickets(match)` |
| `controllers/matchController.js`: `setPlayingXI`, `setSquad15`, `setBowlingXI` | exactly / at least / at most `playersPerSide(match)`. Load the match before the count check |
| `validators/matchValidators.js`, `oversFields` | `playersPerSide: z.number().int().min(2).max(11).optional()`. **No `.default()`** (bug B4) |
| `controllers/orgMatchesController.js`: `createOrgMatch`, `updateOrgMatch` | save it. Update refuses a change once `hasRecordedScore(match)`: 409, `MATCH_ALREADY_SCORED` |
| `createOrgTournamentMatch` | accept and save it |
| `utils/scoringHelpers.js:56`, `services/analyticsService.js:36` | win chance: wickets in hand = `allOutWickets(match) - wickets`; the second needs the limit as a new argument |

Add tests for the update refusal and a tournament fixture.

### Step 4: the screens

Make `Frontend/Shared/scoring/utils/sideSize.js` with the same two functions (the apps cannot import from `Backend`) and a small test. Then replace the fixed 11, and `< 9` with `< allOutWickets(match) - 1`:

- `Shared/scoring/hooks/useMatchScoring.js`: `checkRoles`, the next-batter check, `handleSavePlayingXI`, `handleContinueToToss`
- `Shared/scoring/components/ScoreManagement/WicketDetailsForm.jsx:34` (pass the match in from `ManageScore.jsx`)
- `Shared/scoring/components/ScoreManagement/MatchSetupWizard.jsx`: 95, 98, 102, 143, 379, 396, 428, and the texts that say 11
- `User/src/pages/organization/OrgMatches.jsx`: 240, 323, 326, 340, 344, 497; and a "Players a side" select (2 to 11, start at 11) in `MatchForm`
- `User/src/pages/organization/OrgMatchScoring.jsx:270`, `User/src/components/PlayingXITab.jsx:25,42`, `User/src/components/MatchInfoTab.jsx:33`

Test: with `playersPerSide: 6`, Save turns on at 6 players, a 7th cannot be picked, and the fifth wicket asks for no next batter.

### Leave alone

Tournament and event squads (11 to 20 names: `TournamentController.js:851`, `eventController.js:329`, `OrgTournamentDetail.jsx:1118`, Admin event squads). A squad is not a side, and the TRD does not list them. **Tell Abid:** a small tournament team cannot save such a squad, but its XI can still be picked from the team's own roster.

Also leave `InternationalSeriesDetail.jsx` (outside feed) and the 11 placeholder players of a guest team.

### Done when

- [ ] The new tests failed, then pass.
- [ ] Backend, unchanged: `scoringEngine netRunRate editBallResult editBallAccounting editBallStrike customOvers inningsController scoringResultBowlerRules scoringUndo superSub matchSetupSquad ownerRosterXI guestOpponent`.
- [ ] Both frontends: all tests, lint, build.
- [ ] The TRD wants the e2e suite (`npm --prefix Backend run test:e2e`, only against the local throwaway database it guards). If it was not run, say so; do not skip it silently.

*Tried on 24 Dec, on `6dd49b4`:* the 5 tests above failed, then passed with a draft of the engine, adapter, edit, run rate, innings, XI and validator rows; so did all the backend files listed here. The screens, win chance, create/update and tournament rows were not tried.

**PR title:** `feat(matches): two to eleven players a side`

---

## Brief 4: T3.3, the simple scoring screen

**Goal.** One tap records a ball. Everything needed for a normal ball fits a 360×640 phone without scrolling, and Undo is always there. Design: `docs/product/03-UI-UX.md` §6.5 (drawing, sizes, rules) and TRD §5.1.

**Files**

| File | What |
|---|---|
| `Frontend/Shared/scoring/simple/SimpleScorer.jsx` | the screen; gets everything from the hook as props |
| `…/simple/RunPad.jsx`, `ExtraSheet.jsx`, `LastBallBar.jsx` | the pad, the "Runs with it?" sheet, the 4-second bar |
| `…/simple/simplePad.js` | pure helpers: words for a ball ("Ali: FOUR"), the "This over" marks, the double-tap guard |
| `Frontend/Shared/scoring/ManageScore.jsx` | shows `SimpleScorer` in place of the pad when `adapters.simpleScorer` is true |
| `Frontend/Shared/scoring/hooks/useMatchScoring.js` | also returns `undoLastBall` (today's `doRevert`) |
| `Frontend/User/src/pages/organization/OrgMatchScoring.jsx` | adapter `simpleScorer: isFeatureEnabled("simpleScorer")` |
| flag, five places (section 5) | `simpleScorer`, `VITE_SIMPLE_SCORER`, default **false** |

Admin does not pass `simpleScorer`, so its screen stays as it is. Loading, match setup, innings break and match completed screens stay as they are for both.

### What each button records (checked on the server's engine, 24 Dec)

| Tap | `recordBall(...)` | Score | Counts in the over |
|---|---|---|---|
| `0 1 2 3 4 6` | `{ runs: n }` | n to the batter | yes |
| Wide, then n (0-4) | `{ extra: 'WIDE', runs: n }` | n + 1, all wides | no |
| No ball, then n (0-4, 6) | `{ extra: 'NO BALL', runs: n }` | 1 no-ball + n to the batter; next ball is a free hit | no |
| Bye / Leg bye, then n (1-4) | `{ extra: 'BYE' \| 'LEG BYE', runs: n }` | n extras | yes |

**A no-ball with byes cannot be recorded correctly today.** The design wants a "bat or bye" choice, but the engine gives those runs to the batter (no-ball with 2 byes: batter +2, byes +1). So the no-ball sheet asks only "Runs off the bat". Do not send `NO BALL` and `BYE` together, and do not change the engine here (TRD §12). Put it in your report.

### Steps

1. **Failing tests**, `Frontend/User/src/test/SimpleScorer.test.jsx`. Render through `ManageScore` with adapters, as `ScoringSmallBugs.test.jsx` does:
   - tap `4` → one POST to `/score` with `runs: 4`; there is no Submit button
   - Wide then `1` → `isWide: true, runs: 1`; the same for no ball, bye and leg bye
   - two taps within 250 ms → one POST; two taps with the answer in between, over 250 ms apart → two POSTs with different `clientBallId`
   - Undo → one POST to `/revert-ball`, no confirm box
   - while a ball is being saved, the score already includes it and the run buttons are disabled
   - a failed send puts the score back and says so; tapping the same ball again reuses the id
   - flag off → today's pad, exactly
2. The flag, the adapter, and an empty `SimpleScorer` behind it.
3. Score header, players, bowler, "This over", pad, extras sheet, Undo.
4. The bar "Ali: FOUR · Undo" for 4 seconds after each saved ball.
5. The `⋮` menu: "Full scoring pad" (today's pad, until the page is left), Live, Scorecard, Commentary, Stats, copy OBS link, Report an issue, End innings; Reset only when `adapters.allowReset`.
6. Make it fit. On the scoring route the app header, `PageBackBar`, the OBS / report row and `ScoringMobileBar` take most of the screen. Hide them only when the flag is on; the first row of the drawing replaces them.

### Decided, so you need not ask

- The score changes at once, by simple adding (runs, legal balls). Strike, bowling figures and the over come from the server's answer. No scoring rules in the UI.
- The run buttons wait for the answer. Tapping ahead without net is Brief 7.
- OUT opens today's wicket form until Brief 5. Its Confirm must then record the ball (today it only closes, and Submit records), so call `recordBall` with the form's values.
- 5 runs, a wicket on a wide or no-ball, and retirements: "Full scoring pad".
- Undo of a **finished** match keeps today's confirm box on the Match Completed screen.

### Done when

- [ ] Tests failed, then pass; every scoring test in Brief 2's list passes unchanged.
- [ ] Screenshots at 360×640, 375×812 and 1280 wide, light and dark. At 360×640 nothing scrolls: `document.documentElement.scrollHeight <= 640`.
- [ ] `axe-core` finds nothing on the screen. OUT is recognisable without its colour (word and icon).
- [ ] The flag is off by default, and off means today's screen.
- [ ] Reported as "verify nahi hua": a real phone, sunlight, and test plan §3 jobs 4 and 5 with real people.

**PR title:** `feat(scoring): one-tap scoring screen, behind a flag`

---

## Brief 5: T3.4, OUT, next bowler and strike

**Goal.** A wicket in 3 taps, the next bowler in 1, and the strike corrected by hand. Design: `docs/product/03-UI-UX.md` §6.5 rules 5 and 6, and §6.6. Same flag as Brief 4.

**Files.** `Frontend/Shared/scoring/simple/OutSheet.jsx`, `BowlerSheet.jsx`, `BattersSheet.jsx`; `SimpleScorer.jsx`; one new function in `useMatchScoring.js`.

### OUT

Taps: OUT → how → new batter. The last tap records the ball with `recordBall`.

| How out | Type sent | Also ask, in the same sheet as the new batter |
|---|---|---|
| Bowled, LBW, hit wicket | `bowled`, `lbw`, `hit wicket` | nothing |
| Caught, stumped | `caught`, `stumped` | fielder; may be skipped |
| Run out, obstructing the field | `run out`, `obstructing the field` | who is out, runs completed (0-6), "Batters crossed", fielder (may be skipped) |
| Hit the ball twice, timed out | as written | nothing |

- First sheet: Bowled, Caught, Run out, LBW, Stumped, More. The types are `WICKET_TYPES` in `ScoreManagement/constants/index.js`; do not invent new ones.
- On a free hit offer only run out, obstructing the field and hit the ball twice, and say why. The rule is `Backend/src/services/scoring/freeHit.js`; the flag is `curInn.isFreeHit`.
- New batter list: the XI without those batting or out; a batter who retired hurt can come back. `WicketDetailsForm.jsx` has the filter: move it to a shared helper, do not copy it.
- The last wicket (all out) asks for no new batter: `curInn.wickets < allOutWickets(match) - 1` from Brief 3; if Brief 3 was not done, `< 9`.

### Next bowler

- Opens by itself when `isNextBowlerRequired(curInn)` is true; one tap chooses.
- Use `buildBowlerOptions` in `utils/nextBowler.js`. The bowler of the last over is hidden; those with a finished quota are at the bottom, disabled, with the reason.
- Save with `setRole(id, 'bowler')`. It already asks before a change in the middle of an over; keep that.
- "New player" stays reachable (`adapters.createTeamPlayer`).

### Strike

- Tapping either batter opens a sheet with "Swap strike".
- Add `swapStrike()` to the hook: `PUT /matches/:id/openers` with `batsman1Id` = the non-striker and `batsman2Id` = the striker, then reload the match as `setRole` does.
- **Do not use `setRole(nonStrikerId, 'striker')`:** it sends the same player at both ends.
- A scorer who is not a manager may call `/openers` since #203.

### Steps

1. Failing tests, `Frontend/User/src/test/SimpleWicket.test.jsx`: every type in the table sends the right body; caught without a fielder works; bowled takes exactly 3 taps; free hit hides bowled; the last wicket asks for nobody; last over's bowler is not offered; swap strike sends two different ids.
2. OutSheet, then BowlerSheet, then BattersSheet.
3. Take today's wicket form out of the simple screen only. The full pad keeps it.

### Done when

- [ ] Tests failed, then pass; the Brief 2 list and `Admin: NextBowler, BowlerQuota` pass unchanged.
- [ ] Screenshots of the three sheets at 360×640, light and dark; `axe-core` clean.
- [ ] A whole 5-over innings scored by hand on a local throwaway database, or "verify nahi hua".

**PR title:** `feat(scoring): wicket, next bowler and strike on the one-tap screen`

---

## Brief 6: T4.2, start a match in four steps

**Goal.** Teams → overs → players → toss, one question a screen, last match's XI already chosen. Design: `docs/product/03-UI-UX.md` §6.4, TRD §4.5. Flag `quickMatch`, `VITE_QUICK_MATCH`, default **false** (section 5). With it off, "Start a match" opens today's form.

**Files**

| File | What |
|---|---|
| `Backend/src/controllers/orgTeamsController.js`, `routes/organizationRoutes.js` | new `GET /organizations/:id/teams/:teamId/last-xi` |
| `Frontend/User/src/services/organizationApi.js` | `getTeamLastXI(orgId, teamId)` |
| `Frontend/User/src/pages/quickmatch/` | `QuickMatch.jsx` and one file per step |
| `Frontend/User/src/App.jsx` | route `/match/new`, above `/match/:matchId` |
| `Frontend/User/src/seo/pageMeta.js` **and** `public/serve.json` | add `/match/new` to the noindex list in both; `seoPages.test.js` compares them |
| `Frontend/User/src/pages/organization/OrgHome.jsx`, `SimpleOrgDashboard.jsx` | "Start a match" goes to `/match/new?org=<id>` when the flag is on |

### Step 1: the last XI (tried, 24 Dec)

`Backend/test/teamLastXI.test.js`:

```js
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Player from "../src/models/Player.js";
import Team from "../src/models/Team.js";
import TeamOrganization from "../src/models/TeamOrganization.js";
import { getOrgTeamLastXI } from "../src/controllers/orgTeamsController.js";

let mongod;
before(async () => { mongod = await startTestDb(); });
after(async () => { await stopTestDb(mongod); });

async function lastXI(org, teamId) {
  const res = mockRes();
  await getOrgTeamLastXI(mockReq({ org, params: { id: String(org._id), teamId: String(teamId) } }), res);
  return res;
}

test("the last XI is the newest one, without players who left, and only for the club's own team", async () => {
  const [org, otherOrg] = await TeamOrganization.create([{ name: "Last XI Club" }, { name: "Last XI Other" }]);
  const own = await Team.create({ name: "Last XI Lions", organizationRef: org._id });
  const rival = await Team.create({ name: "Last XI Tigers", organizationRef: otherOrg._id });
  const players = await Player.insertMany(Array.from({ length: 12 }, (_, i) => ({ name: `Last XI ${i}`, team: own._id })));
  const ids = players.map((player) => String(player._id));

  assert.deepEqual((await lastXI(org, own._id)).body, { match: null, players: [] });

  own.players = ids.slice(1); // player 0 has left the team
  await own.save();
  const xi = (list) => [{ team: own._id, players: list }];
  await Match.create({ title: "Old", teams: [own._id, rival._id], startAt: new Date("2026-01-01"), playingXI: xi(ids.slice(1)) });
  await Match.create({ title: "New", teams: [own._id, rival._id], startAt: new Date("2026-02-01"), playingXI: xi(ids.slice(0, 11)) });

  const res = await lastXI(org, own._id);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.match.title, "New");
  assert.deepEqual(res.body.players, ids.slice(1, 11));

  assert.equal((await lastXI(org, rival._id)).statusCode, 404);
});
```

In `orgTeamsController.js` (import `Match` there):

```js
/** The XI this team last named, so the next match can start from it (R4). */
export const getOrgTeamLastXI = async (req, res) => {
  try {
    const team = await loadOwnedTeam(req, res);
    if (!team) return;

    const last = await Match.findOne({
      playingXI: { $elemMatch: { team: team._id, "players.1": { $exists: true } } },
    })
      .sort({ startAt: -1, createdAt: -1 })
      .select("title startAt playingXI")
      .lean();
    const named = (last?.playingXI || []).find((entry) => String(entry.team) === String(team._id))?.players || [];

    // A player who has left the team since is dropped, not offered again.
    const roster = new Set((team.players || []).map(String));
    const players = named.map(String).filter((id) => roster.has(id));

    res.status(200).json({ match: last ? { _id: last._id, title: last.title, startAt: last.startAt } : null, players });
  } catch (error) {
    res.status(500).json({ message: "Failed to load the last XI", error: error.message });
  }
};
```

Route, next to `/:id/teams/manage`:

```js
router.get('/:id/teams/:teamId/last-xi', ...teamRead, validateObjectId('teamId'), getOrgTeamLastXI);
```

`teamRead` accepts `manage_teams` or `create_match`. Add a test that a plain member gets 403.

### Step 2: the four screens

| Step | Asks | Calls (all exist in `organizationApi.js`) |
|---|---|---|
| 1 Teams | My team; opponent: my other team, a past guest side, a new name, or another club's team | `listOrgTeamsManaged`, `searchOpponentTeams` |
| 2 Overs | 5 6 8 10 12 15 16 20 or typed (1-50); ball: tape, hard, tennis; players a side (only if Brief 3 is merged) | on Next: `createOrgMatch` |
| 3 Players | Each XI, last XI already ticked; "Add names" | `getTeamLastXI`, `getMatchSquads`, `addOrgTeamNewPlayers`, `setMatchPlayingXI` |
| 4 Toss | Who won, bat or bowl | `setMatchToss`, then open `/organization/<org>/matches/<id>/score/live` |

- Overs: 6 → `6 Overs`, 8 → `8 Overs`, 10 → `T10`, 20 → `T20`, 50 → `ODI`, all others → `{ matchType: "Custom", totalOvers: n }`. The server refuses `totalOvers` with any type but Custom.
- After step 2 the address becomes `/match/new?org=<id>&match=<matchId>`, so a reload goes on at step 3.
- **The same address must open an existing match**: a tournament or series fixture, and an away match, where the visiting club sets only its own XI and no toss (`match.isAway`; see `MatchSetup` in `OrgMatches.jsx`). Without this, Brief 9 can never remove the old setup.
- Another club's team makes the match a request. After step 2 show "Waiting for <club>" and stop: it cannot be set up before they accept.
- "Later" on step 3 keeps the match and goes back to the club page. Scoring opens only when both XIs are saved.
- Captain, vice-captain, wicket-keeper, 12th Man and Super Sub: under "More options", never required.
- Openers and bowler are chosen on the scoring screen, as today.
- Only with `create_match`; others see the message `OrgMatchScoring.jsx` shows.
- Urdu line under each field: `UrduHint`, words from `docs/product/09-URDU-COPY.md`. If a word is not there, ask Abid; do not translate it yourself.

The design also says a match may start with unnamed players ("Player 1"). That exists for guest teams only. For the club's own team it would put false players on its real roster, so it is **not** in this brief. Put it in your report.

### Tests

`Frontend/User/src/test/QuickMatch.test.jsx`: each step sends the right body; the last XI is ticked; 7 overs → Custom, 10 → T10; reload at step 3; a request stops after step 2; an away match shows one team and no toss; flag off → today's form.

### Done when

- [ ] Tests failed, then pass. `OrgMatchGuestOpponent`, `OrgMatchRequest`, `OrgMatchAway`, `OrgMatchReserveRoles`, `CustomOversForms`, `SimpleOrgDashboard` and `seoPages` pass unchanged.
- [ ] Screenshots of the four steps at 360×640 and 1280; `axe-core` clean.
- [ ] "2 minutes" (test plan §3 job 3) is measured with real people by Abid: "verify nahi hua".

**PR title:** `feat(matches): start a match in four steps, behind a flag`

---

## Brief 7: T3.5, scoring without internet

**Goal.** The scorer goes on scoring when the net drops, and every ball reaches the server once, in order. Design: `docs/product/02-TRD.md` §5.3 and §5.3.1. Three branches, one after the other. **7a can be done today.**

### 7a. `fix/innings-retry-safe` (bug B33)

`POST /end-innings` for innings 1, sent again after innings 2 has started, answers 200 and puts the match back into the innings break. `POST /start-next-innings` sent twice answers 400. A weak net repeats requests, so both must be safe first.

`Backend/test/inningsRetry.test.js`:

```js
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { startTestDb, stopTestDb, mockReq, mockRes } from "./helpers/testDb.js";
import Match from "../src/models/Match.js";
import Team from "../src/models/Team.js";
import { endInnings, startNextInnings } from "../src/controllers/inningsController.js";

let mongod;
before(async () => { mongod = await startTestDb(); });
after(async () => { await stopTestDb(mongod); });

const call = async (handler, match, body) => {
  const res = mockRes();
  await handler(mockReq({ params: { matchId: String(match._id) }, body }), res);
  return res;
};

test("ending the first innings again after the second has started changes nothing", async () => {
  const [a, b] = await Team.create([{ name: "Retry Lions" }, { name: "Retry Tigers" }]);
  const match = await Match.create({
    title: "Retry", matchType: "T20", totalOvers: 20, teams: [a._id, b._id], status: "live", currentInnings: 0,
    innings: [{ team: a._id, runs: 20, status: "live" }, { team: b._id, status: "upcoming" }],
  });

  assert.equal((await call(endInnings, match, { inningsIndex: 0 })).body.match.status, "innings_break");
  // Sent twice before the next innings starts: still a break, same target.
  assert.equal((await call(endInnings, match, { inningsIndex: 0 })).body.match.innings[1].target, 21);

  assert.equal((await call(startNextInnings, match, {})).statusCode, 200);
  const startedAgain = await call(startNextInnings, match, {});
  assert.equal(startedAgain.statusCode, 200);
  assert.equal(startedAgain.body.duplicate, true);

  const endedAgain = await call(endInnings, match, { inningsIndex: 0 });
  assert.equal(endedAgain.statusCode, 200);
  assert.equal(endedAgain.body.duplicate, true);

  const saved = await Match.findById(match._id).lean();
  assert.equal(saved.status, "live");
  assert.equal(saved.currentInnings, 1);
  assert.equal(saved.innings[1].status, "live");
});
```

In `Backend/src/controllers/inningsController.js`, `endInnings`, right after the "Invalid innings index" check:

```js
    // The next innings has already started, so this is a repeat of a request
    // whose answer was lost. Ending it again would put the match back into the
    // innings break.
    const nextInnings = match.innings[inningsIndex + 1];
    if (nextInnings && ["live", "completed"].includes(nextInnings.status)) {
      await populateFullMatch(match);
      return res.status(200).json({ match, message: "Innings already ended", duplicate: true, postMatch: null });
    }
```

`startNextInnings`, before the "not in innings break" check:

```js
    // A repeat of a start whose answer was lost.
    if (match.status === "live" && match.currentInnings > 0 && match.innings[match.currentInnings]?.status === "live") {
      await populateFullMatch(match);
      return res.status(200).json({ match, message: "Innings already started", duplicate: true });
    }
```

*Tried on 24 Dec, on `6dd49b4`:* the test failed, then passed; `inningsController`, `idempotentBalls`, `scoringUndo` and `matchScoreAccess` pass with it. Run them again. **PR title:** `fix(scoring): a repeated innings end or start changes nothing`

### 7b. `feat/scoring-session`, one scoring device a match

- `models/Match.js`: `scoringSession: { deviceId: String, user: ObjectId, lastSeen: Date }`, `select: false`: it must never appear in a public match.
- The app makes one id a device (`crypto.randomUUID()`, kept in `localStorage`) and sends it as the header `X-Scoring-Device`. **Add the header to `allowedHeaders` in `Backend/src/index.js:55`**, or the browser blocks every request.
- New middleware after `...scoring("matchId")` on `/score`, `/revert-ball`, `/edit-ball`, `/set-bowler`, `/openers`, `/end-innings`, `/start-next-innings`. No header: pass, as today (Admin and older pages). Nobody holds the match, or the same device: take it, update `lastSeen`. Another device: 409, `SCORING_ON_OTHER_DEVICE`, with `lastSeen`. Take it with one atomic `updateOne` that has the condition in its filter, not read-then-save.
- `POST /matches/:id/scoring-session/take-over`, same permission. The app shows "Change scorer" with a confirm.
- Tests: first device scores; second gets 409; after take-over the first gets 409; no header works; two devices at the same moment, one wins; `GET /matches/:id` does not show `scoringSession`.
- **PR title:** `feat(scoring): one scoring device a match`

### 7c. `feat/offline-scoring`

Needs 7a, 7b and Brief 5. Flag `offlineScoring`, `VITE_OFFLINE_SCORING`, default **false**. New package: `idb`, in `Frontend/User` and `Frontend/Admin` (both compile `Shared`).

| File in `Frontend/Shared/scoring/offline/` | What |
|---|---|
| `engine/services/scoring/*.js`, `engine/utils/*.js` | exact copies of the server's engine |
| `localEngine.js` | adds one ball to a copy of the match |
| `queue.js` | add, list, remove; the storage is passed in, so tests need no browser |
| `sync.js` | sends the queue |
| `OfflineBar.jsx` | "3 balls waiting", and the red "Help needed" bar |

**Step 1, the engine.** Docker builds each app with only `./Frontend`, so importing from `Backend` works on a PC and fails in the live build. Copy the files, keeping the folder layout, so no import changes: `ScoringEngine`, `ballAccounting`, `strike`, `partnerships`, `freeHit`, `controllerAdapter`, `bowlerRules`, `battingTeam` from `services/scoring`, and `resultHelpers`, `cricketHelpers` from `utils` (plus `sideSize` after Brief 3). A test, `Frontend/User/src/test/engineCopy.test.js`, compares each copy with its original (line endings made equal) and fails with "copy the file again". If lint complains, exclude the folder; never edit a copy.

```js
import { processDeliveryWithEngine } from './engine/services/scoring/controllerAdapter.js'

/** The match after this ball, worked out by the server's own rules. */
export function applyBallLocally(match, payload) {
  const copy = structuredClone(match)
  copy.markModified = () => {} // the adapter calls this Mongoose method
  processDeliveryWithEngine(copy, payload)
  delete copy.markModified
  return copy
}
```

Use the adapter, not the bare `ScoringEngine`: the engine alone does not move the strike. *Tried on 24 Dec:* on the JSON the app really gets, with player names filled in, 7 balls gave the same score, strike, batting and bowling as on the server. What `updateScore` does after the adapter (innings break, result) is not in it.

**Step 2, the queue.** One item: `{ id, matchId, seq, kind, body, createdAt }`, `kind` one of `ball`, `undo`, `bowler`, `openers`, `end-innings`, `start-innings`.

- `id` is new for **every tap** and is sent as `clientBallId` (undo: `clientActionId`). Do not use `clientIdForTap` here: it repeats an id after a failed send, and two dot balls without net would become one.
- Save to IndexedDB first, then change the screen. Call `navigator.storage.persist()` once. Keep the last match from the server too, so the page opens without net.

**Step 3, the sending.** One at a time, in order.

| Answer | Do |
|---|---|
| 200, also with `duplicate: true` | remove it; the server's match is the truth; play the waiting balls on top of it for the screen |
| No net, timeout, 5xx, 429, 409 `SCORING_IN_PROGRESS` | keep it; try again after 2, 4, 8 … 30 seconds |
| 401 | stop, keep everything, ask for login. `services/api.js:26` clears the login on a 401; it must not clear the queue |
| 409 `SCORING_ON_OTHER_DEVICE` | stop; "Change scorer" |
| any other 4xx | stop; red bar with the ball and the reason; the rest stays safe |

At most 12 requests a second (`matchRoutes.js:132`); sending one by one with a small wait is enough.

- Undo with the last ball still waiting: drop it and work the screen out again. Being sent right now: wait for the answer. Already sent: queue an `undo`.
- A live update from the socket must not wipe waiting balls: play them on top of it.
- Logout with balls waiting: stop and explain (`store/slices/authSlice.js` `clearAuth`, `App.jsx` `handleLogout`).
- `sw.js` stays as it is: API requests are network only, on purpose. Editing an old ball, reset, setup and toss need net: say so on the screen.

**Tests** (`docs/product/08-TEST-PLAN.md` §2): 20 balls without net, page reload, net back → exactly 20 on the server in order; two equal dot balls → two; a 4xx in the middle → stops, the rest safe; 401 → safe, goes on after login; a second device → stopped; undo in each of the three cases; end innings without net.

### Done when

- [ ] The tests above failed, then pass; the Brief 2 list passes; flag off → nothing changed.
- [ ] `docker compose build` for the User app. If Docker is off: "verify nahi hua".
- [ ] Chrome with "Offline" on: 20 balls, reload, back online.
- [ ] "verify nahi hua": a real phone, a restart of the phone, a weak net on a ground.

**PR title:** `feat(scoring): score without internet, behind a flag`

---

## Brief 8: T6.1, children's privacy

**Goal.** Nobody without permission sees a child's photo, phone, address, birth date or social links. Schools need this first. Two parts, and **part 2 waits for Abid's yes** (decision 2).

### Part 1: the design (`docs/minors-privacy`, no code)

Write `docs/product/11-MINORS-PRIVACY.md`, in simple Roman Urdu, two pages at most:

1. **Who is a child.** Rule: age from `birthInfo.date` when it is there, else `ageGroup`. TRD §9 says U-10 to U-17. Ask Abid about U-19 and players with neither (most are `Open` with no birth date).
2. **What the public sees.** TRD §9: name, team, score. Ask Abid: full name or "Ali K."?
3. **Every place player data goes out.** Start from this list and check it with a search; it is what was found on 24 Dec, not a promise that it is complete:

| Place | Today |
|---|---|
| `utils/publicProjection.js`: `PLAYER_PUBLIC_FIELDS`, `PLAYER_ROSTER_FIELDS` | photo, age, address, location, social links, gallery and videos (own flags), relations, team history |
| `controllers/playerController.js`, `teamsController.js`, `services/rankingService.js` | use that projection, so one fix covers them |
| `controllers/eventController.js:124,136,369`, `TournamentController.js:933`, `orgTeamsController.js:103,287,413,446`, `rankingsController.js:197`, `services/tournamentStats.js:948-965` | pick `imageUrl` themselves; **not covered** |
| `controllers/shareController.js` `/share/player/:id` | name and photo in the WhatsApp card |
| Match, scorecard, commentary, analytics, socket events | mostly names; check |
| `/uploads/...` | a photo's link works for anyone who has it, even when no page shows it |
| Gallery, community posts, search, club page | check each |

4. **Who still sees it.** `canViewPlayerPrivate`: the creator, the club's managers, platform admins.
5. **Guardian's permission.** What is stored (who said yes, when, for what, who wrote it down), who may record it, how it is taken back.
6. **Ads and share cards.** Player pages have no ads and no sitemap entry already (#182). A child gets no share card.
7. **Old players.** How they are marked. No script on the live data without a backup and Abid's yes.

Stop there and send Abid the questions. **PR title:** `docs(privacy): design for children's privacy`

### Part 2: the code (`feat/minors-privacy`, after the yes)

1. One function, `isMinor(player, today)`, in `Backend/src/utils/minors.js`, tested on a birthday, the day before it, and no date.
2. One place that hides fields, `publicProjection.js`. Move every row of the table onto it; do not hide things separately in each controller.
3. The projection needs `birthInfo.date` and `ageGroup` to decide. Select them, decide, and never send the date.
4. The guardian's record on the Player model, behind the same permission as editing the player.
5. Photos in the apps: initials when there is no photo. Check that no page breaks.
6. Leave cricket figures alone: runs, wickets and rankings stay.

**The test that matters**, `Backend/test/minorsPrivacy.test.js`: make a child with every private field filled with a marker word, call **every** public route of the table without login, and fail if the marker appears anywhere in the answer. Then as the club's manager: it is there. The same for an adult: unchanged.

### Done when

- [ ] Part 1: the page is merged and Abid has answered.
- [ ] Part 2: the marker test covers every row of the table; `publicProjection playerStats tournamentHub tournamentAwards tournamentImpact` pass; both frontends pass.
- [ ] Old players on the live site: "verify nahi hua" until Abid runs it with a backup.

**PR title:** `feat(privacy): hide children's details from the public`

---

## Brief 9: T4.5, remove the old match setup

**Do not start** until Briefs 5 and 6 are live and one whole tournament was played on them (decision 3). If you are not sure, ask Abid.

**Goal.** One way to set up a match. Today there are two old ones.

| Old part | Still used by | Needs first |
|---|---|---|
| `MatchSetup` in `OrgMatches.jsx:132` | `OrgMatches.jsx:1528` (also the visiting club's "Set our XI"), `OrgSeriesDetail.jsx:448`, `OrgTournamentDetail.jsx:1031` | each opens `/match/new?org=…&match=…` (Brief 6) |
| `MatchSetupWizard.jsx` | `ManageScore.jsx` 265, 443, 500, in **User and Admin** | see below |

**Three traps in the wizard**

1. Step 4 also picks the openers and bowler of the **second innings** and of a match whose setup is done. That step stays: move it to `Frontend/Shared/scoring/components/ScoreManagement/OpenersStep.jsx` with its tests, before anything is deleted.
2. **Admin** has no `/match/new`. Its XI, toss, format and playing conditions exist only in the wizard. Ask Abid: does Admin still need them? If yes, the wizard stays for Admin and only the User side is removed.
3. The reserve roles (12th Man, Super Sub), captain, vice-captain and wicket-keeper must be in Brief 6's "More options".

### Steps

1. List every use again: `git grep -nE "MatchSetupWizard|MatchSetup\b" -- Frontend`. The table is from 24 Dec.
2. A test for each entry point first: club matches, series, tournament, away club, second-innings openers.
3. Move them one at a time, one commit each, tests green after each.
4. Remove `MatchSetup` and, if trap 2 allows, the wizard; then the helpers only they used. Remove the `quickMatch` flag and the old form it guarded. Keep `ScorerAssignmentPanel`, and `MatchForm` if series or editing still use it.
5. Old tests (`Admin: MatchSetupWizard`; `User: OrgMatchAway`, `OrgMatchReserveRoles`, `ScoringResetVisibility`, `ScorerOpeners`): move what they check to the new screens. Do not delete a check without saying so.
6. Update the help text that names the old buttons (`helpTopics.js`).

### Done when

- [ ] `git grep` finds no use of what was removed; both frontends: tests, lint, build.
- [ ] By hand on a local throwaway database: a friendly, a tournament and a series fixture, an away match, and the second innings, each from start to first ball.
- [ ] The report says how to go back: revert this one PR; no data was changed.

**PR title:** `chore(matches): remove the old match setup`

---

## Is ke baad

In ka brief abhi nahi likha. Upar ke kaam khatam hon to mangwa lein. Tafseel: `docs/product/05-IMPLEMENTATION-PLAN.md`.

| Kaam | Kya | Pehle kya chahiye |
|---|---|---|
| T3.6 | Mashq wala match, awaaz, vibration, screen band na ho | Brief 4 |
| T4.1 | Club sirf 2 fields se bane | Kuch nahi |
| T5.1 | Match ka share card | Brief 8 ka design (bachon ka card nahi) |
| T5.3 | Madad ki tasveerein aur Urdu awaaz | Tasveerein aur awaaz Abid dein |
| T5.4 | Scorer ko QR ya link se bulana | Kuch nahi |
| T5.5 | Phone number se login | Abid ka faisla F3 |
| T5.6 | Email notifications | Email ki live jaanch (T0.9) |
| T5.7, T5.8 | Badges, gallery | T5.1; gallery se pehle bug B25 |
| T6.2 - T6.5 | Har idara, branches ka dashboard, tournament mein team ki darkhwast | T6.3 ke liye faisla F8 |
| T8.5 | Rankings level ke hisaab se | Kuch nahi |

**Sirf Abid kar sakte hain:** PR kholna aur merge karna, VPS dobara chalu karna, deploy ([DEPLOY-CHECKLIST.md](DEPLOY-CHECKLIST.md)), live data ki safai (T0.6), backup bahar rakh kar wapas laane ki mashq aur email ki jaanch (T0.9), asal phone aur logon ke saath jaanch.
