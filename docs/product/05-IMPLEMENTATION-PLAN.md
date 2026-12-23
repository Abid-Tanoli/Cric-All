# Implementation plan

Size (andaza, ek developer + AI agent): **S** 1–2 din · **M** 3–5 din · **L** 1–2 hafte.
Har task = apni branch + apna worktree + tests + PR. Push/merge/deploy malik ki ijazat se.

**Mukammal kaam yahan nahi rehte:** merge + deploy + "Mukammal jab" live par dekhne ke baad task ki row [COMPLETED.md](COMPLETED.md) mein chali jati hai. Kisi `Depend` wale ID ki row yahan na mile to wahan dekhein. Har tabdeeli ki line [CHANGELOG.md](../../CHANGELOG.md) mein.

## 1. Ek nazar

| Marhala | Nateeja | Kul andaza |
|---|---|---|
| **M0 Bharosa** | Data mehfooz, pending kaam live | ~1 hafta |
| **M1 Sahi hisaab** | Tri-series ka table aur scoring darust | ~2 hafte |
| **M2 Asaan bunyad** | International standard design, navigation, forms mein Urdu madad | ~2 hafte |
| **M3 Asaan scoring** | Ek tap, offline | ~4 hafte |
| **M4 Asaan match aur club** | 4 qadam, 2 fields | ~3 hafte |
| **M5 Phailao** | WhatsApp, login, madad, follow | ~5 hafte |
| **M6 Har idara** | School privacy, idaron ki zaroorat | ~5 hafte |
| **M7 Kamai** | Sponsors, Pro | baad mein |

Tri-series ki tareekh par tarteeb: [07-TRI-SERIES.md](07-TRI-SERIES.md) §3.

## 2. Tasks

### M0 Bharosa
| ID | Kaam | Branch | Files | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|---|
| T0.1 | Idara update se data na mite; leak band; club page fixes (B4, B5, B14) | `fix/org-update-data-loss` | **MERGED** PR #86 (`5c12bc2`, 26 Nov), **deploy 26 Nov**. Live API par chalta dikha (27 Nov: `/organizations/roots` sirf public fields deta hai). Baqi: 08 §5 ki jaanch | Deploy ke baad 08 §5 ki jaanch; phir COMPLETED.md | S | — |
| T0.2 | Team/player update se data na mite (B4). **T0.1 ke saath ek hi deploy**; files alag | `fix/update-defaults` | **MERGED** PR #87 (`e630fac`, 26 Nov), **deploy 28 Nov tak** (VPS `6d36538`). Live jaanch baqi | `safeParse({})` = `{}`; chhupi team chhupi rahe; Admin stats update se location na mite | S | — |
| T0.3 | Purani copy, `/live` (B9) | `fix/public-site-leftover-copy` | **MERGED** PR #88 (`8577d58`, 26 Nov), **deploy 28 Nov tak** (VPS `6d36538`). Live jaanch baqi | Live par `/live` aur Home ki copy dekhein | S | — |
| T0.4 | Socket, DLS (B12, B13) | `fix/socket-broadcast-and-dead-dls` | **MERGED** PR #89 (`8385e5e`, 26 Nov), **deploy 28 Nov tak** (VPS `6d36538`). Live jaanch baqi | Live score bina login chale | S | — |
| T0.5 | Home aur `/live` par score sahi team (B8, B10) | `fix/home-score-attribution` | **MERGED** PR #92 (`46ff229`, 27 Nov): B8 · PR #99 (`18e618f`, 28 Nov): B10, Results mein aaj aur kal ke match. **deploy 28 Nov**. Live jaanch baqi | Innings `innings.team` se juri | S | T0.3 |
| T0.6 | Data safai, 24 rows | — | **Faisle ho gaye** (27 Nov): 24 rows manzoor; list ki 6 test/atki records wali rows hatani hain. Backup ka tareeqa PR #93 (`f7e7001`) mein theek hua. VPS par run baqi | Har row par faisla | S | T0.9 |
| T0.7 | Player merge ke baqi fields (B15), delete guards (B16) | `fix/merge-official-awards-refs` | **MERGED** PR #94 (`415b0cd`, 27 Nov): merge ke fields (B15) · PR #100 (`258f20d`, 28 Nov): delete guards (B16). **deploy 28 Nov**. Live jaanch baqi | Test: award wala player sahi mile | M | — |
| T0.8 | Players role filter/pagination (B11) | `fix/players-list` | **MERGED** PR #101 (`5219572`, 28 Nov): sab pages, `playingRole` filter. **deploy 28 Nov**. Live jaanch baqi | 126/126, filter kaam kare | S | T0.3 |
| T0.9 | **Malik:** credentials, off-site backup + restore test, SMTP, `PUBLIC_*_URL` | — | VPS | Restore chala kar dekha | — | — |

