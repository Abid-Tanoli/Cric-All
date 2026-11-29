# Local cricket ko browse karna: Cricinfo se seekh kar

Tareekh: 29 Nov 2026. Buniyad: espncricinfo.com ko phone (375×812) aur desktop par khud dekha (built-in browser). Sirf **dhancha** (kaunsa hissa kahan, kis tarteeb mein, kaise baanta) liya hai; un ka text, tasveerein ya design copy nahi kiya. Automatic fetch (web-fetch) par site ne 403 diya.

Malik ki darkhwast (29 Nov): "Cricinfo dekho, home page kaisa hai, matches kaise baante hain (naam, tournament, series, region, league, international, domestic, clubs, A teams, under-19, team aur player ranking). Mera kaam local level ka hai: school, university, college, under-age, local club, registered club. Community bhi shamil karo."

## 1. Cricinfo kaise baant'ta hai (jo dekha)

### 1.1 Home, phone par (upar se neeche)
1. **Upar patti:** menu, logo, "Get the App", settings.
2. **Series chips, ginti ke saath:** "Matches (11)", "NZ vs IND (1)", "ILT20 (4)", "WBBL (4)". Tap karne se neeche ki score patti sirf us series ki ho jati hai.
3. **Score patti (side scroll cards).** Har card par:
   - halat (LIVE, STUMPS, RESULT, UPCOMING);
   - match ka naam aur jagah ("2nd Test • Christchurch", "ILT20 • Dubai");
   - dono teams ke chhote naam, score, overs, aur target ("T:177");
   - ek saaf jumla ("India trail by 240 runs", "won by 6 wickets (with 8 balls remaining)", "Match starts in 4 hrs 9 mins");
   - do link: **Schedule** aur **Table**.

   Tarteeb: chalte matches pehle, phir aaj ke results, phir aane wale.
4. Chhoti trending stories (chips).
5. **Match Coverage:** har bari series ka ek tab; us mein video, live mini score, aur report ke links.
6. Points table ka link.
7. Videos ("Must Watch").
8. **Quick links, edition ke hisaab se.** Pakistan edition mein "Pak men's fixtures" aur "Pak women's fixtures" aate hain.
9. Mulk ki khabrein (Pakistan news), Top Stories, Editor's Picks.
10. Trending players, On This Day, Number Crunching (aankron ke dilchasp haqaiq), Team Fixtures (team chips), Writers.
11. **Neeche 5 buttons:** Home, Matches, Series, Videos, News.

### 1.2 Matches (`/live-cricket-score`)
- 3 tabs: **Live Score · Upcoming · Result**.
- **Ek hi chip patti** filter ke liye: Int'l, T20s, ODIs, Tests, Men, Women, Domestic, FC, Youth, List A, Others, Reset. Level, format aur jins sab isi ek patti mein hain.
- Matches **series ke naam se group** hote hain: pehle international, phir leagues, phir domestic, phir youth aur doosre. Har group ke saath "See all" hai.
- **Ek match ki line:**
  - halat;
  - "10th Match, Dubai, 28 Nov 2026, International League T20" (match number, ground, tareekh, series);
  - teams aur score;
  - result ka jumla.
- Jo match live score nahi hua us par **"NOT COVERED LIVE"** likha hota hai: sirf scorecard.
- Neeche tairta hua picker: "Teams ▾ | Series ▾".

### 1.3 Series ka page
Tabs: Home · Fixtures and Results · Table · MVP · Stats · Squads · Teams · Photos.

### 1.4 Teams
Groups:
- Men's international: pehle full members, phir associates.
- Women's international.
- Har league ki teams alag: BBL, BPL, The Hundred, IPL, ILT20, PSL, SA20, WPL, WBBL.

### 1.5 Rankings
- **Team:** har format aur jins ki alag table (Test, ODI, T20I, WODI, WT20I). Columns: Position, Team, Matches, Points, Rating.
- **Player:** format × jins × hunar (Batters, Bowlers, All Rounders), yani 15 tables. Columns: Rank, Name, Country, Rating.

### 1.6 Desktop menu
Live Scores · Series · Teams · News · Features · Videos · Stats · Games · "Edition PK" (mulk ka edition).

## 2. Cricinfo ke darje, hamari local duniya mein

| Cricinfo | CricAll (local) | Data pehle se kahan hai |
|---|---|---|
| International / Domestic / League | **Level:** Local club · Registered club · School · College · University · Company · Foundation/NGO | Club ka `orgType` (`Frontend/Shared/orgTypes.js`); purani teams ka `Team.category` |
| A teams, U19, Women | **Club ki team:** 1st XI · 2nd XI · U19 · U16 · Women | `Team.teamRole` |
| Youth (umar) | **Umar:** Open · U-19 · U-17 · U-15 · U-13 · U-10 | `Team.ageGroup`, `Match.ageGroup` |
| Test / ODI / T20 | **Format:** T20, T10, 6/8 overs, Custom. **Ball:** Tape, Tennis, Hard | `Match.format`, `ballType` (T1.3) |
| Region / mulk | **Shehar / ilaqa** (province se tehsil tak) | `LocationFilters`, [LOCATIONS.md](../LOCATIONS.md) |
| Series | **Tournament / series** | Tournament, Series |
| Edition PK | Shehar ka edition (pehle Karachi) | Abhi nahi (baad mein) |
| Men / Women | Women ki team `teamRole: women` se | Alag filter abhi nahi |

**Pehle se maujood:**
- Backend `/matches`, `/tournaments`, `/teams`, `/players` aur `/organizations` par `?orgType=` filter (`orgTypeFilterService.js`).
- Front end mein `OrgTypeFilter` (ek chhota `<select>`), sirf Matches, Players aur Rankings par.

