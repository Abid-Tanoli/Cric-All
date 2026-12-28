# Handoff: agli baar kisi bhi PC se kya karna hai

Tareekh: 24 Dec 2026 (Thursday), #203 ke merge tak; koi PR khula nahi. Office PC se likha. Ghar ke PC par Claude ke paas office PC ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `6dd49b4`** (#203). Design plan ke saare marhale (D0-D6), D4 ka baaqi kaam, ratchet (Prompt 8) aur lint ki safai merge ho chuke. 8 Dec ke baad yeh sab merge hua, **koi deploy nahi hua** (VPS band hai; 22 Dec se payment ki wajah se):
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
  - Scoring aur match page (16-18 Dec):
    - #165: wicket aur agli ball ke beech koi stand "current" nahi.
    - #168: commentary mein overs 0.1-0.6, aur naya batter crease par.
    - #171: ball edit karne ke baad innings waisi jaise ball usi tarah score hui ho; wicket sirf Undo se, edit 409 `EDIT_WICKET_USE_UNDO` deta hai. Analytics wheel aur Partnerships tab ke stands ek jaise.
    - #173: Analytics wheel ka Total light mode mein nazar aata hai; overs cricket ke tareeqe se.
  - #162: head-to-head average mein asli em dash, ghalat nishan nahi.
  - D4 ka baaqi (Prompt 7):
    - #163: Members screen par "Adding…" sahi.
    - #164: roots API ghalat category par 400; Admin team form bina category ke call nahi karta.
    - #166: club dashboard kit Button aur Card par.
    - #167: Account, My players aur club settings template E par.
    - #169: Admin ka bekaar `TeamProfile.jsx` hataya.
    - #170: Admin lint ab `.jsx` bhi dekhta hai; 14 errors theek.
    - #172: CHANGELOG links.
    - Item 7 (Admin ke hath bane buttons) Abid ne 17 Dec ko **chhor diya**.
  - #174 aur #175: purana, bekaar match view (Commentary, MatchTabs, MatchView, BqScoreboard, InningsDashboard, OverTimeline, PlayingXI, Scoreboard, purana PointsTable page) hataya.
  - 18-21 Dec:
    - #176: 18 Dec ka handoff.
    - #177: ball edit ke baad strike aur maiden sahi.
    - #181: edit ke baad chase ka natija, kam overs wale match ka jeetne wala, super over ka Undo; edit natija nahi badal sakta (409 `EDIT_RESULT_USE_UNDO`).
    - Prompt 8, design ratchet: #178 (purani Home aur Series files), #179 (colour naam), #180 (type aur surfaces).
    - #182: player pages par ads nahi, aur sitemap se bahar (Abid ka 21 Dec ka faisla).
    - #183 (22 Dec, doosra session): ball edit free hit saath le jata hai; Analytics chauke aur chhakke scorecard se ginta hai.
  - 22-23 Dec:
    - #184: mushkil screens par "?" (chhote qadam, ek Urdu line) aur "Ask on WhatsApp". Number code mein nahi: server ki root `.env` mein `VITE_HELP_WHATSAPP`; khali ho to WhatsApp button chhupa rehta hai.
    - #185: match kholte waqt live connection list se pehle aa jaye, tab bhi setup sahi qadam par khulta hai (pehle ghalat qadam, aur live match setup par).
    - #186: 22 Dec ka handoff; do e2e config files aur ek test comment mein bigra hua text theek.
    - #188 (doosra session): sign-up sirf wahi playing roles aur batting/bowling styles leta hai jo player form deta hai; anjaan value par 400.
    - #190 (doosra session): CHANGELOG ki [Unreleased] lines apne PR se linked.
    - Lint ki safai: #187, #189, #191 (User lint 82 se 9, app ka kaam wahi, 13 naye tests), #192 (59 bekaar files, 4,353 lines, hatayin; lint 1), #193 (CI har PR par dono apps ka lint chalata hai), #195 (PlayerForm `useWatch`, User lint 0), #198 (Admin lint 13 se 0, Admin ki had bhi 0). Tafseel §6 mein.
    - #194, #197, #199: 23 Dec ke handoff.
    - #196: sign-up ke player form ke label apne field se jure (screen reader label parhta hai, label par tap se field chunta hai); dono player forms mein ghalti apne field ke saath parhi jaati hai.
  - 23-24 Dec:
    - #200: Admin ke player page par all-rounder ka icon wapas.
    - #201: innings break ke baad Live tab par sahi batters, aur server fielding team ke batter se ball nahi leta; khatam match par "Live" nahi aur dono teams ka score; super over mein batter sirf batting team ke.
    - #202: login aur password reset ki had har visitor ki alag, aur poore waqt tak.
    - #203: scorer (jo manager na ho) bhi dono innings ke batters chun sakta hai.