### M1 Sahi hisaab (tri-series)
| ID | Kaam | Branch | Files | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|---|
| T1.4 | Points setting owner UI mein | `feat/points-config-ui` | **MERGED** PR #102 (`d8b7450`, 28 Nov), **deploy 28 Nov**. Live jaanch baqi | 3 hindse save, table badle | S | T1.1 |
| T1.5 | Double round + final fixtures | `feat/double-round` | **MERGED** PR #105 (`7e1746f`, 28 Nov), **deploy 28 Nov**. Live jaanch baqi | 3 teams → 6 + final | S | — |
| T1.6 | Reset ko scorer se chhupana (B19) | `fix/scorer-danger-actions` | **MERGED** PR #98 (`fb515e0`, 28 Nov), **deploy 28 Nov**. Live jaanch baqi | Scorer: nahi dikhta, API 403 | S | — |
| T1.7 | Practice series | — | 07 §4 | Kaghaz = app | M | T1.1–T1.3 |
| T1.8 | Socket: scoring rooms login ke saath; live dekhna anonymous hi rahe | `feat/socket-scoring-auth` | `Backend/src/socket/socket.js`, scoring ka socket join (`Frontend/Shared/scoring`). **Faisla baqi** (28 Nov): aaj koi scoring room nahi; kaun se events sirf scorer ko jayein | Bina login live score aata hai; bina token scoring room join rad; scorer ka room chalta hai | M | T0.4 |

### M2 Asaan bunyad
| ID | Kaam | Branch | Files | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|---|
| T2.1 | Forms mein Urdu madad (R1) | `feat/form-urdu-help` | TRD §3, 09; kit ka `UrduHint`, `Shared/copy/formHelp.js` | Har MUST form field par Urdu line; public pages aur scoring mein Urdu nahi | S | T2.2 |
| T2.2 | Rang, text, button ke qaide (B24) | `feat/readable-ui` | **MERGED** PR #96 (`c15ee7e`, 28 Nov), **deploy 28 Nov**. `Shared/styles/theme.css` + naye `Shared/ui/{BigButton,Sheet,Card,Field}.jsx` (yeh chaar files baad mein kit ne le leen aur #192 mein hat gayin; `.ui-*` classes theme.css mein baqi). Screenshots baqi | Naye components par axe saaf; screenshots | M | — |
| T2.3 | Bottom navigation, Home, flag `VITE_SIMPLE_UI` (R2) | `feat/simple-nav` | **MERGED** PR #115 (29 Nov), **deploy 30 Nov**. Live jaanch baqi. Neeche 4 buttons + header mein "More" sheet: `App.jsx`, `Header.jsx`, naye `BottomNav.jsx`, `siteSections.js`. Naya Home alag kaam T7.4 ([10-LOCAL-BROWSE](10-LOCAL-BROWSE.md)) | 03 §5; flag band = purana | M | T2.1, T2.2 |
| T2.4 | Owner 9 tabs → 3 | `feat/simple-dashboard` | **MERGED** PR #112 (29 Nov), **deploy 30 Nov**. Live jaanch baqi. `MyOrganization.jsx`, naye `organization/{OrgHome,SimpleOrgDashboard}.jsx`; flag `simpleUi` (`VITE_SIMPLE_UI`) isi PR mein aaya, T2.3 bhi yahi istemal karega | Har purani cheez "More" mein milti hai; permissions wohi | M | T2.3 |
| T2.5 | Lists halki (Teams, Series, Players) | `feat/simple-lists` | pages | 03 §6.9 | S | T2.2 |
| T2.6 | Match page: dono score upar, 3 tabs | `feat/simple-match-page` | `Match.jsx` | 03 §6.8 | M | T2.2 |

