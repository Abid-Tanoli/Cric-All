# CricAll brand refresh: research

Tareekh: 2 Dec 2026 · Branch `feat/brand-refresh` (worktree `.worktrees/brand-refresh`)
Is ke baad: [02-BRAND-BRIEF.md](02-BRAND-BRIEF.md) (logo aur brand ka brief) · [03-PLAN.md](03-PLAN.md) (kaam ka plan)

**Faisla jis par yeh research khari hai:** purana design system (naranji `#ff6b35`, Rajdhani italic, maujooda logo) aur 2 Dec ki `feat/design-system` branch ka rang-roop **chhor diya**. Naam **CricAll** aur domain `cricall.online` wohi rehte hain. Code ki technical cheezen (shadcn CLI ki config, contrast test, PWA icon pipeline) dobara kaam aa sakti hain.

**Buniyad:** live site `cricall.online` 375 / 768 / 1280 par dekhi (2 Dec); code (`Header.jsx`, `BottomNav.jsx`, `BrandMark.jsx`, `Shared/branding`); web research (zarye §8). **Had:** kisi user ke saath test nahi hua; competitors ki apps install nahi kin; fonts ke OpenType features (tabular hindse) abhi khud nahi jaanche.

## 1. Aaj ki halat

| Cheez | Kya dekha | Masla |
|---|---|---|
| Logo | Raster PNG: bat, aag wali gend, globe ke nodes, glow aur gradient | 28px par dhundla dhabba; 16px favicon par kuch nazar nahi aata; vector (SVG) nahi; ek rang mein nahi ban sakta; kinaron par transparency ke daag; "bat + jalti gend" har cricket logo mein hai |
| Wordmark | "CricAll." Rajdhani black italic, naranji nuqta | Italic aur patla font chhote size par kamzor |
| Phone navbar | Upar: logo, theme button, "More"; neeche 4 tabs (Home, Matches, Tournaments, Join) | Do jagah navigation (upar More + neeche tabs); theme button upar jagah leta hai (03 §4 kehta hai Settings mein) |
| Tablet 768 | Phone wala layout khinch jata hai: neeche ke tabs door door, card aadhi chaurai par, baqi khali | Tablet ke liye apna layout nahi |
| Desktop 1280 | Upar 5 links + Login + Join Now; do column | Theek; Home ka active naranji pill bhaari |
| Fonts | Google Fonts CSS `@import` (Inter + Rajdhani) | Page rukta hai jab tak font CSS na aaye; offline (PWA) mein nahi; har visitor ka IP Google ko jata hai |
| Chhoti screen | `index.css` mein `p, td, li` 12-14px par zabardasti | 16px ke qaide ke khilaf |

Brand ki "pehchan" (equity) abhi kam hai: site naye users tak pahunch rahi hai, 8 clubs handover ke marhale mein. **Abhi badalna sab se sasta hai;** baad mein jerseys, banners aur aadat ke saath mehnga hoga.

## 2. Navbar: dusre kya karte hain

| Zarya | Kya kehta / karta hai |
|---|---|
| NN/g | Asal navigation hamburger mein chhupane se dhoondna takreeban aadha reh jata hai, waqt aur mushkil barhti hai. Hamburger sirf doosre darje ki cheezon ke liye theek |
| Material 3 (Android) | Window ki chaurai ke mutabiq: **compact < 600** neeche navigation bar; **medium 600-839** navigation rail (baayen khari patti); **expanded 840-1199** rail ya hamesha khula drawer; **large 1200-1599**, **extra-large 1600+** desktop. Yeh window ki chaurai hai, device ki qisam nahi |
| Sofascore | Upar ka hamburger hata kar **neeche navigation bar** lagaya, "taake app mein jaana jaldi ho" |
| FotMob | Neeche tabs, har tab par icon + lafz; Live Activity aur widgets mein live score |
| Tab bar ki had | 5 se zyada tabs nahi |
| Cricinfo (04 §2) | Phone par neeche 5 buttons, tasveer + lafz |

