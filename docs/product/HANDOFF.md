# Handoff: agli baar kisi bhi PC se kya karna hai

Tareekh: 2 Dec 2026 (sham). Office PC se likha, deploy ke baad. Doosre PC par Claude ke paas is PC ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `0781567`.** CI hara (Backend, Frontend User, Frontend Admin). Is docs PR ke ilawa koi PR khula nahi.
- **VPS par bhi `0781567`** (2 Dec ka deploy, `b3249e7` se). Is deploy mein #126 se #135 live hue:
  - #127: naye version ka banner ("A new version is ready", Update / Later). Khule tab ab khud reload nahi hote; build version User ke footer aur Admin ke sidebar mein.
  - #129: shared UI kit (`Frontend/Shared/ui/shadcn`), har andar ke page par Back, saaf logo.
  - #130: phone, tablet (640), desktop (1024) aur wide (1440) ke layouts; `.page-container`.
  - #131: tournament format wizard (single match, best-of series, league / tri-series, knockout, groups + knockout); knockout mein 6 teams wala fix.
  - #135: header aur More sheet, Home, match ka score header aur tabs, team, club, Players aur club dashboard ke forms aur dialogs kit par. Kit mein naya `NativeSelect`.
  - #133: Backend tests kabhi `Backend/.env` nahi parhte (`npm test`, `npm run test:one`, `npm run start:test`).
  - Docs: #126, #128, #132, #134.
