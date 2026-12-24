# Bugs aur khatre

25 Nov 2026 tak. Band hone wale bugs (merge + deploy + live par dekha) [COMPLETED.md](COMPLETED.md) mein chale jate hain.

**Saboot:** `CHALAYA` = code chala kar dekha · `PARHA` = code parh kar · `LIVE` = live site par dekha · `REPORT` = doosre session ki report, dobara check nahi.

## 1. Surkh (pehle theek karein)

| ID | Masla | Saboot | Halat |
|---|---|---|---|
| **B1** | NRR ulta jab `teams[1]` pehle batting kare: jeetne wali ka -3, harne wali ka +3 | CHALAYA | MERGED #90, deploy 28 Nov tak; `stats:recompute --apply` 28 Nov. League table par live jaanch baqi |
| **B2** | NRR har innings ko poore overs deta tha: 10 over mein 101 ka chase +0.05, hona chahiye +5.10. Naya qaida: asal balls, all out par poora quota (ICC; Abid ka faisla 26 Nov) | CHALAYA | MERGED #90, deploy 28 Nov tak; `stats:recompute --apply` 28 Nov. League table par live jaanch baqi |
| **B3** | Abandoned match par points nahi | CHALAYA | MERGED #90, deploy 28 Nov tak. Abandoned league match par live jaanch baqi |
| **B4** | Update se data mitna: zod 4 `.partial()` ke bawajood `.default()` lagata hai. Idara, team (chhupi team public ho jati), player (location) | CHALAYA | Idara: MERGED #86 (deploy 26 Nov). Team/player: MERGED #87 (deploy 28 Nov tak). Live jaanch baqi |
| **B6** | Ball dohri lag sakti hai (retry); offline nahi | PARHA | MERGED #97 (retry), deploy 28 Nov. Retry wala hissa live par dekha 1 Dec (T1.2, [COMPLETED.md](COMPLETED.md)). Offline: T3.5 |

**Jab tak B4 deploy na ho, live par na karein:** club page ka public toggle, team edit, Admin ka activate/deactivate. Deploy ke baad (25 Nov 14:33 UTC tak) kisi idaray ka record nahi badla tha.

## 2. Zard

| ID | Masla | Saboot | Halat |
|---|---|---|---|
| B7 | Ball 3 jagah likhi jati hai; `Delivery`/`Ball` fail ho to sirf log, scoring chalti rahe | PARHA | NAYA |
| B8 | Home par live score ghalat team ke saamne (30/0 KHA ka, BAL par dikha) | LIVE | MERGED #92, deploy 28 Nov. Live jaanch baqi |
| B9 | `/live` purani tareekh ka live match nahi dikhata | LIVE, REPORT | MERGED #88, deploy 28 Nov tak. Live jaanch baqi |
| B10 | Aaj khatam hua match `/live` ke kisi tab mein nahi; Results sirf kal ke | REPORT | MERGED #99, deploy 28 Nov. Live jaanch baqi |
| B11 | ~~Players list mein 126 mein se 26 nahi~~ **Bug nahi:** API page 1 par 100, page 2 par 26 deti hai (`totalPages=2`). Frontend ka page 2 dekhna baqi. Role filter ka masla alag se dekhna | CHALAYA (API) | MERGED #101, deploy 28 Nov. Live jaanch baqi |
| B12 | Koi bhi anonymous socket sab ko `match:updateList` bhej sakta tha; khali JOIN se crash | PARHA | MERGED #89, deploy 28 Nov tak. Live jaanch baqi |
| B13 | Ghalat DLS code (istemal nahi hota) | PARHA | MERGED #89, deploy 28 Nov tak (dead code hata) |
| B14 | Team page par club link kabhi nahi banta; private club ke dead links; club page par live match nahi; server error "Not Found" | PARHA, tests | MERGED #86, deploy 26 Nov. Live jaanch baqi |
| B15 | Player merge `officialAwards`, `customAwards`, `replacedBowlerBlock` nahi badalta | REPORT | MERGED #94, deploy 28 Nov. Live jaanch baqi |
| B16 | Admin ka player Delete references check nahi karta; match delete balls peeche chhorta hai | REPORT | MERGED #100, deploy 28 Nov. Live jaanch baqi |
| B18 | Setup do jagah; Wizard "Step 2 of 4" se khulta hai | CHALAYA | NAYA |
| B19 | Reset match/innings scorer ke menu mein "End innings" ke saath | CHALAYA | MERGED #98, deploy 28 Nov. Live jaanch baqi |
| B20 | Phone se verification band; email lazmi | PARHA | FAISLA F3 |
| B21 | Urdu naam ka slug `organization`, `organization-2` | PARHA (test mein yehi umeed) | NAYA |
| B23 | Manual scorecard form innings **team ki tarteeb** se save karta hai, batting ki nahi (`manualScorecardController.js:53`). SF2: Khan Associates ne pehle batting ki, magar `innings[0]` Young Star hai, is liye scorecard ulta dikh sakta hai. NRR par asar nahi (T1.1 ke baad hisaab `innings.team` se) | CHALAYA (live API) | NAYA, alag task |
| B24 | Naranji par safed text 2.84:1; 1,089 jagah text ≤ 11px | CHALAYA | Tokens + components MERGED #96 (T2.2), deploy 28 Nov; purane pages par asar T2.3–T2.6 mein |
| B25 | Blog: `blogsController.js:15` `category` se filter karta hai magar `Blog.js` mein `category` field nahi; `Blog.isLive` sirf badge hai, publish ka asal gate nahi | PARHA | NAYA (T5.8 se pehle) |

