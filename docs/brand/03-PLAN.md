# CricAll brand refresh: plan

Tareekh: 2 Dec 2026 · Branch `feat/brand-refresh` (worktree `.worktrees/brand-refresh`, `origin/master` `916dfbe` se)
Research: [01-RESEARCH.md](01-RESEARCH.md) · Brief: [02-BRAND-BRIEF.md](02-BRAND-BRIEF.md) · Visual board: `docs/brand/brand-directions.html` (artifact link chat mein)

**Agla qadam (8 Dec 2026):** live site ki jaanch mein har page alag bana nikla. Ek dhancha (tokens → kit → patterns → templates), har device ke liye ad zones aur SEO ka plan: [07-DESIGN-ARCHITECTURE.md](07-DESIGN-ARCHITECTURE.md).

**Halat (3 Dec 2026):** Marhala 2 (tokens + fonts) ho gaya, branch `feat/brand-tokens`. Us mein emojis ki jagah ek icon set (Lucide, `<Icon name>`) bhi aa gaya, aur ek test naye emojis rokta hai. Purani bekaar docs `chore/docs-cleanup` branch par hata di gayin.

**Marhala 3 mukammal (3 Dec 2026, branch `feat/brand-navbar`, `feat/brand-tokens` ke upar):** 3.1 AppShell, 3.2 phone ke 5 tabs + More sheet (theme switch yahan), 3.3 tablet rail, 3.4 desktop header (links, More menu, account menu), 3.5 live match ho to Matches par laal nuqta (har minute check), 3.6 match page par score header guzar jaye to tabs ke neeche chhoti score patti, 3.7 scoring par navbar nahi, 3.8 Admin sidebar naye rang, Lucide icons aur hisson (headings) ke saath. Saath mein Matches, Teams, Tournaments aur Players ke filters ek patli line (selects + Place + Clear filters) mein; chips ke dher aur filter sidebar khatam. Ek purana bug bhi theek: `html/body/#root` par `overflow-x: hidden` ki wajah se upar ki bar kisi page par chipakti nahi thi; ab `clip`. **Marhala 4 ke liye:** footer ke Legal links 9px; 360px par `p` ko 11-13px karne wala rule Admin mein bhi lagta hai. (Dono Marhala 4 mein theek.)

**Marhala 4 mukammal (4 Dec 2026, branch `feat/brand-responsive`, `feat/brand-navbar` ke upar, commit `bbba4cb`):** 4.1 breakpoints skill mein; 4.2 dono apps ke global font rules (h1-h3/p/td/li aur 360px wale chhote rules) khatam, takreeban 2,500 jagah chhota text 14px (`text-sm`) par; 4.3 Home live card, Matches row, match header aur score summary `@container`; 4.4 `text-score-row` (20-28px), `text-score` (24-32px), `text-score-hero` (32-56px), clamp + cqi; 4.5 Home par live matches 768 se do column; 4.6 `phone-landscape:` variant: leta phone scoring par score aur pad saath saath, runs/extras aur Wicket/Submit upar. Jaanch: 21 User + 6 Admin pages, 360/412/768/1024/1280/1440 par 14px se chhota text 0, sideways scroll 0. Saath mein theek: Admin scoring ki Wicket/Submit patti phir chipakti hai (Admin Layout ka `overflow-x-hidden`), team page ka naam dark mode mein nazar aata hai, Matches par na khele team ka "0/0" nahi.

**Community nav mein (4 Dec 2026, aap ka faisla, isi branch par):** Admin → Community switch ON ho to desktop header mein Teams aur Players ke saath seedha link aur phone/tablet ki More sheet mein sab se upar, chahe ek bhi post na ho. Switch OFF to chhupa. Neeche ke 5 tabs wahi.

**Marhala 6 ke liye notes (Marhala 4 mein dekhe):** scoring ground (CricketGround) ke labels chhote, 6.4 mein naya design; Tournaments aur Community page par abhi bhi pill chips (FilterBar par lana); uppercase/tracking wale labels 14px par bhaari lagte hain; team page hero safed text maan kar chalta hai, halka team rang ho to text ka rang rang se nikalna; Install app button purane style (uppercase) mein; Club page 768 par data na hone ki wajah se nahi dekha.