- Deploy mein teeno containers naye bane: `backend` (#131 ka fixture code), `user-frontend` aur `admin-frontend`. Koi `.env` ya migration nahi: Tournament ke do naye fields (`seriesBestOf`, `reserveDay`) ke default hain.
- VPS checkout par koi local edit nahi: `git stash` ne "No local changes to save" kaha.
- **Rollback point ab `b3249e7`** hai (`git checkout b3249e7`, phir wohi `docker compose --profile local-mongo up -d --build backend user-frontend admin-frontend`; agle deploy se pehle `git checkout master`).

## 2. Kisi bhi PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `0781567` (ya is se naya) aana chahiye. Local test chalane hon to `Backend`, `Frontend/User` aur `Frontend/Admin` mein `npm ci` karein: #129 ke baad User aur Admin mein kit ke packages hain (Radix, `class-variance-authority`, `tailwind-merge`, `sonner`).

Office PC par `gh` install nahi, aur Docker Desktop band rehta hai. PR GitHub ki website se khulte hain: Claude compare link, title aur body deta hai, PR Abid khud kholte hain. Backend tests ko chalta API aur MongoDB chahiye (CI jaisa, `.github/workflows/ci.yml`); `npm test` / `npm run start:test` chalayein, `.env` ka asli database kabhi na lein.

Pages ko data ke saath local dekhna ho to: cached `mongod` ek scratch `--dbpath` par, `Backend` mein `node --import ./test/helpers/isolateTestEnv.js src/seed/seedInitialData.js` (4 teams, 44 players, 2 matches), phir `npm run start:test` (port 5000) aur `Frontend/User` mein pehle `npm run brand`, phir `npx vite`.

## 3. Deploy (VPS par, SSH se)
Tareeqa [docs/vps-deploy-runbook.md](../vps-deploy-runbook.md) ke shuru mein "Routine deploy" hai: backup → pull → sirf badli hui services build → jaanch. Qaide wahi:
- har deploy se pehle backup, aur `journalctl ... -n 10 | grep "Backup written"` mein woh line aani chahiye (`-n 3` mein nahi dikhti);
- Sunday ya match ke din deploy nahi;
- **har line alag paste karein**, warna `sudo` agli line kha jata hai;
- `git stash` "No local changes to save" kahe to `git stash pop` na chalayein.

Repo root ki do untracked files, `player-name-cleanup*.csv`, ko na commit karein na delete. Un mein khilariyon ke naam hain.

## 4. 2 Dec ke deploy ki jaanch
- **Ho gayi:** "Backup written" line aayi; teeno containers Up; backend logs mein "CricAll API running on port 5000" aur "MongoDB connected"; `https://api.cricall.online/api/health` mein `dbConnected: true`; live bundle `20261202.1206` mein naya kit; phone (375px) par Home naye kit mein ("Live now" badge, "Follow live"), sideways scroll nahi.
- **Backup ka size:** 0.08 MB. Chhote database ke liye mumkin hai; ek baar pichle backups se milayein: `ls -lh ~/cric-all/Backend/backups | tail -5`.
- **Baqi, phone par cache saaf kar ke, sign in kar ke:**
  - **My club:** "Start a match" ka form (dropdowns naye kit mein); Tournaments → Manage: section buttons aur status buttons.
  - **"Request deletion"** ka form khul kar band ho (sirf **Cancel**, bhejein nahi).
  - **Team page** (About / Squad) aur **club page** (`/club/...`): club ka naam cover ke neeche, upar nahi.
  - **Admin:** Back button.
  - **Naya version banner** agle deploy se dikhega. Is deploy se pehle khule tab ek baar purane tareeqe se reload ho sakte hain.
  - **Format wizard** (#131) test club par: naya tournament → format chunein → fixtures ka preview. 8 purane clubs par nahi.
- Ahrefs mein naya Site Audit crawl. Search Console jorna baqi hai.

## 5. Phir yeh kaam (sirf aap kar sakte hain)
1. **8 clubs ka handover:** [launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md). Password sirf phone call par dein.
2. **Nayi teams ko invite:** isi guide ka §4. #121 ke baad "Player" chunne wala bhi club bana sakta hai.
3. **Social accounts:** [launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md). Community mein pehli 3 posts karein, phir chaaron profile URLs Claude ko dein taake footer mein links lag jayen.
4. **Madad ka WhatsApp number** tay karein (PRD F4).
5. **T0.6 data safai (24 rows):** 27 Nov ko manzoor, VPS par abhi nahi chali. Pehle naya backup, phir list dobara dekh kar haan, phir run.
6. **T0.9:** off-site backup aur restore ka test, SMTP, credentials.

## 6. Baqi code ka kaam (plan 05)
- 28 Nov, 30 Nov aur 2 Dec ke deploy wale tasks ki live jaanch (plan mein "Live jaanch baqi"); jaanch ke baad row [COMPLETED.md](COMPLETED.md) mein.
- T6.3 ka Event/Incubation hissa (handler hissa ho gaya).
- T8.5: rankings level ke hisaab se.
- T1.8: socket scoring rooms ka faisla baqi.
- Footer mein social links (URLs milne par).
- e2e check jo master par PR #45 se fail hai: alag kaam.
- #135 se mile chhote kaam:
  - Match page ka status pill kabhi nahi dikhta: `getMatchBanner()` sirf text deta hai, header `.text`, `.tone`, `.live` parhta hai.
  - `OrgMembers.jsx` mein member jorte waqt "Adding…" ki jagah ulti likhai (mojibake) dikhti hai; master par pehle se.
  - `SimpleOrgDashboard` aur `OrgHome` abhi purani `ui-button` / `ui-card` classes par hain (ek test `ui-button` dekhta hai); Account, My players aur Community kit ki shakal mein hain magar kit ke components nahi.

## 7. Purani branches
- `fix/match-setup-squad` (`8a3fa36`): Oct ki adhoori tabdeeliyan (match setup, impact player, toss, squad), 30 Nov ko laptop se backup ke liye GitHub par push hui. Base PR #27 ka hai, is liye sirf reference; seedha merge nahi.
- `docs/fix-vps-runbook-paths`: #124 ne is ki jagah le li; branch band ki ja sakti hai.
- `fix/scoring-runout-freehit` ka ek purana commit: yahi kaam PR #44 se master mein aa chuka hai, kuch nahi karna.
