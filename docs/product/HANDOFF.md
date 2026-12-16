# Handoff: agli baar kisi bhi PC se kya karna hai

Tareekh: 15 Dec 2026 (Tuesday), 16 Dec ko #158, #160 aur #161 ke merge tak update. Office PC se likha. Ghar ke PC par Claude ke paas office PC ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `ce60039`** (#161). Design plan ke saare marhale (D0-D6) merge ho chuke. 8 Dec ke baad yeh sab merge hua, **koi deploy nahi hua** (VPS band hai):
  - #142: design plan (`docs/brand/07-DESIGN-ARCHITECTURE.md`) aur 23 purani files ki safai.
  - Design: D0 #143 (shared patterns, ratchet test), D1 #145 (list pages), D2 #147 (team, club, player, tournament pages), D3 #149 (match page, Home), D4 #150 (Admin aur forms, template E), D5 #152 (har public link ka apna title, description aur tasveer), D6 #154 (ads ki jagah, ads band), #155 (D6 ki CHANGELOG line ka link).
  - #156: player, team aur club page load hote waqt nahi hilte (CLS 0).
  - #144: sign-up par doosra club nahi banta.
  - #146: scoring innings ki tarteeb mein (409 `INNINGS_NOT_STARTED`).
  - #148: club vs club fixture visiting club ko dikhta hai; woh apni XI set karta hai; scoring host ke paas.
  - #151: doosre CricAll club ki asli team se match ki request; us club ka owner/admin accept ya decline karta hai.
  - #153: tournament mein doosre club ki team sirf us club ke accept karne par aati hai (invite, phir accept).
  - #157: ek team wala club bhi tournament bana sakta hai; kam se kam teams ki shart fixtures banate waqt lagti hai.
  - #158: scoring ke chhote bugs (tez tap par Dot, no-ball ball faced, FoW over, "c Fielder b Bowler", card par 1.4 overs, pehle over ki ball edit).
  - #160: crease par khade batters jinhon ne abhi ball nahi kheli, scorecard aur Live tab par "not out 0 (0)" dikhte hain, "Did not bat" mein nahi.
  - #161: wicket ke baad partnership sahi jori ke neeche; wicket wali ball usi stand mein ginti hai jo woh khatam karti hai.
- **Khule code PR (16 Dec):** #162 (player ke head-to-head average mein ghalat nishan), aur D4 ke baaqi kaam ke PR (pehla `fix/org-members-adding-text`, "Adding…" text).
- **Kaam chal raha hai:** D4 ka baaqi (Prompt 7), office PC par alag Claude session mein.
- **VPS par abhi `225036a`** (8 Dec, build `20261208.1010`). Yahi agle deploy ka **rollback point** hai.
- Agla deploy teeno services ka hai: `backend`, `user-frontend`, `admin-frontend`. Koi migration nahi. `.env` mein kuch zaroori nahi: naye naam `SEO_SHELL_URL` aur `VITE_ADSENSE_SLOT_RAIL` khali chhorein, aur `VITE_ADS_ENABLED` `false` hi rahe. Deploy ke baad nginx ka ek baar ka kaam: [vps-deploy-runbook.md](../vps-deploy-runbook.md) §11 (D5 link previews).

## 2. Kisi bhi PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `ce60039` (ya naya) aana chahiye. Local test ke liye `Backend`, `Frontend/User` aur `Frontend/Admin` teeno mein `npm ci` karein (D0-D6 ke baad naye packages hain).

- Backend tests: `npm test`, ya ek file `npm run test:one -- test/<file>`. Yeh `isolateTestEnv` lagate hain, is liye `Backend/.env` ka asli database kabhi istemal nahi hota. Bare `node --test` na chalayein. MongoMemoryServer wale tests ko alag mongod nahi chahiye; baaqi ko chalta API + MongoDB chahiye (`.github/workflows/ci.yml` jaisa, `npm run start:test`).
- Frontend: `npm test` (vitest), `npm run build`, `npm run lint`.
- PR par CI (Backend, Frontend User, Frontend Admin) aakhri jaanch hai.
- PR Abid khud kholte hain: Claude compare link, title aur body deta hai.