**Marhala 5 mukammal (4 Dec 2026, aap ka faisla: "logo mera wala he rakho bas color change krdo"; branch `feat/brand-logo`, commit `a0594a5`):** designer ki jagah aap ka apna logo hi rakha, sirf rang naye: Tape Yellow bat aur globe, laal gaind, Night Ink lakeeren, Night Ink tile par (header, rail, footer, login, Admin sidebar). Home screen icons, tab icon, link preview image aur browser bar Night Ink; Admin icon badge Boundary Blue; offline page par peela Retry button. Is liye F2 ab "(d) apna logo, naye rang" hai aur 1.3 (designer logo) ki zaroorat nahi rahi.

**Marhala 6 ka pehla bara hissa (4 Dec 2026, branch `feat/brand-pages`, `feat/brand-logo` ke upar, commit `68a6e7d`):** dono apps mein takreeban 3,000 purani rang classes (grey, red, green, blue, orange, `#hex`) shared tokens par; purane gradient banner flat Night Ink (`bg-night`, naya token) ya saada surface; faaslay wale capital labels khatam. Tournaments aur Community par chips ki jagah ek patli FilterBar. Scoring ground (6.4 wala note) ball ke rangon aur 16-18px labels par; Install app button header buttons jaisa; team page ka halka team rang ab `heroColour()` se gehra hota hai taake safed naam parha jaye; match share image naye rangon par. Jaanch: 29 pages (21 User, 8 Admin), light/dark, 412/1280: kam contrast wala text 195 se 49; 14px se chhota text 0, sideways scroll 0; User 771 aur Admin 181 tests, dono build hare. **Baqi (Marhala 6 ka agla hissa):** takreeban 350 raw palette classes (zyada tar purane dark bands par halka text, category rang jaise purple/teal, aur ground/pitch/wagon wheel ki drawings), har page ka aakhri polish (Matches, match page, scoring, club dashboard, login/register, Admin), aur jo contrast masle bache hain.