**Natija CricAll ke liye:**
1. **Ek hi navigation model har size par:** phone par neeche 5 tabs, tablet par baayen rail, desktop par upar bar (ya club dashboard mein baayen sidebar). Wohi 5 jagahen, sirf shakal badle.
2. Phone par upar ka "More" button khatam; "More" paanchwan tab ban jaye. Theme, account, install app, About waghera More mein.
3. Scoring screen par koi navbar nahi (aaj bhi chhupa hai), sirf "Back" aur sync ki halat.
4. Match page par scroll ke baad chhoti chipki score patti (mini scoreboard), taake score kabhi nazar se na jaye.
5. Live match ho to Matches tab par laal nuqta.

## 3. Fonts

| Kaam | Ummeedwar | Kyun |
|---|---|---|
| Parhne wala text (UI) | **Atkinson Hyperlegible Next** | Braille Institute ka, kamzor nazar ke liye bana; 2025 ka naya version variable (200-800), 150 zubanen, OFL (muft). Hamare kam parhe likhe aur dhoop wale users ke liye seedha faida: milte julte haroof (I/l/1, O/0) alag |
| Doosra option (UI) | Inter | Aazmaya hua, tabular hindse pakke; lekin har jagah hai, CricAll ko alag nahi karta |
| Score / bare hindse | Barlow Semi Condensed, Big Shoulders Display, Saira Condensed | Patle (condensed) aur scoreboard jaise; ek line mein "186/4 (19.3)" fit. Sports font roundups mein Oswald, Barlow Condensed, Anton aam hain |
| Urdu madad line | **Noto Nastaliq Urdu** ya **Gulzar** (dono Google Fonts par), aaj Noto Naskh | W3C ki Urdu report: Urdu parhne wale Nastaliq ki ummeed rakhte hain, Naskh par girna parhne aur tehzeeb dono ka masla ban sakta hai. Gulzar "typographic" Nastaliq hai (screen ke liye). Chhote size par dono ko 3-5 asli users ke saath aazmana hai |

Zaroori jaanch (plan ka spike): har font mein **tabular hindse** (`tnum`) hain ya nahi, file size, aur Urdu line ki unchai (Nastaliq ko ~2.0 line-height chahiye).

**Load karne ka tareeqa:** Fontsource (npm) se apne server par (self-host), sirf variable file, Latin aur Urdu ke subset, `font-display: swap`, service worker mein precache. Faida: offline PWA mein font, Google ko IP nahi jata (Google ki apni FAQ bhi yeh farq maanti hai; Germany mein 2022 ka GDPR faisla isi par tha), CDN par rukawat nahi. Speed ka farq setup par munhasir hai, is liye pehle aur baad mein naap lenge.

## 4. Responsiveness

- **Mobile pehle**, phir Material ki window classes: compact (phone), medium (tablet khara), expanded (tablet leta / chhota laptop), large aur extra-large (desktop). Tailwind ke `sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536` in ke kareeb hain; naye breakpoints banane ke bajaye inhi ko in classes se jor denge, taake purane pages na tootein.
- **Container queries** (Tailwind v4 mein seedha `@container`): match card, score card, team card apne dabbe ki chaurai par badlen, screen par nahi. Ek hi card main column mein bara aur sidebar mein chhota.
- **Fluid type sirf bare text par** (score, hero): `clamp(min, base + cqi, max)`, aur max kabhi min ke 2.5 guna se zyada nahi (Chrome guidance); body hamesha 16px. Sirf `cqi`/`vw` wala size zoom ko nazarandaz karta hai, is liye rem + fluid.
- Purane global zabardasti size (`p, td, li` 12-14px, 11px rules) khatam.
- Safe areas (`env(safe-area-inset-*)`), `100dvh`, phone ko leta kar scoring.
- Jaanch ke size: 360x640, 375x812, 412x915 (aam Android), 768x1024, 1024x768, 1280x800, 1440x900, 1920x1080; ek sasta Android asli haath mein; dhoop mein poori roshni par.

