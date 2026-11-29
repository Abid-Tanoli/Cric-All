# Handoff: kal office PC se kya karna hai

Tareekh: 30 Nov 2026 (raat). Ghar ke laptop se likha. Office PC par Claude ke paas laptop ki memory nahi hogi, is liye sab yahan hai. Har naye handoff par yeh file badal di jaye.

## 1. Halat
- **Master: `c034ec6`.** CI hara (Backend, Frontend User, Frontend Admin). Koi PR khula nahi.
- **VPS par: `6d36538`** (28 Nov ka deploy). Is ke baad merge hue: #109 se #121.
  - SEO: #110, #111, #113, #114 (sitemap).
  - Asaan UI, `VITE_SIMPLE_UI` flag ke peeche, default on:
    - #112: My club;
    - #115: neeche 4 buttons, "More" sheet, `/dashboard` → My club;
    - #117: level chips;
    - #118: naya Home, CricAll ka apna design;
    - #120: Matches tournament ke hisaab se, umar ke chips.
  - #121: koi bhi verified account apna pehla club bana sakta hai.
  - Docs: #109, #116, #119.
- **Deploy baqi:** sirf `backend` aur `user-frontend`. Admin aur Shared mein kuch nahi badla.
- **Server par kuch naya nahi chahiye:** koi .env, migration ya package change nahi. `PUBLIC_FRONTEND_URL` default `https://cricall.online` hai.

## 2. Office PC par pehle
```bash
git checkout master
```
```bash
git pull origin master
```
`git log --oneline -1` mein `c034ec6` (ya is se naya) aana chahiye. Local test chalane hon to `Backend`, `Frontend/User` aur `Frontend/Admin` mein `npm ci` karein: #96 ke baad User mein `axe-core` aaya tha.

## 3. Deploy (VPS par, SSH se; kisi bhi PC se ek hi tareeqa)
Qaide:
- har deploy se pehle backup;
- Sunday ya match ke din deploy nahi;
- **har line alag paste karein**, ek saath kai lines paste karne se `sudo` agli line kha jata hai.

1. `sudo systemctl start cricall-backup.service`
2. `sudo journalctl --no-pager -u cricall-backup.service -n 3`: "Backup written" aana chahiye.
3. `cd ~/cric-all`
4. `git log --oneline -1`: `6d36538` hona chahiye; rollback ke liye yaad rakhein.
5. `git stash; git pull origin master; git stash pop`
6. `git log --oneline -1`: `c034ec6` hona chahiye.
7. `docker compose --profile local-mongo up -d --build backend user-frontend`
8. `docker compose ps`
9. `docker compose logs --tail=40 backend | grep -v MONGOOSE`: "CricAll API running on port 5000" aur "MongoDB connected" aana chahiye.

Repo root ki do untracked files, `player-name-cleanup*.csv`, ko na commit karein na delete. Un mein khilariyon ke naam hain.

## 4. Deploy ke baad jaanch
- `curl -s https://cricall.online/live | grep canonical`: `/live` ka apna canonical.
- `curl -s https://cricall.online/login | grep robots`: `noindex`.
- `curl -s https://api.cricall.online/api/seo/sitemap.xml | head -c 300`: XML.
- Phone par cache saaf kar ke dekhein:
  - **Home:** gehra hero, "Live now", "Coming up", "Find your team", neeche 4 buttons.
  - **My club:** Home, Matches, Teams, More.
  - **`/live`:** tournament ke groups, level aur umar ke chips.
  - **Naya account** "Player" chun kar bana kar check karein ke "Create my club" chalta hai (#121). Test ke liye alag test club rakhein, 8 purane clubs nahi.
- Ahrefs mein naya Site Audit crawl. Search Console jorna baqi hai.

## 5. Phir yeh kaam (sirf aap kar sakte hain)
1. **8 clubs ka handover:** [launch/CLUB-HANDOVER.md](../launch/CLUB-HANDOVER.md). Password sirf phone call par dein.
2. **Nayi teams ko invite:** isi guide ka §4. #121 ke baad "Player" chunne wala bhi club bana sakta hai.
3. **Social accounts:** [launch/SOCIAL-LAUNCH-KIT.md](../launch/SOCIAL-LAUNCH-KIT.md). Community mein pehli 3 posts karein, phir chaaron profile URLs Claude ko dein taake footer mein links lag jayen.
4. **Madad ka WhatsApp number** tay karein (PRD F4).

## 6. Baqi code ka kaam (plan 05)
- T6.3 ka Event/Incubation hissa (handler hissa ho gaya).
- T8.5: rankings level ke hisaab se.
- T1.8: socket scoring rooms ka faisla baqi.
- Footer mein social links (URLs milne par).
- e2e check jo master par PR #45 se fail hai: alag kaam.

## 7. Jo sirf ghar ke laptop par hai (GitHub par nahi)
- `D:\cric-all.worktrees\match-setup-squad` (branch `fix/match-setup-squad`): taqreeban Oct ki 12 files ki adhoori, uncommitted tabdeeliyan (match setup, impact player, toss, squad). Base PR #27 ka zamana hai, shayad purani ho chuki. Chahiye to laptop se commit aur push karna hoga.
- `fix/scoring-runout-freehit` ka ek purana commit: yahi kaam PR #44 se master mein aa chuka hai, kuch nahi karna.