### M3 Asaan scoring
| ID | Kaam | Branch | Files | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|---|
| T3.1 | `recordBall(payload)` alag karna (refactor, rawaiya wohi) | `refactor/record-ball` | `useMatchScoring.js` | Purane tests + e2e bina tabdeeli pass | M | T1.2 |
| T3.3 | SimpleScorer: pad, Undo, extras (R5, R6) | `feat/simple-scorer` | `Shared/scoring/simple/*` | 360×640 bina scroll; aam ball 1 tap; 08 §3 kaam 4–5 | L | T3.1, T2.2 |
| T3.4 | OUT sheet, agla bowler, strike | `feat/simple-wicket` | usi folder | OUT 3 taps; tamam dismissal tests | M | T3.3 |
| T3.5 | Offline queue + sync (R7) | `feat/offline-scoring` | `Shared/scoring/offline/*`, server session | 08 §2 Offline | L | T1.2, T3.2, T3.3 |
| T3.6 | Mashq mode, awaaz, vibration, wake lock | `feat/scorer-practice` | simple/ | Record mein kuch nahi jata | M | T3.3 |

### M4 Asaan match aur club
| ID | Kaam | Branch | Files | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|---|
| T4.1 | Club 2 fields (R3) | `feat/simple-club` | `CreateOrganization.jsx` | 1 screen, Urdu madad ke saath | S | T2.1 |
| T4.2 | Match 4 qadam, pichli XI (R4) | `feat/quick-match` | TRD §4.5 | 2 minute mein (08 §3 kaam 3) | L | T1.3, T2.2 |
| T4.3 | 2–11 khilari (R15) | `feat/flexible-side` | TRD §4.3 | 6 par 5 wicket = all out; e2e | M | F7 |
| T4.4 | Bahar ki team: chhupi guest Team + khilari (R14) | `feat/guest-opponent` | **MERGED** PR #125 (`bfdbbea`, 30 Nov), **deploy 30 Nov**. Live jaanch baqi. TRD §4.4 | `isGuest: true`, `isPublic: false`; rankings, team directory, search, club teams aur har public list se bahar; match page par naam dikhe | L | T4.2 |
| T4.5 | Purane Setup XI/Wizard hatana | `chore/remove-old-setup` | — | 1 tournament naye par chal chuka | M | T4.2, T3.3 |

