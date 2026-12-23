# CricAll design architecture: ek dhancha, ads aur SEO

Tareekh: 8 Dec 2026 · Halat: **manzoor (#142); faisle section 11 mein, 8 Dec 2026** · Agla kaam: D0 (branch `feat/design-d0`)
Pehle: [03-PLAN.md](03-PLAN.md) (brand refresh, live 7 Dec) · Qawaid: `.claude/skills/cricall-design-system/SKILL.md` · Screen rules: [../product/03-UI-UX.md](../product/03-UI-UX.md)

Brand refresh ne rang aur font badal diye, lekin har page ab bhi apne tareeqe se bana hai, is liye site bikhri hui lagti hai. Ye document batata hai: (1) live site par kya ghalat hai, (2) design ka dhancha kya hoga, (3) ads har device par kahan aayenge, (4) SEO ke liye kya chahiye, (5) kaam kis tarteeb se hoga.

## 1. Jaanch: kya ghalat hai (8 Dec 2026)

Live site cricall.online, phone (375px) aur desktop (1280px), light aur dark. Saath mein code ki ginti (`Frontend/User`, `Frontend/Admin`, `Frontend/Shared`, tests ke baghair).

### 1.1 Live site par

| # | Kya dekha | Kahan | Asar |
|---|---|---|---|
| 1 | Page ka header 6 tarah ka: seedha h1; Night Ink band + tircha (italic) mota title + icon; Night Ink band seedha; band + upar chhota label + peele tabs; team ke rang ka grey band; Night patti + initial tile | Matches; Teams, Players; Tournaments; Rankings; team page; club page | Har page naya app lagta hai |
| 2 | Back do baar: upar "Back" bar aur band ke andar "← Back to Teams" | Team page | Uljhan, jagah zaya |
| 3 | Ek hi filter card mein 4 shakal ke controls: gol pill select, poori chaurai ka chakor select, grey bhara input, sirf border wala input, alag "Reset" button | Players, Tournaments, Rankings | Bikhra hua, "chip cloud" jaisa |
| 4 | Phone par filters 2-3 qataron mein phail jate hain. Rankings mein Place button ke saath City aur Country ke alag text box (ek kaam do baar) | Matches, Teams, Players, Rankings | Pehli screen filters se bhar jati hai, content neeche chala jata hai |
| 5 | Filters kahin shadow wale card mein, kahin baghair card ke | Teams, Players vs Matches | Be-tarteeb |
| 6 | Stat tiles har ek alag rang mein (neela, hara, neela, amber, siyah), shadow ke saath | Team page | Rang ka koi matlab nahi; qaida hai: rang = matlab |
| 7 | Section headings kahin neeli + tirchi + icon ("Clubs"), kahin neeli ("CricAll Local Events"), kahin siyah ("Latest results") | Teams, Tournaments, Home | Heading pehchan mein nahi aati |
| 8 | Team card par hare se neele gradient ka cover; tournament card poora Night Ink | Teams, Tournaments | Gradient qaide ke khilaf; cards aapas mein mel nahi khate |
| 9 | Player of the Match peele "warning" rang mein | Match page | Warning ka rang inaam ke liye ghalat |
| 10 | Innings switch neela bhara, Rankings ka Team/Player switch peela. Qaida: switch neutral (`bg-muted`) | Match, Rankings | Teen tarah ke switch |
| 11 | Series tabs ki qatar kat'ti hai ("Te…") aur scrollbar dikhta hai. Qaida: zyada tabs More mein | Series page | Label kat jata hai |
| 12 | Badge: chhota "completed" hara, "Completed" hara gol, grey gol chips | Tournaments, Series | Capital/small aur shakal alag |
| 13 | Desktop par Home container ke andar, Teams aur team page poori screen (1274px) | Home vs Teams | Page badalte hi layout uchhalta hai |
| 14 | Home par "Stories are taking longer than expected" aur khali grey skeleton dikhte rahe; hero mein "7 results" | Home | Pehli screen par error, bharosa kam |
| 15 | Match page ke toolbar mein "CricAll" naam dobara aur alag theme button (theme More sheet mein bhi hai) | Match page | Ek cheez do jagah |

### 1.2 Code mein (ginti)

| Cheez | Ginti | Qaida |
|---|---|---|
| `shadow-*` classes | 505 (170 files) | Card par border; shadow sirf tairti cheez (menu, dialog) par |
| `rounded-2xl` / `3xl` / `rounded-[..px]` | 417 | Controls `rounded-lg`, cards `rounded-xl`, chips `rounded-full` |
| `font-black` | 1,980 | Sirf 400 / 600 / 700 |
| `italic` | 85 | Tircha text nahi |
| Night Ink band (`bg-night`) | 179 (74 files) | Sirf score band aur Home hero |
| Purane rang ke naam `cric-*` / `ui-*` | 5,211 / 266 | Naya code tokens.css ke naam |
| Kit se `Button` / `Card` import | 22 / 18 files | Har page kit se |
| Apna `<button>` | 529 | Kit ka `Button` |
| Opacity tints (`/10`, `/20` …) | 1,217 | Sirf qaide wale (`/5`, `/10`) |
| Apna bada hero h1 (`text-4xl` ya bada) | 59 files | Ek `PageHeader` |

**Nateeja:** masla rangon ka nahi, **dhanche ka** hai. Har page apna button, card aur header khud banata hai, is liye har page alag lagta hai. Hal: chand patterns banayein, har page unhi se bane, aur ek test site ko wapas bigadne na de.

## 2. Paanch asool

1. **Ek screen, ek kaam:** har screen par ek peela main button. Baaqi sab neutral.
2. **Sab kit se:** page apna button, card, header ya badge nahi banata. Nayi zaroorat ho to pattern kit mein jata hai.
3. **Rang ka matlab hai:** peela = main kaam, neela = link ya selected, hara = jeet ya saved, laal = khatra ya wicket, Live = laal + lafz "Live". Sajawat ke liye rang nahi.
4. **Content pehle, ad baad:** ad kabhi score, main button ya form ke upar ya beech mein nahi.
5. **Phone pehle:** pehle 360px par theek, phir 768, phir 1280.

## 3. Dhancha (layers)

```
Tokens (Shared/styles/tokens.css)       rang, font, radius, shadow, spacing
  Primitives (Shared/ui/shadcn)         Button, Card, Badge, Input, Select, Tabs, Sheet, Skeleton
    Patterns (Shared/ui/patterns, naya) PageHeader, SectionHeader, EntityHeader, StatTile, MatchRow,
                                        EntityCard, FilterBar, Segmented, Callout, EmptyState, AdSlot
      Templates                         List, Detail, Match, Home, Form
        Pages                           sirf templates aur patterns jodte hain
```

Qaida: `pages/` mein `shadow-*`, `rounded-2xl/3xl`, `font-black`, `italic`, gradient, nayi `bg-night` aur apna `<button>` nahi. Ek **ratchet test** (`designGuard.test.js`, `noEmoji.test.js` jaisa) har cheez ki ginti yaad rakhta hai: ginti sirf kam ho sakti hai, barhi to test fail. Har PR ke saath ginti neeche aati hai, aakhir mein 0.

## 4. Scales (ek hi set)

| Scale | Values | Kahan |
|---|---|---|
| Rang | tokens.css ke naam (skill ki table). Purane `cric-*` / `ui-*` naam 21 Dec 2026 ko codemod se khatam (#179): ab un ki koi CSS nahi banti | Sab |
| Surface | Sirf 3: `background` (page), `card` (card), `muted` (halka bhara: track, hover). Night band sirf Home hero aur match score band | Sab |
| Elevation | 0 = border (har card, tile, list) · 1 = `shadow-md` sirf menu, popover, sticky bottom bar, toast · 2 = `shadow-lg` sirf dialog aur sheet | Sab |
| Radius | 8px `rounded-lg`: button, input, select, tab · 12px `rounded-xl`: card, tile, tasveer · `rounded-full`: badge, avatar, segmented track | Sab |
| Type | Page title 28px (desktop 32) bold · section 20px semibold · card title 18px semibold · body 16 · chhota 14. Weights 400/600/700. Score: `text-score-*` | Display font 20px aur upar |
| Spacing | 4px grid · sections ke beech 24 (phone) / 32 (desktop) · card padding 16 / 20 · list row kam az kam 56px | Sab |
| Container | Har page ek `.page-container` (max 1280px, 1440 se 1408px; `ui-kit.css`). Band bhi container ke andar, poori screen nahi | Sab |
| Icons | Lucide; row mein 20px, nav mein 24px. Page title se pehle icon nahi | Sab |

## 5. Patterns (kit mein naye)

| Pattern | Kaam | Kis ki jagah |
|---|---|---|
| `PageHeader` | h1, ek line subtitle, zaroorat ho to ek action. Desktop par breadcrumb | 59 apne hero |
| `SectionHeader` | h2 + ginti + "See all" link | Neeli aur tirchi headings |
| `EntityHeader` | Logo ya initials, naam, 2-3 chips, Share/Follow. Team ka rang upar 4px ki patti mein | Team, club, player, series ke hero |
| `StatTile` | Label + number (`tabular-nums`), sab ek rang (card par siyah) | Rangeen tiles |
| `MatchRow` | Do teams, score ya "Yet to bat", natija, tournament. Home, Matches, Team, Series sab par ek | 4-5 alag result lists |
| `EntityCard` | Team, club, player, tournament card; `@container`; logo + naam + meta. Gradient cover nahi | Gradient aur Night cards |
| `FilterBar` (maujood) + `FilterSheet` | Desktop: ek qatar. Phone: search + ek "Filters (2)" button jo Sheet kholta hai. Select `rounded-lg`, pill nahi | 2-3 qatar wale pill |
| `Segmented` | All/Live/Upcoming/Results, innings, Team/Player: neutral track | Neela aur peela switch |
| `Tabs` | Neeli underline; phone par 3 + More | Kat'ti tab qatar |
| `Badge` | live, success, neutral, warning; pehla harf capital ("Completed") | Teen tarah ke badge |
| `Callout` | Inaam (Player of the Match), info: card + icon, warning rang nahi | Peela POTM |
| `EmptyState` / `ErrorState` | Ek line + ek button; error par "Try again" aur khamosh retry | "Taking longer" text |
| `Skeleton` | Asal content jitna size (CLS na ho) | Khali grey dabbe |
| `BackBar` | Ek hi back, hamesha ek jagah (`PageBackBar`) | Band ke andar dusra back |
| `AdSlot` | Section 7 | Maujooda AdSlot |

Ek dev-only page `/_kit` sab patterns 360/768/1280 par dikhaye, taake naya page banane se pehle dekh lein.

## 6. Page templates aur flow

| Template | Tarteeb | Pages |
|---|---|---|
| **A. List** | PageHeader → FilterBar → list ya grid → "Load more" → footer. Ad 6th item ke baad | Matches, Tournaments, Series, Teams, Players, Rankings, News |
| **B. Detail** | BackBar → EntityHeader → StatTiles (max 4: phone 2x2, desktop ek qatar) → Tabs → content. Desktop 1280+ par daayen rail | Team, Club, Player, Series/Tournament |
| **C. Match** | BackBar (Share aur PDF ek "…" menu mein) → score band (Night) → Tabs → content | Match |
| **D. Home** | Hero (ek button) → Live now → Latest results → Find your team → Tournaments → footer. Jo section fail ya khali ho wo chhup jaye | Home |
| **E. Form / owner** | BackBar → title → ek column (max 640px) → sticky Submit. Ads nahi | Club/team/player/match banana, settings, scoring |

**Smooth flow (do safar):**
- *Fan:* Home → live match → scorecard → team → player → wapas. Har detail page ke aakhir mein "Related" (team ke matches, player ki team), taake safar wahin khatam na ho.
- *Owner:* Join → club → team → players → match → scoring → share. Har save ke baad "Ab kya karein" card (agla qadam, ek button). Back hamesha upar baayen; main button hamesha neeche ya form ke aakhir mein.

## 7. Ads (AdSense) har device ke liye

**Abhi:** ads live par band hain (`VITE_ADS_ENABLED=false`, 8 Dec ko check kiya). `placements.js` achha hai: forms, scoring, auth, settings, offline aur 404 par ad nahi; page par max 2; owner pages par 1. Masle: `AdSlot` upar 100px khali margin rakhta hai, sirf 120px ki jagah rakhta hai, ad na aaye to khud ko chhupa deta hai (page uchhalta hai, CLS), aur har device ke liye ek hi size.

**Zones:**

| Zone | Phone (<640) | Tablet (640-1023) | Desktop (≥1024) | Pages |
|---|---|---|---|---|
| Z1 list ke beech | Pehla 6th row ke baad, phir har ~2 screen (takreeban 1,500px) ke baad; 300x250 | 728x90 | 728x90 | List pages (A) |
| Z2 detail ke andar | Stat tiles ke baad, 300x250 | 728x90 | 728x90 | Team, club, series (B) |
| Z3 match | Pehli innings ke scorecard ke baad, 300x250 | 728x90 | Rail mein (Z4) | Match (C) |
| Z4 desktop rail | nahi | nahi | 1280+ par daayen ek hi unit: 300x600 (na bhare to 300x250), header ke neeche sticky | B (player ke siwa) aur C |
| Z5 Home | Latest results ke baad, 300x250 | 728x90 | Daayen column mein 300x250 | Home |

**Qaide:**
- Jagah pehle se rakhi jaye (`min-height`: 300x250 ke liye 250px, 728x90 ke liye 90px, 300x600 ke liye 600px). Ad na aaye to halka "Advertisement" dabba rahe, gaayab na ho: CLS 0.
- Ad aur kisi button ya link ke beech kam az kam 24px (galti se click AdSense policy ke khilaf hai). 100px wala margin hata kar 24-32px.
- "Advertisement" label 14px, muted.
- Score band, BottomNav aur sticky Submit bar ke saath ya upar kabhi nahi. Anchor aur vignette (Auto ads) band: phone par anchor ad BottomNav ko dhak deta hai.
- Player page par ad nahi (Abid, 21 Dec 2026): kai khilari school ke bache hain aur app ko umar pakki nahi pata.
- Khali page (empty state, error, 404) par ad nahi (policy: content ke baghair ad nahi).
- Ginti (faisla 3): phone par content ki lambai ke hisaab se, har ~2 screen ke baad ek, max 3 (chhote page par 1). Tablet aur desktop par max 2 in-content + rail. Owner pages 1. Forms, scoring, auth aur khali pages 0.
- Page ke upar banner, anchor, vignette aur popup kabhi nahi: pehli screen sirf content.
- AdSense script tab load ho jab pehla slot screen ke qareeb aaye (IntersectionObserver), taake pehli screen tez rahe.
- Naya slot ID `VITE_ADSENSE_SLOT_RAIL` (maujooda HOME, MATCH, TEAM, LIST ke saath).

## 8. SEO: ranking ke liye kya zaroori hai

**Achha hai (8 Dec check):** robots.txt (AdSense crawler ko ijazat), do sitemaps (static 10 URL + API 27 URL: clubs, teams, tournaments, matches), ads.txt sahi, har route ka title, description aur canonical browser mein, JSON-LD `Organization`, private pages noindex (T5.2).

**Kami:**
1. **Server ka HTML har URL par ek jaisa:** title, description, og:title, og:image sab generic. WhatsApp aur Facebook JavaScript nahi chalate, is liye har team ya match link ka preview "CricAll | Live Cricket Scores & Local Tournaments" dikhata hai. Google render karta hai, lekin der se. Hal: public routes (`/match/:id`, `/teams/:id`, `/club/:slug`, `/series/:id`, `/players/:id`) ke meta tags API se HTML mein dal kar bhejna (nginx → API; DB badle baghair). **Faisla 5: haan, D5 mein.** Har visitor ko wahi HTML milega; bot ke liye alag HTML nahi (Google use cloaking samajhta hai).
2. Browser mein bhi `og:title` page ke saath nahi badalta.
3. JSON-LD kam hai: match = `SportsEvent`, team = `SportsTeam`, club = `SportsOrganization`, detail pages = `BreadcrumbList`, Home = `WebSite` + search.
4. Static sitemap mein `/players`, `/series`, `/highlights`, `/teams/leagues` nahi; API sitemap mein player pages nahi.
5. Har page par ek h1 (PageHeader pakka karega), saaf H2, aur andar ke links (team → players → matches) EntityCard se.
6. Har match aur tournament page par khud bani ek line, jaise "Sky Sports beat Young Star by 9 wickets at Tahirabad Ground, 1 Nov 2026". Har page ka apna text local search ("Baldia T20 points table") mein madad karta hai.
7. Title ka pattern: `Young Star vs Sky Sports, All Baldia T20 – Scorecard | CricAll`.
8. Core Web Vitals: CLS (skeleton aur ad ki jagah sahi size), LCP (pehli screen halki), Home par fail hone wala Stories section chhupana.
9. Google Search Console aur Bing Webmaster Tools mein dono sitemaps submit karna (aap ka kaam).

## 9. Kaam ka plan (har marhala ek PR)

Har PR: tests, build, 360/768/1280 light + dark screenshots, `03-UI-UX.md` §9, ratchet ginti neeche. Push, merge aur deploy se pehle aap se poochha jayega.

| Marhala | Kaam | Size |
|---|---|---|
| D0 buniyad | Ratchet test; elevation, radius, type tokens; patterns: PageHeader, SectionHeader, EntityHeader, StatTile, MatchRow, EntityCard, Segmented, Badge, Callout, EmptyState/ErrorState; FilterSheet; `/_kit` page; skill update. **Ho gaya (8 Dec 2026, `feat/design-d0`):** `Shared/ui/patterns`, `designGuard.test.js`, `text-title-*`, kit Card border-only, Badge live/neutral/warning, `/_kit` | M |
| D1 list pages | Template A: Matches, Tournaments, Series, Teams, Players, Rankings, News. Shadow, gradient, italic khatam; Rankings mein City/Country ki jagah sirf Place. **Ho gaya (9 Dec 2026, `feat/design-d1`):** chhe pages PageHeader, Segmented, ResponsiveFilters, MatchRow (`inset`), EntityCard aur EmptyState/ErrorState par; in files mein shadow, italic, gradient, `font-black` aur `bg-night` 0. Z1 ad ki jagah D6 mein gayi: maujooda AdSlot D6 mein naya banega (jagah pehle se, 100px margin nahi), is liye abhi lagana do baar ka kaam tha | L |
| D2 detail pages | Template B: Team, Club, Player, Series. Ek back, tabs + More, neutral tiles, rail layout, Z2/Z4. `feat/club-page-squad-media` ka kaam yahan (faisla 4). **Ho gaya (9 Dec 2026, `feat/design-d2`):** chaar pages `EntityHeader`, `StatGrid` (zyada se zyada 4 tiles) aur do naye patterns par: `DetailTabs` (Boundary Blue line, phone par 3 tabs + More, tournament par 2 + More kyun ke "Fixtures & Results" lamba hai) aur `DetailLayout` (1280+ par daayen 300px rail: team par performers, player par details, tournament par table aur leaders). Club page branch ka data hissa (`clubMedia.js`, backend test, `ScrollToTop`) wese hi liya, UI tabs par dobara bana: Overview, Squad, Photos, Videos, Posts, aur khaali tab nahi dikhta. In pages, tournament tabs, sidebar, ShareMenu aur FormTracker mein purane colour naam, `font-black`, card shadow aur `bg-night` 0. Live match row mein 0/0 ki jagah "Yet to bat". Z2/Z4 ad D6 mein gaye (rail ki jagah ban gayi, AdSlot D6 mein naya banega). Purana `Series.jsx` (jo `/series/:id` Series, Event ya Match ho to khulta hai) abhi wese hi hai | L |
| D3 match + Home | Template C/D: toolbar saaf, POTM Callout, innings Segmented, Home ke fail sections chhupana, Z3/Z5. **Ho gaya (10 Dec 2026, `feat/design-d3`):** match page par upar ek Back aur ek "…" menu (Share, Print or save as PDF); toolbar ka dobara "CricAll" aur alag theme button hata. Score band mein "Live" badge ab dikhta hai (pehle `getMatchBanner` string deta tha, is liye badge kabhi nahi bana) aur result ya innings break likha aata hai. Player of the Match peela warning nahi, `Callout` (award icon); innings switch neela fill nahi, neutral `Segmented` poore team naam ke saath. Summary, Playing XI aur baaqi match tabs mein Night band, shadow, italics aur purane colour naam khatam; venue mein `[object Object]` ki jagah jagah ka naam. Match tabs width ke hisaab se: phone par 3, 768 se 4, 1024 se 6, 1280 se sab 12, baaqi More mein (pehle tablet par "Graphs" aur 360 par "Commentary" thoda kat jata tha). Home: hero mein ek button aur koi ginti nahi, phir Live now, Latest results, Coming up, Find your team, Tournaments; Stories sirf tab jab posts hon (fail ya der ho to section chhupa, message nahi). Home ki search light field. Z3 (khule tab ke neeche) aur Z5 (phone par results ke baad, desktop par daayen column) ki jagah lagi; AdSlot ads band hone tak kuch nahi dikhata (D6). Purana `PDFReport` component hata, print ab `printMatchReport` | M |
| D4 Admin + forms | Admin pages, forms, dashboard: kit Button/Card, shadow ki jagah border, template E. **Ho gaya (11 Dec 2026, `feat/design-d4`):** template E ka naya pattern `FormPage` / `FormSection` / `FormActions` (ek column, zyada se zyada 640px, har group border wale card mein, Submit bar neeche chipka aur phone par bottom bar ke upar, main button aakhir mein); "Create an organization" is par hai, "kya register kar rahe hain" wale qadam se kamyabi wali screen tak, aur `/_kit` par namoona. Admin `Layout` ke `<main>` mein space ki ghalti thi (`min-w-0${...}`), is liye page padding kabhi lagi hi nahi; ab padding aur Back sirf Layout deta hai, pages ke apne Night band, padding aur back link hata diye. Dashboard: PageHeader aur ek peela button, chaar tiles, quick links, recent matches (Live badge, 0/0 ki jagah "Not started"). Teams: pills ke dher ki jagah ek filter qatar aur `EntityCard`; team page `EntityHeader` + `DetailTabs`; Edit team: ek Back, phone par poore tab naam, chipka Save bar, squad mein ID ki jagah player ka naam, free agents keyboard se chunne wale button. Event page `EntityHeader` + `DetailTabs`. Admin ke modal aur table header Night ki jagah halke (40 files), har screen par ek peela button aur baaqi outline (31 jagah), Navbar kit buttons aur asal menu icon. Dono apps mein ratchet: shadow 425 → 189, bigRadius 407 → 133, `font-black` 1,651 → 606, italic 65 → 30, `bg-night` 163 → 44, purane colour naam 4,388 → 1,800, page ke hath bane buttons 264 → 253. Baaqi (agle kaam): OrgSettings, Account aur player form abhi template E par nahi; Admin pages mein 253 hath bane `<button>`; `TeamProfile.jsx` kahin import nahi hota (hatane se pehle poochhna); team form ka `organizations/roots?category=undefined` 500 deta hai (pehle se) | L |
| D5 SEO | Server meta (API + nginx), JSON-LD types, sitemap additions, har page ka og. **Ho gaya (11 Dec 2026, `feat/design-d5`):** naya `GET /api/seo/page?path=` User app ka apna `app.html` (frontend container se, har baar taaza, taake deploy ke baad purani script files ka naam na aaye) le kar match, team, club, tournament aur player page ka title, description, tasveer, canonical aur JSON-LD daal deta hai; nginx in paths ko wahan bhejta hai (`docs/vps-deploy-runbook.md` §11, ek baar ka kaam; API band ho to app pehle ki tarah). Title ka pattern §8.7 wala: "A vs B, Tournament – Scorecard / Live score / Preview \| CricAll" (70 harf se lamba ho to tournament ka naam hat jata hai), team "Name – Cricket Team", club "Name – Teams and Matches", tournament "Name – Fixtures, Results & Points Table", player "Name (Team) – Player Profile". Description mein khud bani line: nateeja + ground + tareekh, live score, ya kab aur kahan. JSON-LD: match aur tournament `SportsEvent`, team `SportsTeam`, club `SportsOrganization`, har detail page `BreadcrumbList`, Home `WebSite` (search page nahi, is liye SearchAction nahi). Har visitor ko wahi HTML; private team ya club, draft scorecard, bina mane match request aur test naam ko saada page. Player: sirf naam aur public team, photo nahi, Person JSON-LD nahi (T5.2). Browser mein app `GET /api/seo/meta` se wahi values lagata hai, is liye in-app jaane par bhi title, share menu aur JSON-LD badalte hain; share tags ab har page ke saath badalte hain (§8.2). Paanch detail pages aur Home par ek h1 dekha. Sitemap mein kuch nahi joda: `/series` ka canonical `/tournaments` hai (dohra URL hota), `/highlights` aur `/teams/leagues` bahar ki feeds hain jo default band hain, aur players T5.2 ki vajah se bahar hain (aap ka faisla). Core Web Vitals ka kaam D6 ke Lighthouse CLS check ke saath | M |
| D6 ads on | List pages par Z1 (6th item ke baad, D1 se yahan aaya); detail pages par Z2 (stat tiles ke baad) aur 1280+ rail mein Z4 (D2 se yahan aaye); `placements.js` faisla 3 ke mutabiq (phone max 3, desktop 2 + rail), rail slot ID, test mode, Lighthouse CLS check, phir `VITE_ADS_ENABLED=true` (AdSense approval ke baad, aap ka faisla). **Ho gaya (14 Dec 2026, `feat/design-d6`), ads ab bhi band:** naya `AdSlot` jagah pehle se rakhta hai (fixed 300x250, 728x90 ya 300x600; `data-ad-format` nahi), upar 14px muted "Advertisement", upar neeche 24px, aur ad na aaye to halka dabba rehta hai, gaayab nahi hota. AdSense script tab aata hai jab pehla dabba screen se 400px door ho (IntersectionObserver); har `<ins>` ek hi baar push hota hai aur har page view apna ad maangta hai. Zones: Z1 Rankings mein 6th row ke baad phir har 20, Matches mein tournament cards ke beech (6th ke baad), Players aur Tournaments mein 12th card ke baad phir har 24, Teams mein sections ke beech; Z2 team, club, player aur tournament Home tab par stat tiles ke baad; Z3 match par khule tab ke neeche, sirf 1280 se kam; Z4 naya `VITE_ADSENSE_SLOT_RAIL`, 300x600, rail mein tabs bar ya mini score ke neeche sticky (`--ad-rail-offset`; rail ad ho to aside khud sticky nahi rehta, `:has`); Z5 Home par sirf jab live ya result ho. Owner pages (`/organization`, `/dashboard`) par page ke aakhir mein ek. Ginti: phone par max 3, 640 se teesra chhup jata hai (2 + rail). Ads band hon to build mein khali stub (`AdSlot.disabled.jsx`): bundle mein AdSense ka naam tak nahi. Local par `VITE_ADS_PREVIEW=true` zone aur size likhe dashed dabbe dikhata hai, Google kabhi load nahi hota. Check: 875 tests, build (ads band aur chalu dono), 375/768/1280 light + dark, sideways scroll nahi; preview mode mein CLS Home, Players, Matches, team, club aur match par 0 (Lighthouse is PC par nahi, is liye browser ka layout-shift observer). Plan se farq: (1) column 728px se tang ho (tablet, grid) to 728x90 ki jagah 300x250 (container query); (2) Z3 desktop par rail mein chala jata hai; (3) Z4 sirf 300x600, 300x250 fallback nahi (na bhare to dabba rehta hai); (4) News, `/international` aur bahar ki feeds par ad nahi (hamara apna content nahi); (5) card grid mein pehla ad 12th card ke baad, taake 1-4 column grid mein khaali khana na bane. Player page par CLS 0.62 mila, magar ad se nahi: loading ke waqt footer upar aata hai (pehle se, alag kaam). Ads chalu karne se pehle (aap ka kaam): AdSense mein RAIL display unit banana, Auto ads (anchor, vignette) band rakhna, phir `VITE_ADS_ENABLED=true` aur slot IDs VPS env mein | S |

D5 baaqi marhalon se alag files chhoota hai, is liye D1 ke saath chal sakta hai.

**Halat (21 Dec 2026):**
- D0 se D6 tak sab merge ho chuke (#143, #145, #147, #149, #150, #152, #154). Saath mein #156 (detail pages load par nahi hilte) aur D4 ka baaqi kaam (#163, #164, #166, #167, #169, #170) bhi.
- Koi deploy nahi hua, kyunki VPS band hai.
- Ratchet neeche aa gaya (teen PR: purani Home aur Series files, colour naam, phir type aur surfaces). Ginti ab:
  - bigRadius, `font-black`, italic, gradient, purane colour naam: 0
  - shadow 20: sab tairne wali cheezein (menu, dialog, sheet, toast, install banner) aur un ki dark mode CSS
  - Night band 6: Home hero, match score band, wagon wheel ka ground, aur live score ka toast (3). Toast ka rang Abid ka faisla hai
  - page ke hath bane buttons 215 (#192 ke baad; paimana nahi, sirf neeche ja sakti hai)
- Lighthouse aur axe deploy ke baad live par naapne hain. 5 users ka test baaqi hai.
- Ads on karna [HANDOFF](../product/HANDOFF.md) Prompt 6 hai.

## 10. Kaise pata chalega ke theek ho gaya

- Ratchet: cards par shadow 0, `rounded-2xl/3xl` 0, `font-black` 0, `italic` 0, gradient 0.
- `pages/` mein apna `<button>`: koi naya nahi, aur ginti sirf neeche jaye. 0 ka target 17 Dec 2026 ko Abid ne hata diya. Admin ke purane buttons badalne ka alag kaam nahi hoga, sirf jab koi page kisi aur wajah se chhua jaye.
- Lighthouse (phone): Accessibility 95+, SEO 100, Best practices 95+, CLS 0.1 se kam, ads ke saath.
- axe: 0 serious.
- Har page 360px par: sideways scroll nahi, main button pehli screen mein.
- 5 users ka test ([06-USER-TEST-KIT.md](06-USER-TEST-KIT.md)): har kaam bina madad.

## 11. Faisle (8 Dec 2026)

Aap ne kaha: "sab khud decide karo, professional sites par jaise hota hai", aur Google par "cricket scoring app" ke nataij wali sites dekh kar un se behtar. Faisle neeche hain; un ki buniyad ye jaanch hai.

### 11.1 Doosri sites mein kya dekha (8 Dec 2026)

| Site | Kya dekha | Hamara sabaq |
|---|---|---|
| CricHeroes (cricheroes.com) | Page se pehle Cloudflare ka "Verify you are human" check; asli browser ko bhi rok diya. Asal kaam app mein | Public pages par bot check kabhi nahi: link khulte hi score dikhe, aur Google aur WhatsApp ko poora page mile |
| CricClubs (cricclubs.com) | Wahi Cloudflare check | Wahi |
| Stumps (stumpsapp.com) | Dark marketing page; title aur description server HTML mein; ek page par kai `h1` (footer ki headings bhi), 12px capital text | Har page par ek h1; server meta zaroori; light aur parhne layak text |
| SportsOS (nicorsports.com) | Server-rendered HTML, canonical, ek saaf h1 | Server meta aur canonical aam standard hai |
| ESPNcricinfo (ads wali professional site) | Light page. Desktop: upar 250px poori chaurai ka banner, daayen 300px rail mein 4 ads. Phone: upar 50px banner, har takreeban 1,500px par 300x250 (3), neeche 50px: kul 5. Har ad ki jagah pehle se `min-height` ke saath, page nahi uchhalta. JSON-LD: WebPage, BreadcrumbList, har match ka `BroadcastEvent` | Ad ki jagah pehle se rakhna: haan. Itne ads nahi: upar ka banner content neeche dhakelta hai aur 5-6 ads page bhari karte hain |

Cricbuzz browser pane mein khul nahi saka; is liye us ka muqabla is jaanch mein nahi.

**CricAll in se behtar kahan hoga:** link khulte hi score (koi bot check ya app download ki shart nahi); har match, team aur club ka apna server meta aur preview; ad pehli screen par nahi aur ginti kam, magar jagah pehle se rakhi hui (page nahi uchhalta); dhoop mein parhne layak light page; forms mein Urdu madad.

### 11.2 Faisle

| # | Sawal | Faisla | Kyun |
|---|---|---|---|
| 1 | Night Ink band kahan | Sirf Home hero aur match/live score band. List pages par light `PageHeader`, detail pages par light `EntityHeader` | Professional score sites light page par chalti hain aur sirf score ko zor deti hain; dhoop mein light page behtar parhta hai; 179 band ki jagah 2 |
| 2 | Desktop rail ad | Haan, 1280+ par daayen ek hi sticky unit (300x600, na bhare to 300x250), detail aur match pages par. 1024-1279 par rail nahi | Cricinfo rail mein 4 ads rakhta hai; ek sticky unit zyada der nazar aata hai aur page saaf rehta hai |
| 3 | Page par kitne ads | Phone: har ~2 screen content ke baad ek 300x250, max 3, chhote page par 1. Tablet aur desktop: max 2 in-content + rail. Owner pages 1. Forms, scoring, auth aur khali pages 0. Upar banner, anchor, vignette, popup kabhi nahi | Cricinfo phone par 5 aur desktop par 6 rakhta hai; hum kam magar achhi jagah: pehle content, CLS 0 |
| 4 | `feat/club-page-squad-media` | D2 mein shamil. Data ka hissa (`clubMedia.js`, backend test, `ScrollToTop`) wese hi liya jayega; UI naye `EntityHeader` aur Tabs par dobara banega. Us worktree ki 6 bina-commit files D2 se pehle dekhi jayengi | Squad, photos, videos aur posts har achhe club page par hote hain; kaam aur tests pehle se bane hain |
| 5 | Server meta (API + nginx) | Haan, D5 mein. Har visitor ko wahi HTML, sirf meta tags; DB mein tabdeeli nahi. VPS par nginx config badlegi (deploy se pehle aap se poochha jayega) | Stumps, SportsOS aur Cricinfo sab server HTML mein title, description aur canonical bhejte hain; Pakistan mein links WhatsApp par share hote hain aur preview abhi generic hai |