## 5. Logo aur brand

| Usool | Zarya / wajah |
|---|---|
| Vector master (SVG), 16px favicon se banner tak | Har logo guide; aaj ka PNG is mein fail |
| Chhote size ke liye alag saada nishan | "Bare size par khoobsurat, avatar par mush" |
| 16px "shrink test" | Patli lakeerein aur bareek text gayab ho jate hain |
| Saada magar be-chehra nahi | Itna alag ho ke competitors mein gum na ho |
| Ghisi pitti tasveer se bachna | Stock icons pehchan rokte hain; "avoid list" likh kar rakhna |
| Trademark ki talaash | Kisi aur ke nishan se milta na ho |
| PWA maskable icon | Asal nishan beech ke 80% gol hisse mein; poora background bhara hua; `purpose: "maskable"` alag icon; Maskable.app se jaanch |
| Ek rang aur ulta (reversed) version | Jersey, stamp, embroidery, WhatsApp sticker |

**CricAll ke apne maqamat** jahan logo dikhega: browser tab (16px), phone home screen (PWA icon), WhatsApp share card (Pakistan mein sab se zyada share yahin), club banners aur jersey/cap (embroidery: kam rang, mote hisse), scorebook print, OBS overlay (live stream ke kone mein), Facebook/Instagram avatar (gol kat).

**Ghisi pitti cheezen (avoid list):** do bat cross, aag ya dhuen wali gend, swoosh, globe aur network nodes, gradient glow, aam shield, Pakistan ka chand-tara (qaumi nishan ka istemal), PCB / PSL / ICC / Cricbuzz / CricHeroes se milti shakal.

**Mahaul se aane wale khayal (asli aur alag):** tape ball (bijli ki tape lipti tennis ball, gully cricket ki pehchan), chalk ki crease lines, haath se likha scoreboard aur palatne wale number, scorer ki copy ke khane aur nuqte, teen stumps aur bails, umpire ke ishare (chauka, chakka, out), raat ke floodlight tournament. "Cric + All" ka matlab bhi kahani hai: **cricket sab ke liye** (club, school, college, university, company, NGO).

## 6. Teen rasta (directions)

Teeno ka contrast script se naapa: har text jori 4.5:1 se upar.

| | A. Scorebook | B. Tape Ball (sifarish) | C. Outfield |
|---|---|---|---|
| Khayal | Scorer ki copy: saaf, bharosemand, record | Gully ki tape ball: josh, apna, alag | Hara maidan: cricket ka seedha rang |
| Asal button | Ink blue `#2346c7`, safed text 7.58:1 | Tape yellow `#ffc20e`, gehra text 9.87:1 | Outfield green `#0f6b3e`, safed text 6.58:1 |
| Text | `#1b2a4a` | `#14213d` | `#0e1a2b` |
| Live / wicket | `#c8102e` | `#d7263d` | `#c1121f` |
| Logo ka khayal | Crease lines se bana "C" | Tape lipti gend (gol + tirchhi patti) | Teen stumps + bail, live nuqte ke saath |
| Score font | Barlow Semi Condensed | ~~Big Shoulders Display~~ → Barlow Semi Condensed (spike: Big Shoulders ke hindse hilte hain, [04](04-FONT-SPIKE.md)) | Saira Condensed |
| Khatra | Thora "office" jaisa | Peela text ke liye nahi (safed par 1.62:1), sirf bhare button par | Cricbuzz aur PCB bhi hare hain: gum hone ka dar |

**Sifarish: B, Tape Ball.** Wajah: (1) dhoop mein sab se tez farq (peela + gehra neela); (2) tape ball Pakistan ki grassroots cricket ki apni pehchan hai, yani bilkul CricAll ka user, magar design international; (3) hare aur neele competitors mein alag dikhta hai; (4) do rang mein jersey/embroidery asaan; (5) saada gol nishan 16px par bhi parha jata hai. Khatra aur hal: peela kabhi text ka rang nahi (links neele `#1f4fd1`); school/company ke liye "sanjeeda" dikhne ke liye baqi UI gehra neela aur saaf rakhna.