### M5 Phailao
| ID | Kaam | Branch | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|
| T5.1 | Match/tournament share card + WhatsApp (R12) | `feat/share-match` | Crawler test | M | T0.9 |
| T5.2 | Sitemap, meta, JSON-LD. Per-route meta, canonical aur Organization JSON-LD **MERGED** PR #110, noindex #111, `/news` meta #113, dynamic sitemap #114, **deploy 30 Nov**. Server meta (WhatsApp/Facebook preview) aur JSON-LD types: design D5 **MERGED** PR #152, deploy aur nginx (runbook §11) baqi. Player pages sitemap se bahar (faisla 21 Dec) | `feat/seo-public` | Sirf public records | M | — |
| T5.3 | Madad `?`, audio, WhatsApp help (R13, R17) | `feat/help` | Har MUST screen par | M | F4 |
| | *22 Dec 2026:* "?" aur "Ask on WhatsApp" bane (`feat/whatsapp-help`, #184): club banana, Matches, match setup, scoring. Tasveerein aur Urdu awaaz (R17) baqi | | | | |
| T5.4 | Scorer QR/link (R18) | `feat/scorer-invite` | 2 tap mein scorer lage | M | — |
| T5.5 | Phone login (R16) | `feat/phone-login` | Code aaye, had lage | M | F3 |
| T5.6 | Email notifications: **sirf email, push nahi** (R20) | `feat/email-notify` | Match shuru/khatam, scorer chuna gaya; 1 waqia = 1 email; unsubscribe | M | T0.9 (email test) |
| T5.7 | Badges + player card (R19) | `feat/player-card` | Share card | M | T5.1 |
| T5.8 | Gallery/khabrein (R23) | `feat/org-media` | `publish_content` se | L | — |

### M6 Har idara
| ID | Kaam | Mukammal jab | Size | Depend |
|---|---|---|---|---|
| T6.1 | Bachon ki privacy (R22): pehle design, phir code | 08 §2 Privacy | L | Malik ki manzoori |
| T6.2 | `orgType` ek sach; academy, league shamil | Har type register → team → match | M | — |
| T6.3 | Event/Incubation/Handler UI se chhupana (F8) | Purane links chalein. **Handler hissa MERGED** PR #115 (29 Nov), deploy 30 Nov: "My Dashboard" link nahi, `/dashboard` → My club, `?legacy=1` purana page. Event/Incubation baqi | M | F8 |
| T6.4 | Departments/branches dashboard | University aur NGO pilot | L | T6.2 |
| T6.5 | Tournament mein team ki darkhwast (R21) | Apply → approve | L | — |

### M7 Kamai (baad mein)
Sponsor org/overlay + report · Pro flags · AdSense sirf public (scoring aur minors par nahi) · payment demand sabit hone par.
AdSense ki jagah design D6 (#154) mein ban gayi, ads band hain. Player pages par ads nahi (faisla 21 Dec): school ke khilari minors ho sakte hain. Ads on karna [HANDOFF](HANDOFF.md) Prompt 6 hai.

### M8 Local browse (Cricinfo se seekh, [10-LOCAL-BROWSE.md](10-LOCAL-BROWSE.md))
| ID | Kaam | Mukammal jab | Size | Depend |
|---|---|---|---|---|
| T8.1 | `LevelChips`: level ka chip filter (`?orgType=`) Matches, Players, Rankings par. **MERGED** PR #117 (29 Nov), deploy 30 Nov | `<select>` ki jagah 48px chips, URL se share | S | T2.3 |
| T8.2 | Tournaments aur Teams par level chips. **MERGED** PR #117 (29 Nov), deploy 30 Nov | Backend `orgType` pehle se | S | T8.1 |
| T8.3 | Umar ke chips (Under-19 waghera): Matches, Teams aur Tournaments par chips; `/matches`, `/teams`, `/tournaments` aur `/events` par `?ageGroup=`. **MERGED** PR #120 (29 Nov), deploy 30 Nov | Backend `ageGroup` filter + chips | M | T8.1 |
| T8.4 | Home: CricAll ka apna design (hero, live cards, coming up, results, level tiles). **MERGED** PR #118 (29 Nov), deploy 30 Nov | 10 §3.1 | M | T2.3 |
| T8.5 | Rankings level ke hisaab se, rating formula | 10 §3.5 | M | T8.1 |
| T8.6 | "Scorecard only" label. Home mein **MERGED** PR #118; Matches list mein **MERGED** PR #120; deploy 30 Nov | Haath ke scorecard wale match pehchane jayen | S | — |
| T8.7 | Matches tournament ke naam se group. **MERGED** PR #120 (29 Nov), deploy 30 Nov | 10 §3.2 | S | — |
| T8.8 | Home par Community ka hissa. **MERGED** PR #118 (29 Nov), deploy 30 Nov | 10 §3.6 | S | T8.4 |

## 3. Pehle 10 qadam (tarteeb)
`T0.1 → T0.2 → T0.3 → T0.4 → T0.9 → T1.1 → T1.2 → T1.3 → T1.6 → T1.7`
Saath saath chal sakta hai (files alag): **T2.2** (phir T2.1 us par).
Ek saath **nahi**: T1.2 + T3.1 (dono `useMatchScoring.js`) · T1.1 + T1.5 (dono `tournamentService.js`) · T0.3 + T0.5 + T2.3 (`Home.jsx`) · T1.2 + T1.3 + T4.3 (`Match.js`).

## 4. Har task ka taiyar prompt
Agent ko yeh den, `<...>` bhar kar:

```text
TASK <ID> - <kaam>. Read docs/product/05-IMPLEMENTATION-PLAN.md row <ID>, and only
the sections of 02-TRD.md / 03-UI-UX.md / 06-BUGS-AND-RISKS.md it points to.

Run `git fetch origin` and create a NEW worktree from origin/master on branch <branch>.
Work only there. Never push to master, never force-push, never merge, never deploy.
Never connect to a live database; use in-memory Mongo or local `cric-all-e2e` only.

STEP 1  Inspect and report briefly: current behaviour, files you will touch, risks.
        If the docs and the code disagree, stop and say so.
STEP 2  Write the failing test first. Update endpoints are tested THROUGH the zod
        validator, not by calling the controller directly.
STEP 3  Smallest safe change. No unrelated refactors.
STEP 4  Run the affected suites, then the full suites in 08-TEST-PLAN.md section 1.
        Paste exact pass/fail totals. Say plainly what you did not run.
UI work: English UI; Urdu helper text only in forms, confirmations and errors (TRD
        section 3). Screenshots at 360x640, 375x812 and 1280 wide; the checklist in
        03-UI-UX.md section 9; everything behind VITE_SIMPLE_UI.
CHANGELOG Add one line for this change under [Unreleased] in CHANGELOG.md, in the right
        group (Added / Changed / Fixed / Security / Removed / Maintenance / Documentation).
        Do NOT move rows to docs/product/COMPLETED.md: that happens only after deploy.
FINISH  Commit on <branch>. Report: changed files, test totals, how to test by hand,
        rollback, deploy notes, what you guessed, what you could not verify.
DONE WHEN: <"Mukammal jab" column>
```

## 5. Merge aur deploy
1. CI teeno hare → malik review → "Create a merge commit".
2. Deploy se pehle backup; match ke din deploy nahi (`docs/vps-deploy-runbook.md`).
3. Data badalne wali script: dry-run → malik dekhe → backup → `--apply`. Points/stats (`stats:recompute`): dry-run **local copy par**, diff Abid ko, phir production par backup ke baad.
4. Deploy ke baad 5 minute: health, login, ek match page, ek club page.
5. Deploy theek chale aur "Mukammal jab" live par dikh jaye: CHANGELOG mein `[Unreleased]` → us din ki tareekh, aur task ki row 05 se [COMPLETED.md](COMPLETED.md) mein (tareeqa wahan likha hai). Ek commit: `docs: complete <ID>`.

## 6. Aaj ki reports kahan gayin

| Report | Ab yahan |
|---|---|
| Scope aur roadmap | 01, aur yeh file |
| Club page review (0.1) | B4, B5, B14 → T0.1, T0.2 |
| 0.2, 0.3, 0.4 sessions | T0.3, T0.4, T0.6; B8–B13, B15, B16, B23 |
| Tri-series jaanch | 07; B1–B3, B17 → M1 |
| claude.ai chat ka plan | M1 (scoring), T0.9 (backup, email, password), T5.8 (media), T4.4 (opponent), T1.8 (socket login) |
| Database / Supabase | **Faisla baqi** (Abid alag se batayega). Is plan mein shamil nahi |
| UI/UX naap | 03, M2–M4 |

## 7. Progress
Merge ke baad halat `TAYYAR → MERGED`; deploy aur jaanch ke baad row COMPLETED.md mein. `LIVE` halat yahan nahi rehti. Aaj (27 Nov): T0.1, T0.2, T0.3, T0.4, T1.1 MERGED · T0.5 MERGED, B10 baqi · T0.7 MERGED, B16 baqi · T0.6 faisle ho gaye, VPS run baqi · T0.1 live API par chalta dikha, baqi ka deploy nahi dekha · baqi NAYA.

28 Nov: PR #96 (T2.2), #97 (T1.2), #98 (T1.6) khule, CI hara, merge baqi · TAYYAR, PR khule: B10 #99, B16 #100, T0.8 #101, T1.4 #102, T1.3 #103, T1.5 #105 · T3.2 ka jawab TRD §5.3.1 (#104) · T1.8 faisla baqi · e2e ka check "scoring alone does not settle the match" PR #45 (`5f62888`) se `master` par fail: target poora hone par engine match khud mukammal karta hai; check badlein ya engine, faisla malik.

28 Nov: **deploy** (VPS `40d4be8` → `6d36538`): #87–#108 live (#86 pehle se, 26 Nov). T1.1 ka `stats:recompute -- --apply` (backup 17:14) ho gaya: T1.1 aur T3.2 [COMPLETED.md](COMPLETED.md) mein. Baqi MERGED tasks live jaanch ke baad wahan jayenge.

29 Nov (raat): SEO ke PR #110, #111, #113 MERGED (T5.2 ka hissa); #114 (dynamic sitemap) khula · T2.4 PR #112 aur T2.3 + T6.3 (handler hissa) PR #115 khule · Cricinfo ka mutala [10-LOCAL-BROWSE.md](10-LOCAL-BROWSE.md) aur naya M8 · launch ke liye [CLUB-HANDOVER](../launch/CLUB-HANDOVER.md) aur [SOCIAL-LAUNCH-KIT](../launch/SOCIAL-LAUNCH-KIT.md).

29 Nov (sham): malik ki ijazat ("han dono kardo") se merge train: #112 (T2.4), #115 (T2.3, T6.3 handler), #117 (T8.1, T8.2), #118 (T8.4 apna design, T8.6 Home, T8.8), #116 (docs) MERGED, har ek CI hara. Master `df7a2f4`. Deploy baqi (backend + user-frontend). Malik ka qaida: Cricinfo sirf seekhne ke liye, copy nahi.

29 Nov (der raat): #120 (T8.3, T8.6 Matches list, T8.7), #121 (Player ya Google account apna club bana sake) aur #122 (handoff) MERGED, har ek CI hara. Master `417143a`.

30 Nov: #123 (Backend `multer` 2.5.0), #125 (T4.4 bahar ki team) aur #124 (runbook aur backup units `~/cric-all` par) MERGED, CI hara. Office PC par `417143a` ke tests: Backend 1183 pass + 1 skip (sirf Linux wala), smoke 4/4, User 604, Admin 180. **Deploy** (VPS `6d36538` → `b3249e7`): #109–#125 live, `backend` aur `user-frontend` naye bane, admin wahi raha (Admin/Shared nahi badle). Live API ki jaanch pass: health `dbConnected`, `/live` canonical, `/login` noindex, sitemap, `?ageGroup=`. Phone ki jaanch baqi; us ke baad MERGED tasks [COMPLETED.md](COMPLETED.md) mein jayenge.

1 Dec: T1.2 ki live jaanch pass (Abid, test club). Wohi ball ya undo dobara bhejne par `duplicate: true` aaya, aur score mein ek bhi ball zyada nahi hui. T1.2 [COMPLETED.md](COMPLETED.md) mein. B6 ka offline hissa T3.5 mein baqi. TRD §5.3.1 mein T3.5 ke liye 4 sudhaar (#128).

2 Dec: T1.3 ki live jaanch pass (Abid, test club). 7-over Custom match shuru se akhir tak chala: innings 7.0 par khud khatam hui, bowler ka quota 2 overs par ruka, aur result sahi aaya. T1.3 aur B17 [COMPLETED.md](COMPLETED.md) mein.

2 Dec: **deploy** (VPS `b3249e7` → `0781567`, `backend`, `user-frontend` aur `admin-frontend` teeno naye bane): #126–#135 live. Polish round: #127 (naye version ka banner, tab khud reload nahi hota), #129 (shared UI kit, har andar ke page par Back, saaf logo), #130 (phone, tablet, desktop layouts), #131 (tournament format wizard, knockout ka fix), #135 (header, Home, match header, team, club, Players aur club dashboard kit par). Backend: #133 (tests kabhi `Backend/.env` nahi parhte). Docs: #126, #128, #132, #134. #135 ki branch par tests: User 658, Admin 179, dono build pass. Live jaanch: `/api/health` mein `dbConnected: true`, live bundle `20261202.1206` mein naya kit, phone (375px) par Home naye kit mein; sign in wale hisse (My club, Admin) phone par dekhna baqi ([HANDOFF](HANDOFF.md) §4).

7 Dec: **deploy** (VPS `0781567` → `47dbbbe`, `user-frontend` aur `admin-frontend` naye bane, dono par build `20261207.1353`): #136–#138 live. Brand refresh (route B, "Tape Ball"), #137: naye rang aur fonts (Tape Yellow sirf fill, Night Ink text ke saath; Boundary Blue links; Atkinson Hyperlegible Next, Barlow Semi Condensed), emojis ki jagah ek icon set, har screen par ek navigation (phone par 5 tabs, tablet rail, desktop header), 14px se chhota text nahi, CricAll logo naye rangon mein, har page shared rangon par, aur axe/Lighthouse ki jaanch ke fixes (axe 1,073 → 3, accessibility 96–100). #138: `docs/brand` (research, brief, plan, user test kit). Backend, `.env` ya migration nahi. Baqi: phone par jaanch (HANDOFF §4) aur 5 users / dhoop wala test ([06-USER-TEST-KIT.md](../brand/06-USER-TEST-KIT.md)).

8 Dec: **deploy** (VPS `47dbbbe` → `225036a`, sirf `user-frontend` naya bana, build `20261208.1010`): #139–#140 live. #140: Home ke live card par jis team ne abhi batting nahi ki, us ke aage "Yet to bat", 0/0 nahi; Home aur Matches ek hi check (`startedInnings()`, `utils/matchHelpers.js`) istemal karte hain. 20 Nov se "live" atka hua match (Baldia Zalmi v Khan Associates) deploy se pehle band ho gaya.

8-11 Dec: design plan [07-DESIGN-ARCHITECTURE.md](../brand/07-DESIGN-ARCHITECTURE.md) (#142, 23 purani files ki safai ke saath) aur us ke marhale D0 #143, D1 #145, D2 #147, D3 #149, D4 #150 MERGED. 8 Dec ki har org type wali QA ke gaps: #144 (sign-up par ek hi club), #146 (scoring innings ki tarteeb mein), #148 (club vs club fixture visiting club ko), #151 (doosre CricAll club ki team se match ki request) MERGED. Koi deploy nahi.

12-15 Dec: D5 #152 (har public link ka apna title, description aur tasveer; T5.2 ka hissa), D6 #154 aur #155 (ads ki jagah har screen ke liye, ads band), #153 (tournament mein doosre club ki team sirf us ke accept par), #156 (player, team, club page load par nahi hilte), #157 (ek team wala club tournament bana sake) MERGED, CI hara. 16 Dec: #158 (scoring ke chhote bugs: tez tap, no-ball ball faced, FoW over, "c Fielder b Bowler", card par overs) #160 (crease par khade batters scorecard par) aur #161 (wicket ke baad partnership sahi jori ke neeche) MERGED, master `ce60039`. VPS band, is liye **deploy baqi** (rollback point `225036a`); deploy ke saath nginx ka ek baar ka kaam (runbook §11). Design plan ke §10 paimane (ratchet 0, Lighthouse, axe, 5 users) aur D4 ka baaqi: [HANDOFF](HANDOFF.md) Prompt 7 aur 8.

16-18 Dec: yeh sab MERGED hua, CI hara, master `b557a12`. Deploy ab bhi baqi hai (VPS band).
- **Scoring aur match page:**
  - #162: head-to-head average mein asli em dash.
  - #165: wicket ke baad koi stand "current" nahi.
  - #168: commentary overs 0.1-0.6, naya batter crease par.
  - #171: ball edit karne ke baad innings sahi. Wicket sirf Undo se; edit 409 `EDIT_WICKET_USE_UNDO` deta hai.
  - #173: Analytics wheel ka Total light mode mein nazar aata hai.
- **D4 ka baaqi:**
  - #163: Members "Adding…".
  - #164: roots API 400.
  - #166: club dashboard kit par.
  - #167: Account, My players, club settings template E par.
  - #169: Admin `TeamProfile.jsx` hataya.
  - #170: Admin lint `.jsx` bhi dekhta hai.
  - #172: CHANGELOG links.
  - Admin ke hath bane buttons wala kaam Abid ne 17 Dec ko chhor diya. Ratchet ab bhi ginti neeche hi jaane deta hai.
- **Bekaar purana match view:** #174 aur #175 ne hataya.