**Marhala 6 mukammal (7 Dec 2026, doosra hissa: branch `feat/brand-pages-2`, `feat/brand-pages` ke upar, commit `74018d0`):** aakhri takreeban 480 raw palette classes bhi tokens par, ab ek bhi nahi. Neele page hero (Teams, Players, Rankings, News, Videos, match page, commentary, league/event pages) baaqi heroes ki tarah Night Ink. Purple purana six ka rang tha: six chips ab ball-six tokens par, aur text mein likha six naye token `--ball-six-text` (light #9a5b00, dark #ffc94d) par. Match charts CSS variables par, dark theme ke saath badalte hain; wagon wheel ka ground Night Ink par fixed rang rakhta hai. Capitals mein likhe labels ("WELCOME BACK", "LIVE CRICKET SCORES", "ECON", "FOUR!") normal likhawat mein. Scoring commentary heading mein chhupa hua mic emoji (escape `\uD83C...` ki shakal mein) ab Icon hai, aur `noEmoji.test.js` ab aise escapes bhi pakadta hai. Phone par match ke 3 tabs aur More (koi tab kata hua nahi). Admin scoring ka live panel apni chaurai se layout hota hai, naam harf-harf nahi tootte. Admin Manage Events par pills ki jagah ek select. Jaanch: wahi 29 pages, light/dark, 412/1280: kam contrast wala text 49 se 0 (Manage Events bhi 0); 14px se chhota text 0, sideways scroll 0 (27 pages, 6 chaurai); User 779 aur Admin 181 tests, dono build hare, lint mein koi naya masla nahi. Club dashboard bhi dekha (local preview mein session token naya kar ke). **Agla:** Marhala 7 (jaanch aur launch), aap ki ijazat se.

**Marhala 7 ka pehla hissa (7 Dec 2026, branch `feat/brand-launch`, `feat/brand-pages-2` ke upar, commit `d94d3c1`):** axe (WCAG 2.2 A/AA) se pehle aur baad ki jaanch, wahi 29 pages (21 User, 8 Admin), light/dark, 412/1280, yaani 116 page views. Purana design (origin/master, production build): **1,073** masle, jin mein 889 kam contrast, 88 bina label ke form fields, 52 bina naam ke select, 24 aise button jin ka naam un par likhe text se mel nahi khata, 16 bina naam ke button, 4 ghalat ARIA. Naya design: **3**, aur woh teeno scoring pad ke button hain jo ek scroll position par neeche ki chipki hui Wicket/Submit patti ke peeche aate hain; scroll karne par poore dabte hain, is liye chhor diye. Is ke ilawa har match, team, player, dashboard aur scoring tab khol kar alag jaancha (44 tab views): **0**. Is jaanch mein jo theek hua: shared player form, Admin players aur tournaments ke fields apne label se jure; team page ke tabs ab asli panel ki taraf ishara karte hain; Graphs tab ka filter, Info tab ki squad list, Register ke cards aur account menu ka naam; Playing XI ki neeli patti par grey text ki jagah Night Ink; peele, neele, hare aur laal button hover par safed text nahi karte; scoring setup ke toggles ko naam. **Lighthouse** (aap ki ijazat se, 13.7.0, phone ki settings, har page 3 dafa thande cache se, beech wala nateeja; commit `c0c5a2c`): accessibility purane se naye: Home 98 se 100, Live 94 se 100, Teams 96 se 100, match page 97 se 100, Admin players 80 se 100, Admin scoring 89 se 96 (wahi sticky patti wala target). Performance takreeban barabar ya behtar: Home 68 se 73, Live 72 se 73, Teams 78 se 80, match page 69 se 73, Admin scoring 80 se 80, Admin players 95 se 92. Har page 23 se 73 KB bhaari hai (apne fonts, jo offline ke liye cache hote hain). Lighthouse ne Home par ek purana masla pakda: matches aane par neeche ka hissa takreeban 480px khisakta tha (sust phone par layout shift 0.36-0.39, purane design mein bhi); ab load hote waqt matches ki jagah pehle se rakhi jati hai, naap 0.002. Footer aur scoring ki headings ki tarteeb bhi theek. **Bache hue form fields (commit `b31702a`):** page wali jaanch sirf woh forms dekhti hai jo page khulte hi nazar aate hain, is liye code mein bhi dhoonda: 81 select, checkbox aur date/number fields ka koi naam nahi tha. 37 ke upar label likha tha magar jura nahi tha, ab un ka naam wahi likha hua label hai; 33 ka koi label hi nahi tha, un ko kaam ke mutabiq chhota naam diya (Team 1, Striker, Fielding position, squad ke checkbox par khiladi ka naam waghera); 11 pehle se theek the. Admin ke Add/Create/Edit wale forms (team, event, blog, organization, team detail aur edit) axe se jaanche: pehle 24 masle, ab 0. Asli users aur dhoop wali jaanch ke liye kit: `06-USER-TEST-KIT.md` (yeh aap karenge). **Baqi:** 5 users ke saath test, dhoop mein sasta Android, phir deploy aap ki ijazat se aur us din CHANGELOG ka "Brand refresh" section. Purane logo ki koi alag file repo mein nahi bachi (logo-emblem.png pehle hi naye rangon mein hai).

**Merge aur launch (7 Dec 2026):** aap ne #137 (code, `feat/brand-launch`, saare marhale) aur #138 (yeh docs, `feat/brand-refresh`) merge kiye, CI hara, aur usi din deploy kiya: `cricall.online` aur `admin.cricall.online` par build `20261207.1353` naye rangon aur fonts ke saath. Merge se pehle ek bekaar package (`cn`, Marhala 2 mein aaya, kahin istemal nahi) hata diya. **Baqi:** phone par jaanch ([HANDOFF](../product/HANDOFF.md) §4), 5 users ke saath test aur dhoop wali jaanch ([06-USER-TEST-KIT.md](06-USER-TEST-KIT.md)).

**Aap ka faisla (3 Dec 2026): jab tak poora design mukammal na ho, koi branch merge nahi hogi.** (7 Dec: design mukammal, sab merge ho gaya.) Har marhala apni branch par banta rahega; aakhir mein sab ek saath review aur merge.

## Qaide jo har marhale par lagu
- Har marhala **apna worktree + branch + ek PR**. Push aur deploy se pehle aap ki ijazat; PR aap khud kholte hain (main link, title, body deta hoon).
- App English, Urdu sirf forms mein (purana faisla, wohi rahega).
- Har PR mein: dono apps ke tests, build, aur 360 / 768 / 1280 par light + dark screenshots.
- Purani `feat/design-system` branch **merge nahi hogi**. Us se sirf technical hisse uthayenge (§ Marhala 2).
- Bara kaam mukammal hone par memory update.

## Marhala 0: Aap ke faislay (pehle yeh)

| # | Faisla | Mera mashwara |
|---|---|---|
| F1 | Rasta: A Scorebook, B Tape Ball, C Outfield | ✅ **B Tape Ball** (aap ka faisla, 2 Dec 2026) |
| F2 | Logo kaun banaye: (a) designer brief se, (b) AI tool ke khaake + designer/Claude SVG mein, (c) Claude seedha SVG concept code mein banaye | ✅ **(d) Apna maujooda logo, sirf naye rang** (aap ka faisla, 4 Dec 2026; is se pehle 2 Dec ko "(a) designer" chuna tha). Designer brief (`logo-brief.html`, PDF, `05-DESIGNER-HANDOFF.md`) 8 Dec ki safai mein hata diya; zaroorat ho to git history mein hai |
| F3 | Line (tagline): "Every match counts" / "Your match, live" / "Cricket for all" | "Cricket for all" (naam se jurti hai) |
| F4 | UI font: Atkinson Hyperlegible Next ya Inter | Spike (1.1) ho gaya: **Atkinson** (tabular hindse hain, 33KB, I/l/1 alag). Score: **Barlow Semi Condensed 700**, Big Shoulders nahi ([04-FONT-SPIKE.md](04-FONT-SPIKE.md)). Aap ki haan baqi |
| F5 | Urdu font: Noto Nastaliq Urdu, Gulzar, ya Noto Naskh rakhein | 3-5 users ke saath dikha kar (1.2) |
| F6 | Light default rahe (dhoop) | Haan |

## Marhala 1: Buniyad (1-2 din, logo ke saath saath)

| Task | Kaam | Mukammal jab |
|---|---|---|
| 1.1 Font spike ✅ | Atkinson Hyperlegible Next, chuna hua score font, Inter: `tnum`, file size (variable, Latin subset), 360px par "186/4 (19.3)" | Ho gaya 2 Dec: [04-FONT-SPIKE.md](04-FONT-SPIKE.md) |
| 1.2 Urdu font test | Teen fonts mein 3 form helper lines, 3-5 asli users. Test page taiyar (font test artifact, section 3, naam chhupe hue, ginti phone par) | Kaunsa sab se jaldi parha gaya, note |
| 1.3 Logo | Brief se designer/AI ke 3 concept → aap 1 chunein → refine → aakhri files (brief §10) | SVG + icons + guide, brief §11 ke 6 test pass |
| 1.4 Trademark talaash | IPO Pakistan aur ek global search, reverse image | Kuch milta julta nahi, ya note |

## Marhala 2: Tokens aur fonts code mein (1 PR)

1. Purani branch se technical hisse lena (copy, rang nahi): shadcn `components.json` (`radix-vega`, JS, Shared mein components), `shadcn-base.css`, `cn` / `lucide-react` / `tw-animate-css` aur aliases, contrast test ka dhancha, skill ka dhancha.
2. Naya `tokens.css` chune hue raste ke rangon se (OKLCH, light + dark), shadcn naam (`primary`, `muted-foreground` ...) + cricket roles (live, ball-four/six/wicket/extra) + charts.
3. Purane `--ui-*` aur `--cric-*` ko naye tokens par jorna, taake purane pages ek hi PR mein naye rang le lein (unhein dobara likhe baghair).
4. Fonts self-host: Fontsource packages, variable, `font-display: swap`, preload, service worker precache; Google Fonts `@import` hatana (dono apps).
5. `@custom-variant dark` taake `dark:` classes theme button ke saath chalein (aaj phone ki setting follow karti hain, 548 jagah).
6. Contrast test naye tokens par.

**Mukammal jab:** tests aur build hare; pehle/baad ke screenshots (Home, Match, Teams, club page, Admin) mein koi page toota nahi; Lighthouse mein font ki wajah se rukawat khatam.

## Marhala 3: Navbar (1-2 PR)

| Task | Kaam |
|---|---|
| 3.1 AppShell | Ek component jo window ki chaurai par shakal chune: phone bottom bar, tablet rail, desktop top bar. Wohi 5 jagahen: Home, Matches, Tournaments, My club (login nahi to "Join"), More |
| 3.2 Phone | Upar sirf logo (symbol + wordmark) aur account; upar ka "More" button aur purana mobile drawer khatam; "More" paanchwan tab (sheet): theme, install app, account, About, Privacy, Rankings, Players, Community |
| 3.3 Tablet (600-1023) | Baayen rail: icon + lafz, 48px targets, active tab ka rang |
| 3.4 Desktop (1024+) | Upar bar: logo, 5 links, search, "Score a match" (asal button), account. Club dashboard (`/organization`) mein baayen sidebar club ke hisson ke liye |
| 3.5 Live nishan | Koi live match ho to Matches tab par laal nuqta (lafz ke saath screen reader ke liye) |
| 3.6 Mini scoreboard | Match page par scroll ke baad header ke neeche chipki patti: dono team ka score + overs |
| 3.7 Scoring | Navbar nahi; sirf Back, match ka naam, sync ki halat (aaj jaisa) |
| 3.8 Admin | Admin ka sidebar naye tokens aur logo par; 1024 se neeche drawer |

**Mukammal jab:** 360, 412, 768, 1024, 1280, 1440 par screenshots; keyboard se har link; `aria-current` sahi; safe-area (iPhone notch, Android gesture bar) theek; navigation ka koi test fail nahi (BottomNav aur header ke maujooda tests naye structure par).

## Marhala 4: Responsiveness (1-2 PR) ✅

| Task | Kaam |
|---|---|
| 4.1 Breakpoint qaida | Tailwind ke `sm/md/lg/xl/2xl` hi; doc mein unhein phone / tablet / desktop / wide se jorna. Naye breakpoints nahi |
| 4.2 Global zabardasti khatam | `index.css` ke `p, td, li` 12-14px, 11px rules; text kahin 14px se chhota nahi |
| 4.3 Container queries | Match card, score card, team card, tournament card `@container` se: main column aur sidebar dono mein theek |
| 4.4 Fluid score | Score aur hero par `clamp(rem, rem + cqi, rem)`, max ≤ 2.5 guna min; body 16px fixed |
| 4.5 Tablet layouts | Home, Matches, Tournaments, Team, Club: 768 par do column, khali jagah nahi |
| 4.6 Leta phone | Scoring screen landscape mein pad aur score saath saath |

**Mukammal jab:** chhota DOM script 14px se chhota text aur sideways scroll dhoondta hai: dono zero, har jaanch wale size par.

## Marhala 5: Logo aur brand assets ka rollout (1 PR, logo milne ke baad) ✅

(4 Dec 2026: aap ke faislay se naya logo nahi bana; aap ka apna PNG logo naye rangon mein, is liye SVG wale qadam 1-2 abhi nahi. Qadam 3-5 ho gaye.)

1. `Frontend/Shared/branding` pipeline ko **SVG** samajhna sikhana (aaj sirf PNG): `logo-symbol.svg`, `logo-horizontal.svg`, maskable icon (80% safe circle), SVG favicon + 32/16 PNG, Apple touch icon.
2. `BrandMark.jsx` SVG inline; header mein symbol + wordmark; dark par ulta version.
3. `brand.json`: theme colours (PWA manifest, Admin), naya naam ka tareeqa wohi.
4. Social share image (1200x630) aur WhatsApp share card naye rang aur logo par; offline page; OBS overlay ka kona.
5. `brand:check` test naye files par.

**Mukammal jab:** Maskable.app jaisa preview (Chrome DevTools "minimum safe area"), 16px tab mein pehchana jaye, phone par install kar ke home screen icon dekha.

## Marhala 6: Pages naye design par (kai chhote PR, isi tarteeb se)

1. Home 2. Matches / Live 3. Match page + scorecard + ball by ball chips 4. Scoring screen (sab se ahem: 64px pad, ek tap) 5. Tournaments + points table 6. Team aur club page 7. Club dashboard 8. Login / register (Urdu madad wale forms) 9. Admin.

Har page ka PR: sirf tokens aur kit components, koi `#hex` nahi; 03-UI-UX §9 ki checklist; pehle/baad screenshots.

## Marhala 7: Jaanch aur launch

- 5 asli users (2 scorer, 2 organiser, 1 fan) ke saath: match shuru karna, 1 over score karna, match follow karna, club dhoondna. Note: kahan ruke.
- Dhoop mein ek sasta Android, poori roshni.
- Lighthouse (performance, accessibility) aur axe: pehle aur baad.
- Deploy aap ki ijazat se; CHANGELOG mein "Brand refresh" ka section; purane logo ki files hata dena.

## Mota andaza (waqt)

| Marhala | Waqt (kaam ke din) |
|---|---|
| 0 faislay | aap par |
| 1 buniyad + logo | 2-5 (designer ki raftar par) |
| 2 tokens + fonts | 1-2 |
| 3 navbar | 2-3 |
| 4 responsiveness | 2-3 |
| 5 logo rollout | 1 |
| 6 pages | 5-8 |
| 7 jaanch | 1-2 |

Marhala 2-4 logo ke intezar ke baghair chal sakte hain (logo ki jagah aarzi wordmark); Marhala 5 logo ke baad.
