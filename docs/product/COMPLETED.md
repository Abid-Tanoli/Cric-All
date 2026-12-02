# Mukammal kaam

[05-IMPLEMENTATION-PLAN.md](05-IMPLEMENTATION-PLAN.md) ke jo task **mukammal** ho jayen, un ki row wahan se **hat kar** yahan aati hai. Bugs bhi [06-BUGS-AND-RISKS.md](06-BUGS-AND-RISKS.md) se yahan aate hain. Tafseeli tabdeeliyan [CHANGELOG.md](../../CHANGELOG.md) mein hain.

## Mukammal ka matlab
Teeno sharten poori hon:
1. PR **master mein merge**.
2. **Live par deploy**.
3. Plan ki **"Mukammal jab"** shart live par dekh li gayi.

Sirf code likha ya PR khula ho to task plan mein hi rahe, halat `TAYYAR`.

## Row kaise move karein
Malik, ya malik ke kehne par agent:

1. 05 se task ki poori row **kaat kar** neeche "Plan ke tasks" ke jadwal mein lagayen. Agar 06 ka bug band hua to us ki row "Bugs" ke jadwal mein.
2. Naye khane bharein: **Mukammal tareekh**, **PR**, **Commit**, **Deploy**, **Kaise dekha**.
3. 05 mein jo task is ID par `Depend` karte hain, un ka ID na mitayen; ID dekh kar woh yahan mil jayega.
4. CHANGELOG mein `[Unreleased]` ki lines deploy ki tareekh ke heading mein le jayen.
5. Teeno files ek hi commit mein: `docs: complete <ID>`.

Ek task ka kuch hissa reh jaye to woh hissa naye ID ke saath 05 mein rahe, aur mukammal hissa yahan aaye.

## Plan ke tasks

| ID | Kaam | Mukammal tareekh | PR | Commit | Deploy | Kaise dekha |
|---|---|---|---|---|---|---|
| T1.1 | NRR, abandoned points, ek helper (B1–B3) | 28 Nov 2026 | #90 | `fb2526e` | 28 Nov tak (VPS `6d36538`) | `stats:recompute` dry run: 7 match `ok`, Final mein sirf career 4s/6s; backup 17:14; `-- --apply`: 102 player records, ranking positions dobara (Abid ke saath, 28 Nov) |
| T1.2 | `clientBallId`, dohri ball band (B6) | 1 Dec 2026 | #97 | `c803548` | 28 Nov (VPS `6d36538`) | Live, test club (Abid, 1 Dec). Request mein `clientBallId` tha. `score` ko Replay XHR se dobara bheja: `duplicate: true`, reload ke baad score wohi. Undo ke baad `revert-ball` dobara bheja: `duplicate: true`, sirf ek ball wapas. Phone par airplane mode mein ball dali, net aane par wohi ball dobara dali: ek hi ball bani. Do requests ek saath: automated test (live par ikhtiyari). e2e 81/82, naye 4 check pass (1 purana check `master` par bhi fail, 05 §7) |
| T1.3 | Custom overs, ball type, quota (B17) | 2 Dec 2026 | #103 | `8800e0f` | 28 Nov (VPS `6d36538`) | Live, test club (Abid, 2 Dec). Form: "Custom overs" ke saath Overs 7, ball type tape. Overs 51 aur quota 8 (7 se zyada) rad hue. T20 par Overs ka khana nahi dikhta. List mein "Custom · 7 overs". Quota khud 2 overs: teesra over aur lagatar over dono rad hue. Pehli innings 7.0 par khud khatam hui, innings break aaya, target runs + 1. Doosri innings ke baad match khud khatam hua, aur result sahi tha ("balls remaining" 42 balls ke hisaab se). e2e mein 7-over Custom match |
| T3.2 | Engine browser mein chal sakta hai? (jaanch) | 28 Nov 2026 | #104 | `2ed643d` | docs, 28 Nov | Jawab TRD §5.3.1: esbuild browser bundle (32.9 KB) bina error; V8 sandbox (bina Node globals) mein balls aur undo sahi. Sudhaar 1 Dec (#128): adapter plain JSON par `markModified` se toot-ta hai, engine ka undo server ka undo nahi |

## Jaanch mukammal

| Jaanch | Nateeja | Tareekh | Kaise dekha |
|---|---|---|---|
| `stats:recompute` ke baad hundreds | **Sahi.** Scorecards mein theek 7 innings 100+ (Luqman Khan 136, Raheel 154, Ijaz Koistani 100, Wajid 100, Abdul Rehman 116, Ejaz Swati 107, Wali Amber 156); saton players par `hundreds=1`; 94 aur 69 wali innings fifties mein | 2026-11-26 | Live public API: 7 match scorecards aur 126 players (2 pages). Browser mein page dekhna baqi |

## Bugs (06 se)

| ID | Masla | Theek tareekh | PR | Kaise dekha |
|---|---|---|---|---|
| B5 | Idaray ki private fields bina login (`/organizations/roots`, `/tree`, `/:id/children`, `/:id/chain`) | 26 Nov 2026 | #86 | Live API, 27 Nov: `/organizations/roots` sirf public fields deta hai |
| B17 | `Tape Ball` hamesha 8 overs; owner custom overs nahi de sakta | 2 Dec 2026 | #103 | T1.3 ki live jaanch (2 Dec): "Custom overs" ke saath 7-over match shuru se akhir tak chala |
| B22 | `tournamentAwards` ka audit test kabhi kabhi fail | 28 Nov 2026 | #107 | Wajah: `setMOM` ka audit `await` nahi tha; fix ke baad agle 12 PRs ka CI hara |

## Plan se pehle mukammal
`docs/club-owner-journey-audit.md` ke yeh hissay live hain (tafseel CHANGELOG mein):

| Audit PR | Kaam | GitHub PR | Merge |
|---|---|---|---|
| 1 | Match ke baad har raste par recompute | [#81](https://github.com/Abid-Tanoli/Cric-All/pull/81) | 2026-11-24 |
| 2 | Shirt number, role sync | [#80](https://github.com/Abid-Tanoli/Cric-All/pull/80) | 2026-11-24 |
| 3 | Owner squad mein khilari jode | [#79](https://github.com/Abid-Tanoli/Cric-All/pull/79) | 2026-11-24 |
| 4 | Owner image upload, compression | [#82](https://github.com/Abid-Tanoli/Cric-All/pull/82) | 2026-11-25 |
| 5 | Scorer chunna, toss ki jaanch | [#83](https://github.com/Abid-Tanoli/Cric-All/pull/83) | 2026-11-25 |
| 7 | Team page: live, upcoming, top performers | [#84](https://github.com/Abid-Tanoli/Cric-All/pull/84) | 2026-11-25 |
| 8 | Public club page | [#85](https://github.com/Abid-Tanoli/Cric-All/pull/85) | 2026-11-25 |

PR 85 ke review mein mile masle (B4, B5, B14) plan ke task **T0.1** mein hain.