- **Baqi code ka kaam OpenCode karega:** tarteeb, aap ke faisle aur har kaam ka brief [OPENCODE-HANDOVER.md](../OPENCODE-HANDOVER.md) mein.
- **PR ke intezaar mein (24 Dec):** `fix/innings-break-batters`, `fix/admin-forgot-password-email`, `chore/dependency-security`, `fix/e2e-ball-scenario`, `docs/deploy-checklist`. Kaunsi kis masle ki hai: [06-BUGS-AND-RISKS.md](06-BUGS-AND-RISKS.md) §5 aur §6.
- **VPS par abhi `225036a`** (8 Dec, build `20261208.1010`). Yahi agle deploy ka **rollback point** hai.
- Agla deploy teeno services ka hai: `backend`, `user-frontend`, `admin-frontend`. Koi migration nahi. `.env` mein kuch zaroori nahi: naye naam `SEO_SHELL_URL` aur `VITE_ADSENSE_SLOT_RAIL` khali chhorein, aur `VITE_ADS_ENABLED` `false` hi rahe. Madad ka number (`VITE_HELP_WHATSAPP`) tabhi likhein jab us par WhatsApp chal raha ho: [vps-deploy-runbook.md](../vps-deploy-runbook.md) §12. Deploy se **pehle** nginx ki ek jaanch: [vps-deploy-runbook.md](../vps-deploy-runbook.md) §13 (login ki limit). Deploy ke baad nginx ka ek baar ka kaam: [vps-deploy-runbook.md](../vps-deploy-runbook.md) §11 (D5 link previews).

## 2. Kisi bhi PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `6dd49b4` (ya naya) aana chahiye. Local test ke liye `Backend`, `Frontend/User` aur `Frontend/Admin` teeno mein `npm ci` karein (D0-D6 ke baad naye packages hain).

- Backend tests: `npm test`, ya ek file `npm run test:one -- test/<file>`. Yeh `isolateTestEnv` lagate hain, is liye `Backend/.env` ka asli database kabhi istemal nahi hota. Bare `node --test` na chalayein. MongoMemoryServer wale tests ko alag mongod nahi chahiye; baaqi ko chalta API + MongoDB chahiye (`.github/workflows/ci.yml` jaisa, `npm run start:test`).
- Frontend: `npm test` (vitest), `npm run build`, `npm run lint`.
- PR par CI (Backend, Frontend User, Frontend Admin) aakhri jaanch hai.
- PR Abid khud kholte hain: Claude compare link, title aur body deta hai.

Repo root ki untracked files `player-name-cleanup*.csv` (agar is PC par hon) na commit karein na delete. Un mein khilariyon ke naam hain.

## 3. Aage ka plan
1. **VPS on hone par deploy** (22 Dec: payment ki wajah se band): pehle [DEPLOY-CHECKLIST.md](../DEPLOY-CHECKLIST.md) (env, nginx, tarteeb, rollback, jaanch), phir **Prompt 2**. Kabhi Sunday ya match ke din nahi.
2. Deploy ke baad phone par jaanch: §5.
3. Server band rehne tak: Prompt 8 ke baaqi do sawal (§4) aur database ka faisla (§5). Chhota code ka kaam §6 mein.
4. AdSense approve ho jaye aur aap faisla kar lein: **Prompt 6** (ads on).

Har nayi Claude chat mein pehle **Prompt 0** paste karein, phir kaam wala prompt.