## 3. Data jo malik ne dekhna hai
0.4 session ki 24 rows ki list (logon ke naam hain, is liye yahan nahi). Khulasa: 4 placeholder khilari (**delete nahi, merge**), 1 match 20 Nov se LIVE, 1 test player, 1 adhoora idara, kuch spelling. Har row par alag ijazat, pehle backup.

## 4. Khatre

| # | Khatra | Bachao |
|---|---|---|
| K1 | 4 credentials rotation list mein | Malik rotate kare, `docs/pre-launch-rotation-checklist.md` |
| K2 | Off-site backup ka code merge (#74) magar setup nahi: rclone remote `cricalldrive` nahi bana, `OFFSITE_*` set nahi, pehla off-site backup aur restore test nahi. Repo ki systemd units `/opt/cricall/Backend` kehti hain (`Backend/backup/*.service:10-11`), VPS par `/home/abid/cric-all/Backend` chahiye | Tri-series se pehle poora + ek dafa restore test; passphrase sirf password manager mein |
| K3 | Pehla asli live-scored muqabla hi tri-series | Practice series ([07](07-TRI-SERIES.md)) |
| K4 | Do agents ek folder mein (pehle takra chuke hain) | Ek task = ek worktree |
| K5 | 12 files uncommitted | Jald branch par commit |
| K6 | Bachon ka data bina qaide | R22 se pehle schools nahi |
| K7 | Nayi scoring screen User **aur** Admin par | Flag + purani screen |
| K8 | Email spam/SPF/DKIM test baqi (chat ke mutabiq) | Asli inbox mein test |
| K9 | Ek hi VPS | Backup, aur match ke din deploy band |

## 5. Pending branches (24 Dec)

| Branch | Kya | Tests |
|---|---|---|
| `fix/innings-break-batters` | B26 ka baqi: bowler, aur read-only jaanch | 14 scoring files, 202 pass |
| `fix/admin-forgot-password-email` | B29 | 5 files, 69 pass |
| `chore/dependency-security` | B30 | Backend 1,267, User 958, Admin 201 pass; lint aur build theek |
| `fix/e2e-ball-scenario` | B31 | Tally, report aur scenarios pass; asli e2e nahi chali |

## 6. 24 Dec ki jaanch

| ID | Masla | Saboot | Halat |
|---|---|---|---|
| B26 | Innings break ke baad Live tab pichhli innings ke batters dikhata tha, aur server fielding team ke batter ya batting team ke bowler se ball le leta tha | CHALAYA | Batters MERGED #201. Bowler: `fix/innings-break-batters`. Purane matches ki read-only jaanch: `checkWrongTeamScorecards.js`, VPS par chalani baqi |
| B27 | Khatam match par "Live", aur sirf ek team ka score | CHALAYA | MERGED #201: match page, Home aur /live ek hi helper se (`matchRow.js`) |
| B28 | nginx ke peeche sab visitors ki login ki had ek thi, aur 5 minute ki had pehle khul jati thi | CHALAYA | MERGED #202, deploy baqi. nginx ki jaanch: runbook §13 |
| B29 | Admin ka "Forgot password" email nahi bhejta tha; link production ke log mein likha jata tha | CHALAYA | `fix/admin-forgot-password-email`. `ADMIN_URL` aur SMTP chahiye |
| B30 | `npm audit` (live hissa): Backend 12 (3 critical), User 10, Admin 7 | CHALAYA | `chore/dependency-security`: 2, 6 aur 5 baqi, critical koi nahi. Baqi list neeche |
| B31 | Purana ball-by-ball e2e scenario naye qaidon se nahi milta tha (no-ball ki ball, chase ka khatma) | CHALAYA | `fix/e2e-ball-scenario`, sirf test |
| B32 | Models ke indexes server start par nahi bante (`db.js` ka `bufferCommands: false`), aur koi ghalti nahi dikhti. Email, phone, invitation aur community wale alag code se bante hain. Baqi `unique` indexes (jaise membership) VPS par na hon to dohri rows ruk nahi sakti | CHALAYA (khali database). VPS ki halat maloom nahi | NAYA, OpenCode ko diya (24 Dec): [OPENCODE-HANDOVER.md](../OPENCODE-HANDOVER.md). `Tournament.name` par faisla Abid ka |
| B33 | "Innings khatam" ki request dobara pohanche (kamzor net) jab doosri innings shuru ho chuki ho, to match wapas innings break mein chala jata hai. Score nahi jata. "Agli innings shuru" dobara bhejne par 400 aata hai | CHALAYA (test) | NAYA, OpenCode ko diya (24 Dec): [OPENCODE-HANDOVER.md](../OPENCODE-HANDOVER.md) Brief 7a, hal aazmaya hua |

### npm: jo jaan boojh kar nahi badla

| Package | Kahan | Kyun nahi |
|---|---|---|
| `react-router` 6 → 7 | Admin | Major. Ghalat link se bahar bhejna aur bhari URL par atakna |
| `zod` 3 → 4 | Admin | Major. Sirf Admin ke apne form jaanchta hai |
| `xlsx` | Backend | npm par theek version nahi. Sirf Admin ka bulk import use karta hai; anjaan file na chalayein |
| `vitest` → 5, `jsdom` → 31, `mongodb-memory-server` → 12, `vite-plugin-pwa` (npm purana 1.1.0 kehta hai) | Sirf tests aur build | Major, aur live site par nahi jate |
| `react-router` 7 | User | Ghaltiyan sirf server-side rendering ki hain; hum nahi karte |
| `ws`, `engine.io-client` | User, Admin | Browser apna WebSocket use karta hai |
| `semver`, `terser`, `source-map-js`, `cross-spawn`, `fast-uri`, `serialize-javascript`, `follow-redirects` (Backend) | Andar ke tools | Sirf hamari apni files ya tests par chalte hain |