Yani local level ka data aur API taiyar hai. Kami sirf phone ke liye aasan chips, Tournaments aur Teams par filter, umar ka filter, aur Home ki tarteeb ki hai.

## 3. CricAll mein kya banayein (phone pehle)

> **Malik ka qaida (29 Nov):** Cricinfo sirf **seekhne** ke liye hai, **copy nahi**. Hum yeh lete hain ke matches kaise baante jayen (level, tournament, umar). Un ka layout, lafz, rang ya pehchan wale hisse (series chips ginti ke saath, side scroll score patti) nahi lete. Har screen CricAll ki apni ho: phone par oopar se neeche, bare score, poore naam, kam lafz, aur local levels saamne.

### 3.1 Home (CricAll ka apna, PR #118)
1. **Ek gehra hero:** "Local cricket, live", ek line ka khulasa ("1 live now · 2 coming up · 2 results"), aur **ek bara button**: login nahi to "Score your match free", login ho to "Open My club".
2. **Live now:** har live match ka poori chaurai ka card:
   - teams ke initials aur **poore naam**;
   - **bara score** overs ke saath; doosri team ke liye "Yet to bat";
   - **Follow live** button.
3. **Coming up:** agle 4 matches. Baayen calendar jaisa tareekh ka dabba, phir teams, waqt, tournament aur ground.
4. **Latest results:** aakhri 4, result ka jumla. Haath ke scorecard par "Scorecard only".
5. **Find your team:** bare tiles: Local clubs · Registered clubs · Schools · Colleges · Universities · Companies (`/teams?orgType=…`). Yeh hamari local pehchan hai.
6. Search, tournaments, ad (fold ke neeche), **Community** ki aakhri 3 posts (jab on ho aur khali na ho), stories.

Baad mein (zaroorat ho to): is hafte ke top performers, rankings ki jhalak.

### 3.2 Matches (`/live`)
- Tabs maujood hain: Live · Upcoming · Results.
- **Ek chip patti** (03 §6.9: ek search, zyada se zyada ek filter): All · Clubs · Schools · Colleges · Universities · Companies · Under-19 · Under-15. Level aur umar ek hi patti mein.
- Matches tournament ke naam se group hon. "See all" se tournament hub khule.
- Haath se bhare scorecard wale match par label **"Scorecard only"**. Ab tak ke saare mukammal matches isi qisam ke hain.

### 3.3 Tournaments (`/tournaments`)
- Groups: Now · Upcoming · Finished. Upar wahi chip patti.
- Card: naam, level aur umar ka badge, shehar, kitni teams, tareekhen.
- Tournament hub ke tabs maujood hain: Home · Fixtures · Table · Stats · Teams/Squads · News.

### 3.4 Teams (`/teams`)
- Groups (Cricinfo ke league groups ki jagah): Clubs · Registered clubs · Schools · Colleges · Universities · Companies. Har group ki side-scroll patti, aur ek search.
- Club ki doosri teams (2nd XI, U19, U16, Women) club ke page par, `teamRole` ke label ke saath.

### 3.5 Rankings (`/rankings`)
- **Team ranking** level ke hisaab se alag: Clubs, Schools, Colleges, Universities. Columns: #, Team, Matches, Points, Rating.
- **Player ranking:** Batters · Bowlers · All-rounders, level ke hisaab se. Columns: #, Name, Club, Rating.
- Maujooda page pehle hi Batting, Bowling, All-Rounder, Fielding, Wicket-Keeping aur `OrgTypeFilter` deta hai. Kaam sirf tarteeb aur chips ka hai; rating ka formula T8.5 mein tay hoga.

### 3.6 Community
Malik ne kaha "also include community".
- Home par Community ka hissa (3.1 #6). More mein link pehle se hai: woh tab dikhta hai jab Community on ho aur feed khali na ho.
- Launch par pehli 3 posts malik khud karein: welcome, qaide, is hafte ke fixtures. Tab link sab ko dikhega. Dekhein [launch kit](../launch/SOCIAL-LAUNCH-KIT.md) §6.
- Baad mein: har tournament hub mein "Discussion".

## 4. Kaam (plan 05 mein M8)

| ID | Kaam | Files | Mukammal jab | Size | Depend |
|---|---|---|---|---|---|
| T8.1 | `LevelChips`: `OrgTypeFilter` ka chip version (48px, ek side-scroll patti, URL `?orgType=`) | `components/LevelChips.jsx` | Matches, Players, Rankings par `<select>` ki jagah chips | S | T2.3 |
| T8.2 | Tournaments aur Teams par level chips | `SeriesList.jsx`, `Teams.jsx` | Backend `orgType` pehle se hai; URL se share ho | S | T8.1 |
| T8.3 | Umar ke chips (Under-19 waghera) | Backend list filters (`ageGroup`), chips | Matches, teams, tournaments | M | T8.1 |
| T8.4 | Home: CricAll ka apna design (hero, live cards, coming up, results, level tiles) | `Home.jsx` | 3.1 | M | T2.3 |
| T8.5 | Rankings level ke hisaab se, rating ka formula | `Rankings.jsx`, backend | 3.5 | M | T8.1 |
| T8.6 | "Scorecard only" label | match cards | Haath se bhare match pehchane jayen | S | — |
| T8.7 | Matches tournament ke naam se group | `Live.jsx` | 3.2 | S | — |
| T8.8 | Home par Community ka hissa | `Home.jsx`, community API | 3.6 | S | T8.4 |
