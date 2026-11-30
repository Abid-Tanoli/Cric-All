# Handoff: agli baar kisi bhi PC se kya karna hai

Tareekh: 30 Nov 2026 (sham). Office PC se likha, deploy ke baad. Doosre PC par Claude ke paas is PC ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `b3249e7`.** CI hara (Backend, Frontend User, Frontend Admin). Koi PR khula nahi.
- **VPS par bhi `b3249e7`** (30 Nov ka deploy, `6d36538` se). Is deploy mein #109 se #125 live hue:
  - SEO: #110, #111, #113, #114 (sitemap).
  - Asaan UI, `VITE_SIMPLE_UI` flag ke peeche, default on:
    - #112: My club;
    - #115: neeche 4 buttons, "More" sheet, `/dashboard` → My club;
    - #117: level chips;
    - #118: naya Home, CricAll ka apna design;
    - #120: Matches tournament ke hisaab se, umar ke chips.
  - #121: koi bhi verified account apna pehla club bana sakta hai.
  - #123: Backend mein `multer` 2.5.0 (1.x ke security masle khatam).
  - #125: "Team not on CricAll": CricAll se bahar ki team ke khilaf match (T4.4).
  - Docs: #109, #116, #119, #122, #124.
- Deploy mein `backend` aur `user-frontend` naye bane. `admin-frontend` cache se bana aur container wahi raha: 28 Nov ke baad Admin aur Shared mein kuch nahi badla.
- VPS checkout par ab koi local edit nahi: `git stash` ne "No local changes to save" kaha.
- **Rollback point ab `b3249e7`** hai.

## 2. Kisi bhi PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `b3249e7` (ya is se naya) aana chahiye. Local test chalane hon to `Backend`, `Frontend/User` aur `Frontend/Admin` mein `npm ci` karein: #123 ke baad Backend mein multer 2 hai.

Office PC par `gh` install nahi, aur 30 Nov ko Docker Desktop band tha. PR GitHub ki website se khulte hain, ya Claude app ke browser pane mein GitHub sign in kar ke. Backend tests ko chalta API aur MongoDB chahiye (CI jaisa, `.github/workflows/ci.yml`); `.env` ka asli database kabhi na lein.

## 3. Deploy (VPS par, SSH se)
Tareeqa [docs/vps-deploy-runbook.md](../vps-deploy-runbook.md) ke shuru mein "Routine deploy" hai: backup → pull → sirf badli hui services build → jaanch. Qaide wahi:
- har deploy se pehle backup, aur `journalctl ... -n 10 | grep "Backup written"` mein woh line aani chahiye (`-n 3` mein nahi dikhti);
- Sunday ya match ke din deploy nahi;
- **har line alag paste karein**, warna `sudo` agli line kha jata hai;
- `git stash` "No local changes to save" kahe to `git stash pop` na chalayein.

Repo root ki do untracked files, `player-name-cleanup*.csv`, ko na commit karein na delete. Un mein khilariyon ke naam hain.

## 4. 30 Nov ke deploy ki jaanch
- **Ho gayi:** `/api/health` mein `dbConnected: true`; `/live` ka apna canonical; `/login` par `noindex`; `sitemap.xml` XML deta hai; `/api/teams?ageGroup=u19` 200.
- **Backup ki line:** deploy ke din `-n 3` mein "Backup written" nazar nahi aayi, sirf "Finished". Ek baar `sudo journalctl --no-pager -u cricall-backup.service -n 10 | grep "Backup written"` chala kar pakka kar lein.
- **Baqi, phone par cache saaf kar ke:**
  - **Home:** gehra hero, "Live now", "Coming up", "Find your team", neeche 4 buttons.
  - **My club:** Home, Matches, Teams, More.
  - **`/live`:** tournament ke groups, level aur umar ke chips.
  - **Naya account** "Player" chun kar bana kar check karein ke "Create my club" chalta hai (#121).
  - **Match form** mein Opponent → "Team not on CricAll" (#125).
  - Test ke liye alag test club rakhein, 8 purane clubs nahi.
- Ahrefs mein naya Site Audit crawl. Search Console jorna baqi hai.

## 5. Phir yeh kaam (sirf aap kar sakte hain)
1. **8 clubs ka handover:** [launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md). Password sirf phone call par dein.
2. **Nayi teams ko invite:** isi guide ka §4. #121 ke baad "Player" chunne wala bhi club bana sakta hai.
3. **Social accounts:** [launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md). Community mein pehli 3 posts karein, phir chaaron profile URLs Claude ko dein taake footer mein links lag jayen.
4. **Madad ka WhatsApp number** tay karein (PRD F4).
5. **T0.6 data safai (24 rows):** 27 Nov ko manzoor, VPS par abhi nahi chali. Pehle naya backup, phir list dobara dekh kar haan, phir run.
6. **T0.9:** off-site backup aur restore ka test, SMTP, credentials.

## 6. Baqi code ka kaam (plan 05)
- 28 Nov aur 30 Nov ke deploy wale tasks ki live jaanch (plan mein "Live jaanch baqi"); jaanch ke baad row [COMPLETED.md](COMPLETED.md) mein.
- T6.3 ka Event/Incubation hissa (handler hissa ho gaya).
- T8.5: rankings level ke hisaab se.
- T1.8: socket scoring rooms ka faisla baqi.
- Footer mein social links (URLs milne par).
- e2e check jo master par PR #45 se fail hai: alag kaam.

## 7. Purani branches
- `fix/match-setup-squad` (`8a3fa36`): Oct ki adhoori tabdeeliyan (match setup, impact player, toss, squad), 30 Nov ko laptop se backup ke liye GitHub par push hui. Base PR #27 ka hai, is liye sirf reference; seedha merge nahi.
- `docs/fix-vps-runbook-paths`: #124 ne is ki jagah le li; branch band ki ja sakti hai.
- `fix/scoring-runout-freehit` ka ek purana commit: yahi kaam PR #44 se master mein aa chuka hai, kuch nahi karna.
