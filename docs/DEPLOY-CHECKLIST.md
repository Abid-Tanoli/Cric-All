# Deploy checklist: #141 se #202 ek saath

Likha: 24 Dec 2026, master `dea055a` (#202). Yeh file sirf **is release ki khaas baatein** batati hai. Har command [vps-deploy-runbook.md](vps-deploy-runbook.md) mein hai; yahan us ka section likha hai.

**"verify nahi hua"** = kisi ne chala kar nahi dekha. VPS band hai (payment), is liye server ki har baat repo aur docs se li gayi hai.

## 1. Ek nazar mein

| Baat | Jawab |
|---|---|
| VPS par abhi | `225036a` (#140), build `20261208.1010`. Yahi **rollback point** hai |
| Naya | #141 se #202: 62 PR, sab merge |
| Services | Teeno: `backend`, `user-frontend`, `admin-frontend` |
| Migration | Koi nahi |
| Lazmi naya env | Koi nahi (master tak). Baqi branches ke liye §3 |
| nginx | Do kaam, ek ek dafa: login ki had ki jaanch deploy se **pehle** (runbook §13), link previews deploy ke **baad** (§11) |
| CI | Deploy se pehle naye master commit par dekhein; teeno check hari hon |
| Mana | Sunday ya match ka din; backup ke baghair |

## 2. Deploy se pehle kya merge ho

In mein se jo merge ho, us ke mutabiq §3 aur §4 dekhein. Merge Abid karte hain.

| Branch | Kya | Is release mein kyun |
|---|---|---|
| `chore/dependency-security` | npm ki security updates | Behtar hai ke deploy se pehle merge ho, lazmi nahi: public requests aur live scoring wale packages is mein hain. `proxy-addr` ki critical ghalti #202 ki default `TRUST_PROXY` list par nahi lagti (purana aur naya version chala kar milaya); list badlein to pehle yeh branch merge ho. #202 ke tests is ke saath bhi pass hain |
| `fix/admin-forgot-password-email` | Admin ka reset link email se, log mein nahi | Abhi link sirf server ke log mein hota hai |
| `fix/innings-break-batters` | Batting team ka khilari bowling na kar sake; purane matches ki read-only jaanch | #201 ka baqi hissa |
| `claude/mystifying-maxwell-9af2bc` (doosra session, push nahi hui) | Scorer doosri innings ke batters chun sake | Us session se poochhein ke mukammal hai ya nahi |
| `fix/e2e-ball-scenario` | Sirf test | Deploy par asar nahi |

Merge ke baad: naye master commit par CI hari ho, aur §1 ka "Naya" hissa dobara dekhein.

## 3. Env variables

Root `.env` = `~/cric-all/.env`. Backend ki file = `~/cric-all/Backend/.env`. Asli values chat, commit ya command line mein nahi.

| Naam | File | Kab chahiye | Khali ho to |
|---|---|---|---|
| `VITE_HELP_WHATSAPP` | root | Sirf jab us number par WhatsApp chal raha ho (runbook §12) | WhatsApp button chhupa rehta hai |
| `SEO_SHELL_URL` | Backend | Nahi | Docker ke andar ka pata khud leta hai |
| `VITE_ADSENSE_SLOT_RAIL` | root | Nahi, ads band hain | Kuch nahi dikhta |
| `VITE_ADS_ENABLED` | root | `false` hi rahe | Band |
| `VITE_ADS_PREVIEW` | — | Server par kabhi nahi | Band |
| `TRUST_PROXY` | root | Nahi (#202) | Naam na likhein: Compose private ranges khud deta hai |
| `BACKEND_HOST_PORT` | root | Sirf agar §13 ka qadam 2 dikhaye ke port 5050 bahar se khula hai: `127.0.0.1:5050` | Jo abhi hai wahi |
| `ADMIN_URL` | Backend | `fix/admin-forgot-password-email` ke saath: Admin ka pata, `https://admin.cricall.online` | Reset email nahi jati; log mein `admin.reset.no_url` |
| `MAIL_DRIVER=smtp` aur baqi `MAIL_*` | root | Wahi branch, aur sign-up ke code (runbook §8) | Production mein admin ka link kahin nahi likha jata; log mein `mail.withheld` |

`ADMIN_URL` aur `MAIL_*` VPS par abhi bhare hain ya nahi: **verify nahi hua**. SMTP plan mein ab bhi baqi hai (T0.9).

> **Dhyan:** `fix/admin-forgot-password-email` ke baad bhoola hua admin password log se wapas nahi milega. SMTP chalu hone se pehle yeh deploy karein to apna admin password pehle pakka kar lein.

## 4. nginx

| Kya | Kab | Runbook | Shart |
|---|---|---|---|
| `X-Forwarded-For` ki jaanch, aur port 5050 bahar se band | Deploy se **pehle** | §13, qadam 1-2 | Hamesha (ek dafa) |
| Link previews ke do `location` blocks | Deploy ke **baad** | §11 | Hamesha (ek dafa) |
| Login ki had ka test | Deploy ke **baad** | §13, qadam 3-4 | Hamesha (ek dafa) |

VPS ki asli nginx file mein kya hai: **verify nahi hua**.

## 5. Migration aur scripts

- **Koi migration, dry-run ya apply nahi.** Naye fields (`opponentRequest`, `teamInvites`, partnership ke `startedAt`/`endedAt`/`endedBy`) khali bhi chalte hain; purane matches ko chhoona nahi.
- **Sirf jaanch, zaroori nahi** (`fix/innings-break-batters` ke saath): purane matches jin mein ghalat team ka batter ya bowler hai. Kuch nahi likhti, aur `--apply` leti hi nahi.

  ```bash
  docker compose --profile local-mongo exec backend node src/scripts/checkWrongTeamScorecards.js
  ```

  Local par khali database aur tests ke matches par chali; VPS par **verify nahi hua**. Jis match ki XI ya squad save nahi, us ka faisla yeh nahi kar sakti, sirf ginti batati hai. Kuch mile to theek karna alag kaam hai: naya backup aur Abid ki haan.

## 6. Naye indexes: khud nahi banenge

| Collection | Index | Kis liye |
|---|---|---|
| `matches` | `opponentRequest.organization` + `opponentRequest.status` | Club ko aayi match requests (#151) |
| `tournaments` | `teamInvites.organization` + `teamInvites.status` | Club ko aaye tournament invites (#153) |

24 Dec ko asli server ek khali database par chala kar dekha: models ke indexes start par **nahi bante**. Wajah: `Backend/src/utils/db.js` ka `bufferCommands: false`; index banane wala qadam connection se pehle hi ruk jata hai aur koi ghalti nahi dikhati. Email, phone, invitation aur community ke indexes alag code se bante hain, magar dohri rows hon to community wale chupke se reh jate hain.

- **Is deploy ko nahi rokta.** Yeh dono index sirf raftar ke liye hain, `unique` nahi. Chhote data par farq mehsoos nahi hona chahiye (naapa nahi).
- Inhein banane ki koi script repo mein nahi, is liye yahan koi command nahi.
- Purane indexes, khaas kar `unique` wale (membership, team ranking, slug), VPS par maujood hain ya nahi: **verify nahi hua**. Alag kaam (B32), OpenCode ke liye: [OPENCODE-HANDOVER.md](OPENCODE-HANDOVER.md).

## 7. Tarteeb

- [ ] VPS chalu. Aaj Sunday ya match ka din nahi.
- [ ] §2 ke faisle ho gaye; master par CI hari.
- [ ] nginx ki pehli jaanch: runbook §13, qadam 1-2.
- [ ] Backup, aur `Backup written` ki line dekhi (Routine deploy 1-2). Is ke baghair aage nahi.
- [ ] Live commit note kiya: `225036a` hona chahiye (qadam 4).
- [ ] `.env` mein sirf wo naam jo §3 ke mutabiq chahiye.
- [ ] Pull (qadam 5-6).
- [ ] Teeno services ka build (qadam 7):

  ```bash
  docker compose --profile local-mongo up -d --build backend user-frontend admin-frontend
  ```

- [ ] Containers aur backend log (qadam 8-9).
- [ ] §9 ki pehli jaanch.
- [ ] nginx link previews: runbook §11.
- [ ] Login ki had: runbook §13, qadam 3-4.
- [ ] §9 ki baqi jaanch.
- [ ] Docs: CHANGELOG ka `[Unreleased]` nayi tareekh mein, HANDOFF §1 ka naya commit aur rollback point.

## 8. Rollback

1. Likh lein kya toota.
2. Runbook "Routine deploy", aakhri hissa: `git checkout 225036a`, phir wahi teen services dobara build. Agle deploy se pehle `git checkout master`.
3. nginx ka §11 wala block bhi hatayein (backup file se, "To undo"): purane backend mein `/api/seo/page` nahi. Block reh jaye to bhi nginx app khol deta hai, magar har page par ek bekaar chakkar lagta hai.
4. Pakka hal GitHub par revert PR hai. `master` par force-push kabhi nahi.

**Data:** purana code naye fields ko nahi jaanta.
- Deploy ke baad aayi aur abhi **pending ya declined** match request purane code mein aam match ki tarah sab ko dikhegi, aur us ki scoring bhi ho sakegi. Rollback se pehle dekh lein ke aisi koi request hai ya nahi.
- Tournament ke pending invites ko purana code nazarandaz karta hai.

Dono baatein code parh kar likhi hain; rollback chala kar **verify nahi hua**. Database wapas karne ki zaroorat nahi honi chahiye; ho to runbook §7 (restore drill) aur §10.8.

## 9. Deploy ke baad ki jaanch

**Foran**
- [ ] `https://api.cricall.online/api/health`: `dbConnected` `true`.
- [ ] `cricall.online` aur `admin.cricall.online` ka build stamp naya.
- [ ] `docker compose logs backend`: koi error nahi.
- [ ] Pehle se khule tab mein "A new version is ready".

**nginx ke baad**
- [ ] Team page ka title `<Team> – Cricket Team | CricAll`; Home ka title wahi purana (runbook §11, qadam 5).
- [ ] Ek match link Facebook Sharing Debugger mein.

**Scoring** (test match par, asli par nahi)
- [ ] Do innings: break ke baad naye batters maange, purani team ke nahi (#201).
- [ ] Khatam match par "Live" nahi; dono teams ka score match page, Home aur /live par ek jaisa (#201).
- [ ] No-ball batter ki ball mein ginti hai; pehla over 0.1 se 0.6; wicket ke baad partnership sahi jori ki.
- [ ] Ball ko wicket mein edit karna mana hai; wicket Undo se.
- [ ] Super over: batters aur bowler sahi teams ke.
- [ ] Scorer ko "Reset" na dikhe; owner, admin, manager ko dikhe (#98, 28 Nov se live; jaanch baqi hai).

**Clubs aur tournaments**
- [ ] Club ka sign-up ek hi club banata hai (#144).
- [ ] Match request: bhejna, accept, decline (#151). Mehman club apni XI khud lagaye (#148).
- [ ] Tournament invite: accept, decline (#153). Ek team wala club tournament shuru kare (#157).

**Forms, Admin, pages**
- [ ] "?" madad khule; number khali ho to WhatsApp button na dikhe (#184).
- [ ] Khilari ka sign-up: har ghalti apne field ke neeche (#196).
- [ ] Admin: teams, players, events, rankings khulein aur save par toast aaye (#198).
- [ ] 360, 768 aur 1280 par, light aur dark. Ads ka koi dabba nahi.

**Sirf agar merge hua**
- [ ] `fix/admin-forgot-password-email`: pehle `npm run mail:test` (runbook §8), phir Admin se "Forgot password": email aaye, link ek hi dafa chale, log mein link na ho.
- [ ] `chore/dependency-security`: sign-up, tasveer upload, email aur live scoring ek ek dafa.

## 10. Jo verify nahi hua

- VPS par kuch bhi: `.env`, nginx, disk ki jagah, purane indexes, backup ka timer.
- 62 PR ek saath asli data par. Har PR ki CI alag alag hari thi.
- Off-site backup ka restore test (T0.9).
- Rollback `225036a` par, naye data ke saath.
- Asli e2e (`npm run test:e2e`) is master par: 24 Dec ko local par nahi chalayi.