## 7. Claude ke saath kaise karein (is kaam ke liye)
- Har marhala apni branch/worktree mein, ek PR, pehle `--dry-run` aur screenshots.
- Logo: designer ko [02-BRAND-BRIEF.md](02-BRAND-BRIEF.md) do; ya AI tool ke prompt (brief ka appendix) se khaake, phir designer ya Claude unhein **saaf SVG** mein banaye. AI ki PNG seedha logo nahi banti (aaj ka masla yahi hai).
- Rang aur font ki har tabdeeli contrast test se guzre (2 Dec wala test dhancha dobara use).
- Browser pane mein 360 / 768 / 1280 aur light/dark screenshot har PR mein.

## 8. Zarye
- Navigation: [NN/g hamburger menus](https://www.nngroup.com/articles/hamburger-menus/), [NN/g mobile navigation patterns](https://www.nngroup.com/articles/mobile-navigation-patterns/), [Android: window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes), [Android: adaptive navigation](https://developer.android.com/develop/adaptive-apps/guides/build-adaptive-navigation), [Material adaptive codelab](https://developer.android.com/codelabs/adaptive-material-guidance), [Sofascore new navigation](https://www.sofascore.com/news/sofascores-new-home-screen-a-smarter-faster-way-to-follow-sports), [Pratt: FotMob critique](https://ixd.prattsi.org/2021/09/design-critique-fotmob-android-app/), [Pratt: Sofascore critique](https://ixd.prattsi.org/2026/09/design-critique-sofascore-ios-app/)
- Fonts: [Atkinson Hyperlegible Next (Fontsource)](https://fontsource.org/fonts/atkinson-hyperlegible-next/about), [Adobe Fonts listing](https://fonts.adobe.com/fonts/atkinson-hyperlegible-next), [Sports fonts roundup](https://fontalternatives.com/best-fonts-for/sports/), [Google Fonts blog: Nastaliq](https://fonts.googleblog.com/2023/03/why-are-there-so-few-digital-nastaliq.html), [W3C Urdu gap analysis](https://www.w3.org/TR/arab-ur-gap), [Noto Nastaliq Urdu](https://fonts.google.com/noto/specimen/Noto+Nastaliq+Urdu/about), [Gulzar](https://rightfontapp.com/family/gulzar), [Google Fonts privacy FAQ](https://developers.google.com/fonts/faq/privacy), [Fontsource](https://fontsource.org/docs/getting-started/introduction.md), [WP Rocket on self-hosting](https://wp-rocket.me/blog/self-hosting-google-fonts/)
- Responsive: [Chrome: fluid scaling](https://developer.chrome.com/docs/modern-web-guidance/guides/css/fluid-scaling), [web.dev: container queries](https://web.dev/articles/baseline-in-action-container-queries), [web.dev: fluid type](https://web.dev/articles/baseline-in-action-fluid-type), [Tailwind v4 container queries (SitePoint)](https://www.sitepoint.com/tailwind-css-v4-container-queries-modern-layouts/)
- Logo: [web.dev maskable icons](https://web.dev/articles/maskable-icon), [MDN app icons](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Define_app_icons), [UXmatters: logo across platforms](https://www.uxmatters.com/mt/archives/2025/07/designing-for-versatility-creating-a-logo-that-looks-great-across-different-platforms.php), [Moving Brands: sports logos](https://movingbrands.com/news/how-to-design-a-winning-logo-in-sports-branding/), [Inkbot: fitness logos](https://inkbotdesign.com/?p=270505), [Milanote: logo brief](https://www.Milanote.com/guide/logo-design-brief), [Vistaprint: logo brief](https://www.vistaprint.com/hub/logo-design-brief)