Repo root ki untracked files `player-name-cleanup*.csv` (agar is PC par hon) na commit karein na delete. Un mein khilariyon ke naam hain.

## 3. Aage ka plan
1. **VPS on hone par deploy:** **Prompt 2**. Kabhi Sunday ya match ke din nahi.
2. Deploy ke baad phone par jaanch: §5.
3. Server band rehne tak code: **Prompt 7** (D4 ka baaqi, chal raha hai), phir **Prompt 8** (design ratchet neeche).
4. AdSense approve ho jaye aur aap faisla kar lein: **Prompt 6** (ads on).

Har nayi Claude chat mein pehle **Prompt 0** paste karein, phir kaam wala prompt.

**Ho chuke prompts** (11 Dec handoff se): Prompt 3 tournament consent (#153), Prompt 4 ek team wala tournament (#157), Prompt 5 scoring bugs (#158), Prompt 6 ads ki jagah D6 (#154).

## 4. Prompts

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
6. Ads: import AdSlot only from components/ads/AdSlot; where a unit may go is decided by components/ads/placements.js. Ads stay off on the live site (VITE_ADS_ENABLED=false) until I say so.
7. One branch and one git worktree per task, cut from fresh origin/master. Never commit on master. Never force-push master.
8. Ask me before every push, merge, deploy, VPS command and live-data change. Show the exact command first and wait for my yes.
9. I open every PR myself. After a push give me the compare link https://github.com/Abid-Tanoli/Cric-All/compare/master...<branch>?expand=1, a title and a body ready to paste. The next PR number is the highest in git ls-remote origin 'refs/pull/*/head' plus 1.
10. Every PR adds one line to CHANGELOG.md under ## [Unreleased], in the right group, linking that PR number.
11. Backend tests: npm test or npm run test:one -- test/<file>. Never bare node --test, never the real database in Backend/.env. Frontend: npm test, npm run build, npm run lint. CI on the PR is the final check.
12. The database choice (MongoDB or Supabase) is not decided: no database migration work.
13. Never commit or delete the untracked player-name-cleanup*.csv files in the repo root. Never put a password or secret in chat, a command line or a commit.
14. Deploy: never on a Sunday or a match day; backup first, as in docs/vps-deploy-runbook.md "Routine deploy"; give me one command at a time.
15. Before fixing a reported bug, reproduce it on current master. Show me your plan for anything bigger than a small fix and wait for my yes.

Reply "Tayyar" when you have read HANDOFF.md, then wait for the task.
```

### Prompt 2: deploy + link previews

```
Help me deploy master to the VPS and switch on link previews (design D5). Today must not be a Sunday or a match day.

Facts: the VPS checkout (~/cric-all, deploy user abid, compose profile local-mongo, host ports backend 5050, user 3300, admin 3301) is at 225036a, live build 20261208.1010. Since then #142 to #161 are merged (design D0-D6, sign-up fix #144, innings guard #146, opponent club access #148, cross-club match request #151, tournament consent #153, detail page loading fix #156, one-team tournament #157, small scoring bugs #158, batters at the crease #160, partnership after a wicket #161), plus anything merged after 16 Dec: check git log 225036a..origin/master. All three services changed: backend, user-frontend, admin-frontend. No migration. No .env change is needed: leave SEO_SHELL_URL and VITE_ADSENSE_SLOT_RAIL blank and keep VITE_ADS_ENABLED=false.

1. Check that CI is green on the newest master commit (public API: https://api.github.com/repos/Abid-Tanoli/Cric-All/commits/master/check-runs). Stop if not.
2. Walk me through "Routine deploy" in docs/vps-deploy-runbook.md, one command at a time. I run each one and paste you the output. Do not continue without the "Backup written" line. Note the rollback commit (should be 225036a). The rebuild step is: docker compose --profile local-mongo up -d --build backend user-frontend admin-frontend
3. Check: https://api.cricall.online/api/health has dbConnected true; the build stamp on cricall.online and admin.cricall.online is new; docker compose logs backend has no errors.
4. Then section 11 of the runbook (nginx, one time): back up the nginx file first, add the two location blocks, nginx -t, reload only if the test passes. Check with curl that a team page title is "<Team> – Cricket Team | CricAll" and the home page title is unchanged. Tell me how to test one match link in the Facebook Sharing Debugger.
5. Live check of the new work (use a browser if you have one, otherwise give me a short list to check on my phone): sign-up as a club makes one club only; club vs club match request, accept and decline; tournament invite to another club's team, accept and decline; a one-team club starts a tournament; the visiting club sets its own XI; in a test match a no-ball adds a ball faced, a catch reads "c Fielder b Bowler", both batters show from the first ball, and after a wicket the partnerships list the right pairs; list, detail, match, Home and Admin pages at 360, 768 and 1280 in light and dark; no ad boxes anywhere (ads are off); no page error in the console.
6. If anything is broken: the rollback in the runbook (git checkout 225036a, rebuild the same services), and undo the nginx block from its backup.
7. After a good deploy, make branch docs/deploy-<date> from origin/master: move the CHANGELOG [Unreleased] lines into a new "## <date>" section, update docs/product/HANDOFF.md section 1 (VPS commit, build stamp, new rollback point) and the "Live jaanch baqi" rows in docs/product/05-IMPLEMENTATION-PLAN.md. Ask before pushing, then give me the PR link, title and body.
```

### Prompt 6: ads on (sirf AdSense approval aur aap ke faisle ke baad)

```
Task: switch on AdSense on the live site. The ad places were built in design D6 (#154); read docs/brand/07-DESIGN-ARCHITECTURE.md section 7 and the D6 row in section 9.

Before anything, ask me:
- Is the site approved in AdSense?
- Player pages: plan 05 (M7) says no AdSense on scoring and on minors, but D6 puts Z2 and the rail unit on player pages, and school players can be minors. Do I keep ads on player pages, or remove them there (placements.js rule for /players/:id)?

Then:
1. If I chose to remove them: a small PR that takes /players/:id out of the detail rule in Frontend/User/src/components/ads/placements.js, with tests. Ask before pushing.
2. Tell me which display units to create in AdSense (HOME, MATCH, TEAM, LIST and the new RAIL 300x600) and to keep Auto ads (anchor, vignette) OFF.
3. Walk me through setting VITE_ADS_ENABLED=true, VITE_ADSENSE_CLIENT and the five VITE_ADSENSE_SLOT_* values in the VPS root .env, then rebuilding user-frontend only (runbook "Routine deploy", backup first, one command at a time).
4. Check on the live site at 360 and 1280: at most 3 units on a phone page, 2 plus the rail on desktop, none on forms, scoring, sign-in or empty pages, no ad at the top of a page, and Lighthouse mobile CLS below 0.1.
```

### Prompt 7: forms aur chhote UI bugs (D4 ka baaqi, chal raha hai)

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

### Prompt 8: design ratchet neeche (plan §10)

```
Task: bring the design ratchet toward the targets in docs/brand/07-DESIGN-ARCHITECTURE.md section 10. On 15 Dec the counts (Frontend/User/src/test/designGuard.baseline.json) were: shadow 189, bigRadius 133, fontBlack 606, italic 30, gradient 2, nightBand 44, oldColourNames 1799, rawButtonInPages 253. The target is 0 for card shadows, big radii, font-black, italics, gradients and hand-made page buttons.

Run node scripts/designCounts.mjs in Frontend/User and show me which files hold most of each count. Propose small PRs by area (for example Admin modals, scoring screens, organization pages), biggest win first, and wait for my pick. Use the kit and the patterns, never a new one-off style. Each PR: tests in both apps, build, lint, browser check at 360 and 1280 in light and dark, node scripts/designCounts.mjs --write, CHANGELOG line, ask before pushing.

Ask me before deleting the legacy files: Frontend/User/src/pages/Series.jsx (the fallback when /series/:id is a Series, Event or Match) and the old Home.jsx behind the simpleUi flag.
```

## 5. Sirf aap ke kaam
- **Deploy ke baad phone par** (cache saaf kar ke): naye pages 360 par; pehle se khule tab mein "A new version is ready" banner; Admin mein sign in kar ke sidebar aur scoring mein neeche chipki Wicket/Submit patti; dhoop mein sasta Android (peele button par Night Ink text).
- Ek match link Facebook Sharing Debugger mein ("Scrape Again"); WhatsApp par ek naya link bhej kar preview dekhein.
- **5 users ke saath test:** [brand/06-USER-TEST-KIT.md](../brand/06-USER-TEST-KIT.md).
- Google Search Console aur Bing Webmaster Tools mein dono sitemaps submit karein (robots.txt mein likhe hain).
- **AdSense:** approval dekhein. Ads on karne se pehle: RAIL naam ka 300x600 display unit banayein, Auto ads (anchor, vignette) band rakhein, aur player pages ka faisla (Prompt 6).
- **Faisle baqi:** player pages par ads (Prompt 6); player pages sitemap mein hon ya nahi (T5.2); madad ka WhatsApp number (PRD F4); database MongoDB ya Supabase.
- Pehle wali list: 8 clubs ka handover ([launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md), password sirf phone par); social accounts ([launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md)); T0.6 data safai (24 rows, pehle naya backup aur dobara haan); T0.9 (off-site backup ka restore test, SMTP, credentials).
- Purane live users ke paas sign-up wali ghalti (#144 se pehle) se dohre club ho sakte hain: safai backup aur aap ki haan ke baad.

## 6. Baqi code ka kaam
- **Design plan §10 ke paimane abhi poore nahi:** ratchet ke numbers 0 nahi (Prompt 8); Lighthouse phone (Accessibility 95+, SEO 100, Best practices 95+, CLS 0.1 se kam, ads ke saath) aur axe "0 serious" live par deploy ke baad naapne hain; 5 users ka test.
- D4 ka baaqi: Prompt 7 (chal raha hai).
- 28 Nov se ab tak ke deploy wale tasks ki live jaanch (plan 05 mein "Live jaanch baqi"); jaanch ke baad row [COMPLETED.md](COMPLETED.md) mein.
- T6.3 ka Event/Incubation hissa; T8.5 rankings level ke hisaab se; T1.8 socket scoring rooms ka faisla.
- Footer mein social links (URLs milne par).
- Purana `Series.jsx`, `simpleUi` flag ke peeche purana `Home.jsx`, aur `ToastNotifications` ka Night band: hatane se pehle poochhna.

## 7. Branches aur office PC ki safai
**GitHub par (16 Dec):** `master`; yeh handoff `docs/handoff-15-dec`, aur D4 ke baaqi kaam ki branches. 15 Dec tak merge ho chuki branches hata di gayin (design D5/D6 aur sab `fix/*` jo merge hue).
- Merge ho chuki, hatani hain (poochh kar): `fix/scoring-small-bugs` (#158), `fix/scorecard-batters-at-crease` (#160), `fix/partnership-after-wicket` (#161).
- `docs/handoff-11-dec`: is handoff ne us ki jagah le li; yeh PR merge hone ke baad hata di jaye (poochh kar).

**Rakhein (sirf reference):**
- `fix/match-setup-squad` (`8a3fa36`): Oct ki adhoori tabdeeliyan, backup.
- `feat/club-page-squad-media` aur `backup/club-page-wip` (`0ece069`): purana club page; D2 (#147) ne is ki jagah le li. `backup/club-page-wip` mein office worktree ki 6 bina-commit files bhi hain. Dono baad mein hataye ja sakte hain (poochh kar).

**Office PC par (poochh kar):**
- Worktrees `.worktrees/club-page` (bina-commit files ab `backup/club-page-wip` mein), `.worktrees/design-system` (chhor di gayi, push nahi hui), `.worktrees/handoff-11-dec`, `.worktrees/scorecard-crease` (#160 merge ho chuka), aur yeh PR merge hone ke baad `.worktrees/handoff-15-dec`. Hatane se pehle andar ke `node_modules` junctions nikalein.
- Teen purane git stash (Oct-Nov, un ki jagah naya kaam aa chuka).
- Main checkout ka local `master` purana hai (`e1e6be8`): `git pull origin master` se aage karein.
- Main checkout mein untracked `.claude/launch.json` (sirf local preview ki settings).
