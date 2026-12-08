# Handoff: agli baar kisi bhi PC se kya karna hai

Tareekh: 8 Dec 2026. Office PC se likha, deploy ke baad. Doosre PC par Claude ke paas is PC ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `225036a`.** CI hara (Backend, Frontend User, Frontend Admin). Is docs PR ke ilawa koi PR khula nahi.
- **VPS par bhi `225036a`** (8 Dec ka deploy, `47dbbbe` se): sirf `user-frontend` naya bana, build `20261208.1010`. Is mein #139 (docs) aur #140 live hue: Home ke live card par jis team ne abhi batting nahi ki, us ke aage ab "Yet to bat" aata hai, 0/0 nahi. Home aur Matches ek hi check istemal karte hain (`startedInnings()`, `utils/matchHelpers.js`).
- **7 Dec ke deploy** (`0781567` → `47dbbbe`) mein #136 se #138 live hue:
  - #137: brand refresh (route B, "Tape Ball"). Naye rang: Tape Yellow sirf fill, hamesha Night Ink text ke saath; Boundary Blue links; Chalk aur Night Ink ki sathein. Apne fonts: Atkinson Hyperlegible Next aur Barlow Semi Condensed. Emojis ki jagah Lucide icons (`<Icon name>`). Har screen par ek navigation: phone par 5 tabs + More, tablet par baayen rail, desktop par header. 14px se chhota text kahin nahi. CricAll logo naye rangon mein. Har page shared rangon par. axe aur Lighthouse ki jaanch ke fixes, aur har form field ka naam.
  - #138: `docs/brand`: research, brand brief, plan, font spike, designer handoff, user test kit.
  - Docs: #136.
- 7 Dec ke deploy mein `user-frontend` aur `admin-frontend` naye bane (dono par build `20261207.1353`). Brand ka kaam sirf frontend mein tha: backend, `.env` ya migration nahi.
- **Rollback point ab `47dbbbe`** hai (`git checkout 47dbbbe`, phir `docker compose --profile local-mongo up -d --build user-frontend`; agle deploy se pehle `git checkout master`).

## 2. Kisi bhi PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `225036a` (ya is se naya) aana chahiye. Local test chalane hon to `Backend`, `Frontend/User` aur `Frontend/Admin` mein `npm ci` karein: #129 ke baad User aur Admin mein kit ke packages hain (Radix, `class-variance-authority`, `tailwind-merge`, `sonner`), aur #137 ke baad fonts (`@fontsource-variable/atkinson-hyperlegible-next`, `@fontsource/barlow-semi-condensed`), `lucide-react` aur `tw-animate-css`.

Office PC par `gh` install nahi, aur Docker Desktop band rehta hai. PR GitHub ki website se khulte hain: Claude compare link, title aur body deta hai, PR Abid khud kholte hain. Backend tests ko chalta API aur MongoDB chahiye (CI jaisa, `.github/workflows/ci.yml`); `npm test` / `npm run start:test` chalayein, `.env` ka asli database kabhi na lein.

Pages ko data ke saath local dekhna ho to: cached `mongod` ek scratch `--dbpath` par, `Backend` mein `node --import ./test/helpers/isolateTestEnv.js src/seed/seedInitialData.js` (4 teams, 44 players, 2 matches), phir `npm run start:test` (port 5000) aur `Frontend/User` mein pehle `npm run brand`, phir `npx vite`.

## 3. Deploy (VPS par, SSH se)
Tareeqa [docs/vps-deploy-runbook.md](../vps-deploy-runbook.md) ke shuru mein "Routine deploy" hai: backup → pull → sirf badli hui services build → jaanch. Qaide wahi:
- har deploy se pehle backup, aur `journalctl ... -n 10 | grep "Backup written"` mein woh line aani chahiye (`-n 3` mein nahi dikhti);
- Sunday ya match ke din deploy nahi;
- **har line alag paste karein**, warna `sudo` agli line kha jata hai;
- `git stash` "No local changes to save" kahe to `git stash pop` na chalayein.

Repo root ki do untracked files, `player-name-cleanup*.csv`, ko na commit karein na delete. Un mein khilariyon ke naam hain.