**Ho chuke prompts:** Prompt 3 tournament consent (#153), Prompt 4 ek team wala tournament (#157), Prompt 5 scoring bugs (#158), Prompt 6 ads ki jagah D6 (#154), Prompt 7 D4 ka baaqi (#163, #164, #166, #167, #169, #170; item 7 chhor diya), Prompt 8 design ratchet (#178-#180).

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
11. Backend tests: npm test or npm run test:one -- test/<file>. Never bare node --test, never the real database in Backend/.env. Frontend: npm test, npm run build, npm run lint. CI on the PR (lint, tests, build) is the final check.
12. The database choice (MongoDB or Supabase) is not decided: no database migration work.
13. Never commit or delete the untracked player-name-cleanup*.csv files in the repo root. Never put a password or secret in chat, a command line or a commit.
14. Deploy: never on a Sunday or a match day; backup first, as in docs/vps-deploy-runbook.md "Routine deploy"; give me one command at a time.
15. Before fixing a reported bug, reproduce it on current master. Show me your plan for anything bigger than a small fix and wait for my yes.

Reply "Tayyar" when you have read HANDOFF.md, then wait for the task.
```

### Prompt 2: deploy + link previews

```
Help me deploy master to the VPS and switch on link previews (design D5). Today must not be a Sunday or a match day. First read docs/DEPLOY-CHECKLIST.md: it has the env, nginx, order, rollback and checks for this release, and wins where it differs from this prompt.

Facts: the VPS checkout (~/cric-all, deploy user abid, compose profile local-mongo, host ports backend 5050, user 3300, admin 3301) is at 225036a, live build 20261208.1010. Since then #141 to #202 are merged (design D0-D6 and the D4 leftovers #163-#170, sign-up fix #144, innings guard #146, opponent club access #148, cross-club match request #151, tournament consent #153, detail page loading fix #156, one-team tournament #157, scoring and match page fixes #158, #160, #161, #165, #168, #171, #173, #177, #181, head-to-head em dash #162, unused code removed #169, #174, #175, design ratchet #178-#180, no ads on player pages #182, ball edit free hit #183, help button #184, scoring open fix #185, 22 Dec leftovers #186, sign-up role and style check #188, lint cleanup #187, #189 and #191, 59 unused files removed #192, CI lint #193, 23 Dec handoff #194, player form lint #195, player form labels and errors #196, handoff #197, Admin lint and toast provider file #198, handoff #199, Admin all-rounder icon #200, innings break batters and finished match label #201, login limits per visitor #202): check git log 225036a..origin/master for anything newer. All three services changed: backend, user-frontend, admin-frontend. No migration. No .env change is needed: leave SEO_SHELL_URL and VITE_ADSENSE_SLOT_RAIL blank and keep VITE_ADS_ENABLED=false. Add VITE_HELP_WHATSAPP only if I say WhatsApp is running on the help number (runbook section 12).

1. Check that CI is green on the newest master commit (public API: https://api.github.com/repos/Abid-Tanoli/Cric-All/commits/master/check-runs). Stop if not. Then do steps 1 and 2 of section 13 of the runbook (nginx must add X-Forwarded-For for the login limits) before building anything; steps 3 and 4 of that section after the deploy.
2. Walk me through "Routine deploy" in docs/vps-deploy-runbook.md, one command at a time. I run each one and paste you the output. Do not continue without the "Backup written" line. Note the rollback commit (should be 225036a). The rebuild step is: docker compose --profile local-mongo up -d --build backend user-frontend admin-frontend
3. Check: https://api.cricall.online/api/health has dbConnected true; the build stamp on cricall.online and admin.cricall.online is new; docker compose logs backend has no errors.
4. Then section 11 of the runbook (nginx, one time): back up the nginx file first, add the two location blocks, nginx -t, reload only if the test passes. Check with curl that a team page title is "<Team> – Cricket Team | CricAll" and the home page title is unchanged. Tell me how to test one match link in the Facebook Sharing Debugger.
5. Live check of the new work (use a browser if you have one, otherwise give me a short list to check on my phone): sign-up as a club makes one club only; club vs club match request, accept and decline; tournament invite to another club's team, accept and decline; a one-team club starts a tournament; the visiting club sets its own XI; in a test match a no-ball adds a ball faced, a catch reads "c Fielder b Bowler", both batters show from the first ball, after a wicket the partnerships list the right pairs, the commentary counts the first over as 0.1 to 0.6, and editing a ball into a wicket is refused (wickets go through Undo); Account, My players and club settings save from the bar at the bottom; the "?" help button opens its sheet on the scoring and form screens, with no WhatsApp button while VITE_HELP_WHATSAPP is empty; on sign-up as a player, a tap on a field's label puts the cursor in that field and an empty submit shows each error under its field; in Admin, the team, player, event and Rankings pages open normally and a save still shows its toast; list, detail, match, Home and Admin pages at 360, 768 and 1280 in light and dark; no ad boxes anywhere (ads are off); no page error in the console.
6. If anything is broken: the rollback in the runbook (git checkout 225036a, rebuild the same services), and undo the nginx block from its backup.
7. After a good deploy, make branch docs/deploy-<date> from origin/master: move the CHANGELOG [Unreleased] lines into a new "## <date>" section, update docs/product/HANDOFF.md section 1 (VPS commit, build stamp, new rollback point) and the "Live jaanch baqi" rows in docs/product/05-IMPLEMENTATION-PLAN.md. Ask before pushing, then give me the PR link, title and body.
```

### Prompt 6: ads on (sirf AdSense approval aur aap ke faisle ke baad)

```
Task: switch on AdSense on the live site. The ad places were built in design D6 (#154); read docs/brand/07-DESIGN-ARCHITECTURE.md section 7 and the D6 row in section 9.

Before anything, ask me whether the site is approved in AdSense. Player pages (/players/:id) carry no ads: I decided that on 21 Dec, because many players are school-age. Do not add them back.

Then:
1. Tell me which display units to create in AdSense (HOME, MATCH, TEAM, LIST and the new RAIL 300x600) and to keep Auto ads (anchor, vignette) OFF.
2. Walk me through setting VITE_ADS_ENABLED=true, VITE_ADSENSE_CLIENT and the five VITE_ADSENSE_SLOT_* values in the VPS root .env, then rebuilding user-frontend only (runbook "Routine deploy", backup first, one command at a time).
3. Check on the live site at 360 and 1280: at most 3 units on a phone page, 2 plus the rail on desktop, none on player pages, forms, scoring, sign-in or empty pages, no ad at the top of a page, and Lighthouse mobile CLS below 0.1.
```

### Prompt 7: D4 ka baaqi (ho gaya, 17-18 Dec)

Is ki koi zaroorat nahi:
- Item 1 #167, item 2 #164, item 3 #163, item 4 #166, item 5 #170, item 6 #169.
- **Item 7 (Admin ke hath bane `<button>` ko kit Button par lana) Abid ne 17 Dec ko chhor diya.**
  - Is ka alag PR na banayein, aur na tajweez karein.
  - Ratchet `rawButtonInPages` waisa hi hai: ginti sirf neeche ja sakti hai, naya code kit Button istemal kare.
  - Jab koi page kisi aur wajah se chhua jaye, us ke buttons wahin badal sakte hain.

### Prompt 8: design ratchet neeche: ho gaya (21 Dec)
Teen PR, isi tarteeb mein: purani Home aur Series files (#178), colour naam (#179), type aur surfaces (#180). Ab ka hisaab [07-DESIGN-ARCHITECTURE.md](../brand/07-DESIGN-ARCHITECTURE.md) §9 ki "Halat" mein hai. Ginti sirf neeche ja sakti hai; test khud rokta hai.

Baaqi do sawal Abid ke liye, ek ek kar ke, aur haan ke baghair kuch na hatayein:
- `VITE_SIMPLE_UI=false` ke peeche purana layout (LegacyHeader, purana Live page, nau tab wala club dashboard).
- Live score ke toast (`ToastNotifications.jsx`) ka gehra neela rang rakhna hai ya halka karna.

## 5. Sirf aap ke kaam
- **Deploy ke baad phone par** (cache saaf kar ke): naye pages 360 par; pehle se khule tab mein "A new version is ready" banner; Admin mein sign in kar ke sidebar aur scoring mein neeche chipki Wicket/Submit patti; dhoop mein sasta Android (peele button par Night Ink text).
- Ek match link Facebook Sharing Debugger mein ("Scrape Again"); WhatsApp par ek naya link bhej kar preview dekhein.
- **5 users ke saath test:** [brand/06-USER-TEST-KIT.md](../brand/06-USER-TEST-KIT.md).
- Google Search Console aur Bing Webmaster Tools mein dono sitemaps submit karein (robots.txt mein likhe hain).
- **AdSense:** approval dekhein. Ads on karne se pehle: RAIL naam ka 300x600 display unit banayein, aur Auto ads (anchor, vignette) band rakhein.
- **Player pages (21 Dec ka faisla):** sitemap se bahar, aur un par ads nahi. Wajah: kai khilari school ke hain aur app ko umar pakki nahi pata.
- **Madad ka WhatsApp number (22 Dec):** aap naya number denge aur us par WhatsApp Business khud banayenge. Number code mein nahi jata: deploy ke waqt VPS ki root `.env` mein `VITE_HELP_WHATSAPP` ([runbook](../vps-deploy-runbook.md) §12). WhatsApp chalne se pehle na likhein, warna link error page kholega.
- **Faisla baqi:** database MongoDB ya Supabase.
- Pehle wali list: 8 clubs ka handover ([launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md), password sirf phone par); social accounts ([launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md)); T0.6 data safai (24 rows, pehle naya backup aur dobara haan); T0.9 (off-site backup ka restore test, SMTP, credentials).
- Purane live users ke paas sign-up wali ghalti (#144 se pehle) se dohre club ho sakte hain: safai backup aur aap ki haan ke baad.

## 6. Baqi code ka kaam
- **Design plan §10 ke paimane abhi poore nahi:**
  - Lighthouse phone (Accessibility 95+, SEO 100, Best practices 95+, CLS 0.1 se kam, ads ke saath) aur axe "0 serious" live par deploy ke baad naapne hain.
  - 5 users ka test.
- 28 Nov se ab tak ke deploy wale tasks ki live jaanch (plan 05 mein "Live jaanch baqi"); jaanch ke baad row [COMPLETED.md](COMPLETED.md) mein.
- T6.3 ka Event/Incubation hissa; T8.5 rankings level ke hisaab se; T1.8 socket scoring rooms ka faisla.
- Footer mein social links (URLs milne par).
- User app ka lint: 22 Dec ko 82 ghaltiyan; #187 ke baad 52, #189 (helpers alag `.js` files mein) ke baad 24, #191 (effects aur dependency lists, 13 naye tests) ke baad 9, #192 (59 bekaar files hatayin) ke baad 1, #195 (PlayerForm mein `watch` ki jagah `useWatch`) ke baad 0. #193 se CI har PR par User aur Admin ka `npm run lint` chalata hai: koi error ho, ya warnings had se zyada hon, to PR laal. Admin ki 13 warnings #198 mein theek hui; ab dono apps ki had 0 hai. Had sirf neeche ja sakti hai: warning theek karein to `package.json` mein had bhi kam karein.
- Madad: "?" ki sheet mein tasveerein aur Urdu awaaz (R17) baqi; Urdu lines ki tasdeeq ek Urdu parhne wale aur local scorer se ([09-URDU-COPY.md](09-URDU-COPY.md)).
- `VITE_SIMPLE_UI=false` ka baaqi purana layout (LegacyHeader, purana Live page, 9 tabs wala club dashboard) aur `ToastNotifications` ka Night band: hatane se pehle poochhna. Purana `Series.jsx` aur `Home.jsx` ka layout #178 mein hat gaya.

## 7. Branches aur office PC ki safai
**GitHub par (23 Dec):**
- `master`.
- #181 se #198 tak ki branches (doosre sessions ki `feat/team-add-players` aur `fix/edit-ball-chase-result` samet) merge ho kar hat chuki, GitHub aur office PC dono se.
- 21 Dec tak merge ho chuki baaqi branches (#178-#180, #182 samet) hata di gayin.

**Rakhein (sirf reference, hatana ho to poochh kar):**
- `fix/match-setup-squad` (`8a3fa36`): Oct ki adhoori tabdeeliyan, backup.
- `feat/club-page-squad-media` aur `backup/club-page-wip` (`0ece069`): purana club page; D2 (#147) ne is ki jagah le li. `backup/club-page-wip` mein office worktree ki 6 bina-commit files bhi hain.

**Office PC par (poochh kar):**
- Worktrees:
  - `.worktrees/club-page`: bina-commit files ab `backup/club-page-wip` mein hain.
  - `.worktrees/design-system`: chhor di gayi thi, push nahi hui.
  - Chalte sessions ki `.claude/worktrees/*`: woh sessions khud.
  - Hatane se pehle andar ke `node_modules` junctions nikalein, warna main checkout ki packages mit sakti hain.
- Teen purane git stash (Oct-Nov, un ki jagah naya kaam aa chuka).
- Main checkout `master` par hai lekin purana (`2836394`, #188): `git pull origin master` se aage karein.
- Main checkout mein untracked `.claude/launch.json` (sirf local preview ki settings).
