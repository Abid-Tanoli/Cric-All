# Handoff: agli baar kisi bhi PC se kya karna hai

Tareekh: 11 Dec 2026 (Friday). Office PC se likha, 12-13 Dec ke weekend ke liye. Ghar ke PC par Claude ke paas office PC ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `e1e6be8`** (#151). 8 Dec ke baad yeh sab merge hua, **koi deploy nahi hua**:
  - #142: design plan (`docs/brand/07-DESIGN-ARCHITECTURE.md`) aur 23 purani files ki safai.
  - Design D0 #143 (shared patterns, ratchet test), D1 #145 (list pages), D2 #147 (team, club, player, tournament pages), D3 #149 (match page, Home), D4 #150 (Admin aur forms, template E).
  - #144: sign-up par doosra club nahi banta.
  - #146: scoring innings ki tarteeb mein (409 `INNINGS_NOT_STARTED`).
  - #148: club vs club fixture visiting club ko dikhta hai; woh apni XI set karta hai; scoring host ke paas.
  - #151: doosre CricAll club ki asli team se match ki request; us club ka owner/admin accept ya decline karta hai.
- **Push ho chuka, PR abhi nahi khula:** `feat/design-d5` (`64ad366`), design D5 SEO: har match, team, club, tournament aur player link ka apna title, description aur tasveer (WhatsApp/Facebook preview). PR number **#152** hoga (CHANGELOG mein #152 likha hai, is liye pehle yahi PR kholein). Deploy ke baad VPS par ek baar nginx ka kaam: [vps-deploy-runbook.md](../vps-deploy-runbook.md) §11.
- **Yeh handoff:** branch `docs/handoff-11-dec`, PR **#153**.
- **VPS par abhi `225036a`** (8 Dec, build `20261208.1010`). Yahi agle deploy ka **rollback point** hai.
- Agla deploy teeno services ka hai: `backend`, `user-frontend`, `admin-frontend`. `.env` ya migration ki zaroorat nahi (`SEO_SHELL_URL` khali chhorein, Docker mein default chalta hai).

## 2. Kisi bhi PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `e1e6be8` (ya naya) aana chahiye. Local test ke liye `Backend`, `Frontend/User` aur `Frontend/Admin` teeno mein `npm ci` karein (D0-D4 ke baad naye packages hain).

- Backend tests: `npm test`, ya ek file `npm run test:one -- test/<file>`. Yeh `isolateTestEnv` lagate hain, is liye `Backend/.env` ka asli database kabhi istemal nahi hota. Bare `node --test` na chalayein. MongoMemoryServer wale tests ko alag mongod nahi chahiye; baaqi ko chalta API + MongoDB chahiye (`.github/workflows/ci.yml` jaisa, `npm run start:test`).
- Frontend: `npm test` (vitest), `npm run build`, `npm run lint`.
- PR par CI (Backend, Frontend User, Frontend Admin) aakhri jaanch hai.
- PR Abid khud kholte hain: Claude compare link, title aur body deta hai.

Repo root ki do untracked files, `player-name-cleanup*.csv`, ko na commit karein na delete. Un mein khilariyon ke naam hain.

## 3. Weekend ka plan

**Saturday 12 Dec**
1. GitHub par PR kholein: pehle D5 (#152), phir yeh handoff (#153). Links aur text neeche §4.1 mein. CI hara ho to merge.
2. Deploy (Saturday hi, Sunday ko deploy nahi): **Prompt 2**. Is mein nginx ka ek baar wala kaam aur live jaanch bhi hai.
3. Phone par jaanch: §5.

**Sunday 13 Dec** (deploy nahi, sirf code; PR push ho kar agle deploy mein jayenge)
- Pehle **Prompt 3** (tournament mein doosre club ki team: request, phir accept).
- Waqt ho to **Prompt 5** (scoring ke chhote bugs) ya **Prompt 4** (ek team wala club tournament banaye; Prompt 3 ke baad).
- **Prompt 6** (ads, D6) aur **Prompt 7** (forms aur chhote UI bugs) baad mein bhi ho sakte hain.

Har nayi Claude chat mein pehle **Prompt 0** paste karein, phir kaam wala prompt.

## 4. Prompts

### 4.1 PR jo aap khud kholenge (Claude ki zaroorat nahi)

**D5 (#152):** https://github.com/Abid-Tanoli/Cric-All/compare/master...feat/design-d5?expand=1

Title:
```
feat(seo): own title, description and picture for public page links (D5)
```
Body:
```
## What
Match, team, club, tournament and player links now carry their own title, description and picture in the HTML the server sends, so WhatsApp, Facebook and search results stop showing the home page's title and picture.

- Backend: `GET /api/seo/page?path=` returns the User app's `app.html` (read fresh from the user-frontend container, so a deploy never serves old script names) with the page's title, description, picture, canonical link, og/twitter tags, JSON-LD (`SportsEvent`, `SportsTeam`, `SportsOrganization`, `BreadcrumbList`) and crawler fallback text. `GET /api/seo/meta?path=` gives the same values as JSON.
- Same HTML for every visitor. Private teams and clubs, draft scorecards, unaccepted match requests and fixture names get the plain page. Players: name and public team only, no photo, no Person block.
- User app: after an in-app navigation the tab title, share menu and JSON-LD follow the page; Home has `WebSite` JSON-LD.

## Deploy
Rebuild `backend` and `user-frontend`. No `.env` change. Then the one-time host nginx block in `docs/vps-deploy-runbook.md` section 11. Without it the site works as before.

## Checks
Backend SEO tests and sitemap tests, User full suite plus new tests, build, lint, the real built app.html (all 13 tags swap), and a browser check of a fresh visit and in-app navigation on all five page types.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

**Handoff (#153):** https://github.com/Abid-Tanoli/Cric-All/compare/master...docs/handoff-11-dec?expand=1

Title:
```
docs: handoff and prompts for the 12-13 Dec weekend
```
Body:
```
## What
`docs/product/HANDOFF.md` rewritten for the weekend: state after #142-#151 and D5, the Saturday deploy with the one-time nginx step, ready prompts for the next tasks, and what to clean up on the office PC.

Docs only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### Prompt 0: har nayi chat mein pehle

```
You are helping me (Abid) on CricAll, a grassroots cricket platform for Pakistani clubs, schools, colleges, universities, companies and foundations. Repo: github.com/Abid-Tanoli/Cric-All (public). Live: https://cricall.online, API https://api.cricall.online, Admin https://admin.cricall.online. Backend: Node/Express + MongoDB (Backend/). Apps: React + Vite User (Frontend/User) and Admin (Frontend/Admin), shared UI in Frontend/Shared. Production: Docker Compose on a VPS.

Before anything: git checkout master, git pull origin master, then read docs/product/HANDOFF.md. For any UI work also read .claude/skills/cricall-design-system/SKILL.md and docs/brand/07-DESIGN-ARCHITECTURE.md. Check this PC first: node, npm, git, gh, Docker. Run npm ci in Backend, Frontend/User and Frontend/Admin before tests.

Rules:
1. Reply to me in Roman Urdu. Code, commits and UI text in English.
2. The app is English at an international standard. Urdu only as helper text in forms (help line, confirmations, errors). No language switch, no RTL pages.
3. No emojis in the UI: use <Icon name> from Frontend/Shared/ui/icons.jsx (Lucide).
4. Design: colours from Frontend/Shared/styles/tokens.css, kit in Frontend/Shared/ui/shadcn, patterns in Frontend/Shared/ui/patterns (PageHeader, EntityHeader, EntityCard, MatchRow, StatGrid, DetailTabs, DetailLayout, FormPage, Callout, EmptyState). No big stacks of pill chips for filters: use the slim filter row. Night Ink band only on the Home hero and the match score band. Text at least 14px, contrast 4.5:1, check 360, 768 and 1280 px in light and dark.
5. Design ratchet: Frontend/User/scripts/designCounts.mjs and src/test/designGuard.test.js. Counts may only go down; when they drop, run node scripts/designCounts.mjs --write in Frontend/User.
6. One branch and one git worktree per task, cut from fresh origin/master. Never commit on master. Never force-push master.
7. Ask me before every push, merge, deploy, VPS command and live-data change. Show the exact command first and wait for my yes.
8. I open every PR myself. After a push give me the compare link https://github.com/Abid-Tanoli/Cric-All/compare/master...<branch>?expand=1, a title and a body ready to paste. The next PR number is the highest in git ls-remote origin 'refs/pull/*/head' plus 1.
9. Every PR adds one line to CHANGELOG.md under ## [Unreleased], in the right group, linking that PR number.
10. Backend tests: npm test or npm run test:one -- test/<file>. Never bare node --test, never the real database in Backend/.env. Frontend: npm test, npm run build, npm run lint. CI on the PR is the final check.
11. The database choice (MongoDB or Supabase) is not decided: no database migration work.
12. Never commit or delete the untracked player-name-cleanup*.csv files in the repo root. Never put a password or secret in chat, a command line or a commit.
13. Deploy: never on a Sunday or a match day; backup first, as in docs/vps-deploy-runbook.md "Routine deploy"; give me one command at a time.
14. Before fixing a reported bug, reproduce it on current master. Show me your plan for anything bigger than a small fix and wait for my yes.

Reply "Tayyar" when you have read HANDOFF.md, then wait for the task.
```

### Prompt 2: Saturday deploy + link previews

```
Today is Saturday. Help me deploy master to the VPS and switch on link previews (design D5).

Facts: the VPS checkout (~/cric-all, deploy user abid, compose profile local-mongo, host ports backend 5050, user 3300, admin 3301) is at 225036a, live build 20261208.1010. Since then these are merged: #142 to #152 (design D0-D5, sign-up fix #144, innings guard #146, opponent club access #148, cross-club match request #151). All three services changed: backend, user-frontend, admin-frontend. No .env change and no migration.

1. Check that #152 (feat/design-d5) is merged and that CI is green on the newest master commit (public API: https://api.github.com/repos/Abid-Tanoli/Cric-All/commits/master/check-runs). Stop if not.
2. Walk me through "Routine deploy" in docs/vps-deploy-runbook.md, one command at a time. I run each one and paste you the output. Do not continue without the "Backup written" line. Note the rollback commit (should be 225036a). Step 7 is: docker compose --profile local-mongo up -d --build backend user-frontend admin-frontend
3. Check: https://api.cricall.online/api/health has dbConnected true; the build stamp on cricall.online and admin.cricall.online is new; docker compose logs backend has no errors.
4. Then section 11 of the runbook (nginx, one time): back up the nginx file first, add the two location blocks, nginx -t, reload only if the test passes. Check with curl that a team page title is "<Team> – Cricket Team | CricAll" and the home page title is unchanged. Tell me how to test one match link in the Facebook Sharing Debugger.
5. Live check of the new work (use a browser if you have one, otherwise give me a short list to check on my phone): sign-up as a club makes one club only; club vs club match request, accept and decline; the visiting club sets its own XI; list, detail, match, Home and Admin pages at 360, 768 and 1280 in light and dark; no page error in the console.
6. If anything is broken: the rollback in the runbook (git checkout 225036a, rebuild the same services), and undo the nginx block from its backup.
7. After a good deploy, make branch docs/deploy-12-dec from origin/master: move the CHANGELOG [Unreleased] lines into a new "## 2026-12-12" section, update docs/product/HANDOFF.md section 1 (VPS commit, build stamp, new rollback point) and the "Live jaanch baqi" rows in docs/product/05-IMPLEMENTATION-PLAN.md. Ask before pushing, then give me the PR link, title and body.
```

### Prompt 3: tournament mein doosre club ki team (request, phir accept)

```
Task: QA gap #6 from 8 Dec. A tournament host can add any other club's team to their tournament without that club agreeing.

Use the same rule I chose for standalone matches in PR #151 ("request, phir accept"): read that PR first (git show 53e9788, or the PR on GitHub). There: Match.opponentRequest { organization, team, status pending/accepted/declined, requestedBy/At, respondedBy/At }; GET /api/organizations/:id/opponent-teams (public, non-guest teams of active clubs, 2+ letters to search); POST /api/organizations/:id/matches/:matchId/respond { decision }; pending and declined requests are hidden from public lists, pages and the sitemap; at most 5 pending requests from one host to one club (429); a best-effort email to the asked club's owners and admins; the host sees a decline.

For tournaments: adding a team that belongs to another organization becomes a request. That club's owner or admin accepts or declines it from their club pages. Until accepted, the team is not in the fixtures, the points table or any public page of the tournament. The host's own teams and guest teams work as today.

Steps: reproduce the gap on current master (Backend/src/controllers/TournamentController.js and the tournament team screens), then show me a plan (model fields, endpoints, guards, screens, emails) and wait for my yes. Then build it on branch fix/tournament-team-consent with tests: backend (tenant guards and the crossTenant suite too), User and Admin vitest, build, and a browser check with two seeded clubs at 360 and 1280. CHANGELOG line, then ask before pushing.
```

### Prompt 4: ek team wala club bhi tournament banaye

```
Task: QA gap #3 from 8 Dec. Creating a tournament needs 2-3 of the club's own teams (Backend/src/controllers/TournamentController.js, the "needs at least N teams" check), so a club with one team has to invent a second XI first.

Goal: a club can start a tournament with its own team(s) and fill it with other clubs' teams (through the request flow from the tournament-consent task, if merged) or guest teams. The minimum team count should apply where it really matters (making fixtures or starting the tournament), not at creation. Check every org type (club, school, college, university, company, foundation), not only clubs.

Reproduce on current master, show me the plan and wait for my yes. Branch fix/tournament-one-team. Tests, build, browser check at 360 and 1280. CHANGELOG line, ask before pushing.
```

### Prompt 5: scoring ke chhote bugs

```
Task: small scoring bugs found on 8 Dec. Scoring is the core of CricAll, so for each one write a failing test first.

a. A fast tap while the previous ball is still saving records a Dot instead of the run that was tapped.
b. A no-ball is not counted as a ball faced by the batter (a wide is not a ball faced; a no-ball is).
c. "How out" on the scorecard lacks the fielder and the bowler (for example "c Fielder b Bowler").
d. The over shown for a fall of wicket is off by one ball.
e. The team card shows overs "(1)" for 1.4 overs (Frontend/User/src/components/TeamOverviewCards.jsx, the overs label).
f. A scorer without setup rights who opens a live match that has openers but no bowler sees an empty step 4 in the setup wizard.
g. The e2e check "scoring alone does not settle the match" fails on master because since 24 Nov (0e5c6b1) the last ball settles the match. Update the check to today's rule.

First reproduce each on current master and tell me which are real. I will pick the order. Group related fixes in small PRs (scoring pad, scorecard text, the old e2e check). Backend and Admin tests, User tests, build, CHANGELOG line per PR, ask before each push.
```

### Prompt 6: ads (design D6)

```
Task: design phase D6, ads. Read docs/brand/07-DESIGN-ARCHITECTURE.md sections 7, 9 (D6 row) and 11 (decisions 2 and 3).

Ads stay OFF on the live site (VITE_ADS_ENABLED=false) until AdSense approves the site and I say so. This task builds everything with ads off.

- A new AdSlot that keeps its space before the ad loads (min-height 250 for 300x250, 90 for 728x90, 600 for 300x600), shows a light "Advertisement" box (14px, muted) when no ad comes (CLS 0), keeps 24-32px from any button or link (no 100px margin), and loads the AdSense script only when the first slot comes near the screen (IntersectionObserver).
- Zones: Z1 on list pages after the 6th row, then about every 1,500px; Z2 on detail pages after the stat tiles; Z3 and Z5 already have a place since D3; Z4 one sticky 300x600 unit in the right rail at 1280+ (DetailLayout), with a new VITE_ADSENSE_SLOT_RAIL.
- placements.js per decision 3: phone at most 3 (1 on a short page), tablet and desktop at most 2 in content plus the rail, owner pages 1; forms, scoring, auth, empty, error and 404 pages 0. Never a top banner, anchor, vignette or popup.
- A local test mode that shows the boxes.

Show me the plan first and wait for my yes. Branch feat/design-d6. Checks: tests, build, 360/768/1280 light and dark, Lighthouse mobile CLS below 0.1 in test mode. CHANGELOG line, ask before pushing.
```

### Prompt 7: forms aur chhote UI bugs (D4 ka baaqi)

```
Task: leftovers from design D4 and small UI bugs. Make small PRs and ask me which to do first.

1. OrgSettings, Account and the player form onto template E (FormPage, FormSection, FormActions in Frontend/Shared/ui/patterns), like CreateOrganization.
2. Admin team form calls /api/organizations/roots?category=undefined and the API answers 500 (Frontend/Admin/src/components/admin/teams/TeamForm.jsx). Do not call it without a category, and make the API answer 400 for a bad category instead of 500.
3. Frontend/User/src/pages/organization/OrgMembers.jsx shows broken characters on the Add member button while busy instead of "Adding…" (file encoding).
4. SimpleOrgDashboard and OrgHome still use the old ui-button and ui-card classes: move them to the kit Button and Card (one test looks for ui-button; update it).
5. Admin ESLint flat config has no files key, so no .jsx file is linted. Fix the config, then list the new errors before fixing them.
6. Frontend/Admin/src/pages/TeamProfile.jsx is not imported anywhere. Ask me before deleting it.
7. Later: 253 hand-made <button> elements in Admin pages to the kit Button (ratchet rawButtonInPages).

Tests, build, lint, browser check at 360 and 1280, ratchet counts, CHANGELOG line per PR, ask before each push.
```

## 5. Sirf aap ke kaam
- **Deploy ke baad phone par** (cache saaf kar ke): naye pages 360 par; pehle se khule tab mein "A new version is ready" banner; Admin mein sign in kar ke sidebar aur scoring mein neeche chipki Wicket/Submit patti; dhoop mein sasta Android (peele button par Night Ink text).
- Ek match link Facebook Sharing Debugger mein ("Scrape Again"); WhatsApp par ek naya link bhej kar preview dekhein.
- **5 users ke saath test:** [brand/06-USER-TEST-KIT.md](../brand/06-USER-TEST-KIT.md).
- Google Search Console aur Bing Webmaster Tools mein dono sitemaps submit karein (robots.txt mein likhe hain).
- AdSense ki approval dekhein. Ads sirf approval aur aap ke faisle ke baad on honge (Prompt 6).
- **Faisle baqi:** player pages sitemap mein hon ya nahi (T5.2); madad ka WhatsApp number (PRD F4); database MongoDB ya Supabase (faisla baqi).
- Pehle wali list: 8 clubs ka handover ([launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md), password sirf phone par); social accounts ([launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md)); T0.6 data safai (24 rows, pehle naya backup aur dobara haan); T0.9 (off-site backup ka restore test, SMTP, credentials).
- Purane live users ke paas sign-up wali ghalti (#144 se pehle) se dohre club ho sakte hain: safai backup aur aap ki haan ke baad.

## 6. Baqi code ka kaam (plan 05)
- 28 Nov se 12 Dec tak ke deploy wale tasks ki live jaanch (plan mein "Live jaanch baqi"); jaanch ke baad row [COMPLETED.md](COMPLETED.md) mein.
- T6.3 ka Event/Incubation hissa; T8.5 rankings level ke hisaab se; T1.8 socket scoring rooms ka faisla.
- Footer mein social links (URLs milne par).
- Purana legacy `Series.jsx` (jab `/series/:id` Series, Event ya Match ho) aur `simpleUi` flag ke peeche purana `Home.jsx`: hatane se pehle poochhna.

## 7. Branches aur office PC ki safai
**GitHub par** (merge ke baad, aap ki haan se hataein): `fix/cross-club-match`, `fix/innings-guard`, `fix/opponent-club-access`, `fix/signup-org-type` (sab merge ho chuki), aur merge ke baad `feat/design-d5`, `docs/handoff-11-dec`.

**Rakhein (sirf reference):**
- `fix/match-setup-squad` (`8a3fa36`): Oct ki adhoori tabdeeliyan, backup.
- `feat/club-page-squad-media` aur `backup/club-page-wip` (`0ece069`): purana club page; D2 (#147) ne is ki jagah le li. `backup/club-page-wip` mein office worktree ki 6 bina-commit files bhi hain. Dono baad mein hataye ja sakte hain (poochh kar).

**Office PC par (Monday, poochh kar):**
- Worktrees `.worktrees/club-page` (bina-commit files ab `backup/club-page-wip` mein), `.worktrees/design-system` (chhor di gayi, push nahi hui), `.worktrees/design-d5` aur `.worktrees/handoff-11-dec` (merge ke baad).
- Teen purane git stash (Oct-Nov, un ki jagah naya kaam aa chuka).
- Main checkout mein untracked `.claude/launch.json` (sirf local preview ki settings).