## 4. 7 aur 8 Dec ke deploy ki jaanch
- **8 Dec (Claude ne bahar se dekha, 10:12 UTC):** `cricall.online` par build `20261208.1010`; Admin abhi `20261207.1353` par, jo theek hai kyunki Admin nahi badla; `https://api.cricall.online/api/health` mein `dbConnected: true`; #140 ka check live code mein. 20 Nov wala atka hua match ab live nahi: Home par "7 results", Matches par laal dot nahi. Us waqt koi match live nahi tha, is liye "Yet to bat" wala card agle live match mein dekhein.
- **Ho gayi (Claude ne bahar se dekha, 7 Dec 13:59 UTC):** `cricall.online` aur `admin.cricall.online` dono par build `20261207.1353`; CSS mein Tape Yellow `#ffc20e`, Atkinson Hyperlegible Next aur Barlow Semi Condensed; `theme-color` `#14213d` (Night Ink); `https://api.cricall.online/api/health` mein `dbConnected: true`. Merge ke baad `master` par CI hara.
- **7 Dec ko Claude ne built-in browser mein dekha (375, 768 aur 1280 px):** Home, Matches, match page, club aur team page naye rangon mein; phone par neeche 5 tabs aur More sheet (Community sab se upar), tablet par baayen rail, desktop par header ke links; naya logo; 14px se chhota text nahi; side mein scroll nahi; Admin login page naye fonts aur logo ke saath. Club ka naam cover ke neeche aata hai (2 Dec wali jaanch bhi ho gayi).
- **Baqi (aap, phone par cache saaf kar ke):**
  - Pehle se khule tab mein "A new version is ready" banner.
  - **Admin** (sign in kar ke): naya sidebar; scoring mein Wicket/Submit wali patti neeche chipki rahe.
  - Dhoop mein sasta Android: peele button par Night Ink text aasani se parha jaye.
- **5 users ke saath test:** [brand/06-USER-TEST-KIT.md](../brand/06-USER-TEST-KIT.md).
- 2 Dec ki baqi phone jaanch ab naye design par ek saath ho sakti hai: My club ka "Start a match" form, Tournaments → Manage ke buttons, "Request deletion" (sirf **Cancel**), Admin ka Back button, format wizard (#131) test club par.
- Ahrefs mein naya Site Audit crawl. Search Console jorna baqi hai.

## 5. Phir yeh kaam (sirf aap kar sakte hain)
1. **8 clubs ka handover:** [launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md). Password sirf phone call par dein.
2. **Nayi teams ko invite:** isi guide ka §4. #121 ke baad "Player" chunne wala bhi club bana sakta hai.
3. **Social accounts:** [launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md). Community mein pehli 3 posts karein, phir chaaron profile URLs Claude ko dein taake footer mein links lag jayen.
4. **Madad ka WhatsApp number** tay karein (PRD F4).
5. **T0.6 data safai (24 rows):** 27 Nov ko manzoor, VPS par abhi nahi chali. Pehle naya backup, phir list dobara dekh kar haan, phir run.
6. **T0.9:** off-site backup aur restore ka test, SMTP, credentials.

## 6. Baqi code ka kaam (plan 05)
- 28 Nov, 30 Nov, 2 Dec, 7 Dec aur 8 Dec ke deploy wale tasks ki live jaanch (plan mein "Live jaanch baqi"); jaanch ke baad row [COMPLETED.md](COMPLETED.md) mein.
- T6.3 ka Event/Incubation hissa (handler hissa ho gaya).
- T8.5: rankings level ke hisaab se.
- T1.8: socket scoring rooms ka faisla baqi.
- Footer mein social links (URLs milne par).
- e2e check jo master par PR #45 se fail hai: alag kaam.
- Admin ka ESLint koi `.jsx` file check nahi karta (flat config mein `files` nahi, is liye sirf `.js` lint hoti hai); #137 mein Admin files User wali config se jaanchi gayin. Alag kaam.
- #135 se mile chhote kaam:
  - Match page ka status pill kabhi nahi dikhta: `getMatchBanner()` sirf text deta hai, header `.text`, `.tone`, `.live` parhta hai.
  - `OrgMembers.jsx` mein member jorte waqt "Adding…" ki jagah ulti likhai (mojibake) dikhti hai; master par pehle se.
  - `SimpleOrgDashboard` aur `OrgHome` abhi purani `ui-button` / `ui-card` classes par hain (ek test `ui-button` dekhta hai); Account, My players aur Community kit ki shakal mein hain magar kit ke components nahi.

## 7. Purani branches
- Brand ki branches (`feat/brand-tokens` se `feat/brand-launch` tak, aur `feat/brand-refresh`) #137 aur #138 mein merge ho chuki. Office PC par un ke worktrees `.worktrees/brand-tokens` aur `.worktrees/brand-refresh` hataye ja sakte hain (pehle poochein). `feat/design-system` chhor di gayi thi; us ka worktree bhi poochh kar hi hatana hai.
- `fix/match-setup-squad` (`8a3fa36`): Oct ki adhoori tabdeeliyan (match setup, impact player, toss, squad), 30 Nov ko laptop se backup ke liye GitHub par push hui. Base PR #27 ka hai, is liye sirf reference; seedha merge nahi.
- `docs/fix-vps-runbook-paths`: #124 ne is ki jagah le li; branch band ki ja sakti hai.
- `fix/scoring-runout-freehit` ka ek purana commit: yahi kaam PR #44 se master mein aa chuka hai, kuch nahi karna.
