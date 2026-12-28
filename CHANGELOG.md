# Changelog

All notable changes to CricAll are recorded here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). CricAll has no version numbers yet. From 26 Nov 2026 each dated section is the day the change was **deployed**; `[Unreleased]` holds merged changes not yet deployed. Sections up to 25 Nov 2026 use the **merge date**, because deploy dates were not recorded.

> **Kaise update karein (Roman Urdu):** har PR apni ek line `[Unreleased]` mein jodta hai. Deploy ke din `[Unreleased]` ki lines us din ki tareekh ke heading mein chali jati hain. Plan ka task mukammal ho to us ki row [docs/product/COMPLETED.md](docs/product/COMPLETED.md) mein jati hai. Poora tareeqa wahin hai.

Groups: **Added** (new), **Changed** (behaviour changed), **Fixed** (bug), **Security**, **Removed**, **Maintenance** (scripts, backups, deploy), **Documentation**.

## [Unreleased]

### Added
- Help on the hard screens (PRD R13): a "?" beside the title of Create an organization, on the club's Matches tab, in the match setup and on the scoring screen opens a short sheet with up to four steps in the screen's own words and one Urdu line. With `VITE_HELP_WHATSAPP` set (CricAll's own help number, any way of writing it) the sheet also has "Ask on WhatsApp", which opens a chat that names the screen; until then that button stays hidden. Setting the number later is one line in the root `.env` and a rebuild of `user-frontend` (`docs/vps-deploy-runbook.md` §12) ([#184](https://github.com/Abid-Tanoli/Cric-All/pull/184)).
- Compare players opens with the player you came from: the Compare button on a player's page names them in the link, and the page now reads it (it opened empty). A link can name both players too (`/compare/<id>/<id>`) ([#180](https://github.com/Abid-Tanoli/Cric-All/pull/180)).
- On Videos, a card opens its video in a new tab; before, a tap did nothing ([#180](https://github.com/Abid-Tanoli/Cric-All/pull/180)).
- Link previews and search results for public pages (design D5): match, team, club, tournament and player links now carry their own title, description and picture instead of the home page's. `GET /api/seo/page?path=` returns the User app's page with that page's title (for example `Sky Sports vs Young Star, All Baldia T20 – Scorecard | CricAll`), a one-line summary (the result with venue and date, the live score, or when and where), share tags, canonical link and JSON-LD (`SportsEvent` for matches and tournaments, `SportsTeam`, `SportsOrganization`, `BreadcrumbList`). Host nginx sends those paths to it, a one-time change in `docs/vps-deploy-runbook.md` §11; without it the site works as before. Every visitor gets the same HTML, and a private team or club, a draft scorecard, an unaccepted match request or a fixture name gets the plain page. A player preview names the player and a public team only, with the site picture instead of the photo and no person data. After an in-app navigation the app reads the same values from `GET /api/seo/meta`, so the tab title, the share menu and the JSON-LD follow the page; the share tags now follow every page, and Home has `WebSite` JSON-LD. The site-wide `Organization` JSON-LD, which Ahrefs flagged as incomplete, now has an id, a description, the logo's size and the area served, and `WebSite` points at it. Every page also carries the Ahrefs site-verification meta tag, so the Ahrefs project can be verified once this is deployed ([#152](https://github.com/Abid-Tanoli/Cric-All/pull/152)).
- Design foundation D0: shared page patterns in `Frontend/Shared/ui/patterns` (PageHeader, SectionHeader, EntityHeader, EntityCard, StatTile, MatchRow, Segmented, ResponsiveFilters with a phone filter sheet, Callout, EmptyState, ErrorState); title sizes `text-title-page`, `text-title-section` and `text-title-card`; a dev-only `/_kit` preview page; and a design ratchet test that stops card shadows, big radii, `font-black`, italics, gradients, extra Night Ink bands, old colour names and hand-made page buttons from growing ([#143](https://github.com/Abid-Tanoli/Cric-All/pull/143)).

### Changed
- A page about one player never carries ads, and player pages stay out of the sitemap. Many players are school-age and the app cannot tell who is. Ads are still off on the live site; the Players list keeps its ad places ([#182](https://github.com/Abid-Tanoli/Cric-All/pull/182)).
- One calm look on every screen (the end of the design ratchet's list): cards have a border instead of a shadow, one corner size, three text weights, no slanted text and no gradients, in both apps and the scoring console. Shadows stay only on things that float (menus, dialogs, toasts, the install banner), and the Night Ink band only on the Home hero and the match score band; the headers of the join form, International and the older cards are light. The match summary, Compare players, Videos, Blogs, the league, international and incubation team pages and the live-data match and series pages are rebuilt on the shared patterns ([#180](https://github.com/Abid-Tanoli/Cric-All/pull/180)).
- The public page of an Event (made by a club, a handler or an admin) and of an older Series is now the same page as a tournament's: the same header, tabs with their own links, side column with the table and leaders, and Share. An old link that holds a match id opens the match. A link that leads nowhere says "Tournament not found" with a button to the list, and a page that cannot reach the server offers "Try again" (both used to say "Series not found") ([#178](https://github.com/Abid-Tanoli/Cric-All/pull/178)).
- Account, My players and the club settings on template E (design D4 follow-up): one column with a section per group and the Save bar stuck to the bottom, kit buttons, fields and badges, and the delete questions in the kit dialog (Escape and the phone Back close it). On My players, Edit now brings the form into view. Hand-made page buttons go from 251 to 242. ([#167](https://github.com/Abid-Tanoli/Cric-All/pull/167))
- Club dashboard on the kit `Button` and `Card` (design D4 follow-up): the club Home (Start a match, Teams, Tournaments, Start or Continue scoring, the Live and next card), the links under More, the invitation Accept and Decline, and Create my club no longer use the old `ui-button` / `ui-card` classes. Same 56px height and the same colours; hand-made page buttons go from 253 to 251. ([#166](https://github.com/Abid-Tanoli/Cric-All/pull/166))
- Ad places rebuilt for every screen size (design D6); ads stay off on the live site until AdSense approves and Abid turns them on. An ad unit now keeps its space before it loads (300x250, 728x90 or 300x600), shows a quiet "Advertisement" label with 24px of room above and below instead of a 100px gap, and stays as a light box when no ad comes, so the page no longer jumps. The AdSense script loads only when the first unit comes near the screen. Units go after the 6th row of Rankings, between tournaments on Matches, after the 12th card on Players and Tournaments and between team sections, after the number tiles on team, club, player and tournament pages, under the open match tab below 1280px, after the scores on Home, and once at the end of owner pages; from 1280px one 300x600 unit sticks in the right column of detail and match pages (new `VITE_ADSENSE_SLOT_RAIL`). At most 3 units in a phone page and 2 plus the side unit on wider screens; none on News, outside feeds, forms, scoring, sign-in, empty or error pages. `VITE_ADS_PREVIEW=true` shows labelled boxes locally without loading Google ([#154](https://github.com/Abid-Tanoli/Cric-All/pull/154)).
- Admin and forms on the shared patterns (design D4): a new form template (`FormPage`, `FormSection`, `FormActions`) puts a form in one column at most 640px wide, each group of fields in a bordered card, and the Submit bar at the bottom of the screen, above the phone's bottom bar. Create an organization uses it, from the "what are you registering" step to the success screen. In Admin the page padding now comes from the layout (a missing space in its class meant pages never got it), so pages lost their own Night Ink bands, padding and second Back links. The dashboard has a light header with one "Create match or tournament" button, four number tiles, quick links, and recent matches with a Live badge and "Not started" instead of 0/0. Teams has one filter row instead of a pile of chips and calm team cards; a team page has the shared header and underline tabs; Edit team has tab names that fit a phone, a Save bar that stays in reach, and the squad shows player names instead of ids. Event pages use the shared header and tabs. Modal and table headers across Admin are light instead of Night Ink, each screen has one yellow main button with the rest outlined, and the top bar uses kit buttons with a proper menu icon. Across both apps over 4,000 old style uses went: card shadows 425 → 189, big radii 407 → 133, `font-black` 1,651 → 606, italics 65 → 30, Night Ink bands 163 → 44 and old colour names 4,388 → 1,800 ([#150](https://github.com/Abid-Tanoli/Cric-All/pull/150)).
- Match page and Home on the shared patterns (design D3): the match page has one Back and one "…" menu for Share and Print or save as PDF, instead of a toolbar that repeated CricAll and had its own theme button. The score band now shows the Live badge (it never appeared) or the result, Player of the Match is an award callout instead of a yellow warning, and the innings switch is a neutral control with full team names. Match tabs fit the screen: three on a phone, four from 768px, six from 1024px and all twelve from 1280px, the rest under More, so no label is cut off on a phone or tablet any more. The Summary and Playing XI tabs lost their Night Ink bands, shadows and italics, and the venue shows the place instead of "[object Object]". Home has one button in the hero and no counts, then Live now, Latest results, Coming up, Find your team and Tournaments; Stories appear only when there are posts, so a slow or failed load no longer shows a message. The Home search box is a light field. The Z3 and Z5 ad places are set; ads stay off until D6 ([#149](https://github.com/Abid-Tanoli/Cric-All/pull/149)).
- Detail pages on the shared patterns (design D2): the team, club, player and tournament pages open with the same light header (logo or initials, name, chips, Share), up to four neutral number tiles, and one tab row with a blue underline that keeps three tabs on a phone and puts the rest under More. At 1280px and wider a right column holds top performers, player details or the tournament table and leaders. The club page gains Squad, Photos, Videos and Posts tabs (from the club page branch), each shown only when it has something in it, and returns to the top when you open it. A live match row says "Yet to bat" instead of 0/0 for the side that has not batted. The tournament tabs, sidebar, share menu and form tracker lost their Night Ink bands, shadows and heavy type ([#147](https://github.com/Abid-Tanoli/Cric-All/pull/147)).
- List pages on the shared patterns (design D1): Matches, Tournaments, Teams, Players, Rankings and News have a light page header instead of a Night Ink band, a neutral switch for All / Live / Upcoming / Results and Team / Player, one filter row that becomes a "Filters" sheet on phones, and calm cards with no shadow, gradient or italics. Rankings has one Place filter instead of separate City and Country boxes, and the player board filters by team instead of a free-text scope. Filter selects are `rounded-lg`, team section titles are proper plurals ("Industries"), and the news cards and loading boxes lost their shadows and heavy type ([#145](https://github.com/Abid-Tanoli/Cric-All/pull/145)).
- Kit `Card` has a border and no shadow, on the tokens.css colours; kit `Badge` has `live`, `neutral` and `warning` variants and 14px text ([#143](https://github.com/Abid-Tanoli/Cric-All/pull/143)).

### Fixed
- Scoring requests repeated on a weak net no longer change the match: a second `POST /end-innings` after the next innings has started answers 200 with `duplicate: true` and leaves the match live instead of putting it back into the innings break, and a repeated `POST /start-next-innings` answers 200 with `duplicate: true` instead of 400.
- A scorer (a member with only the Score Handler role, or a visiting club's scorer the host chose) can now go from one innings to the next. At the innings break they got an empty "Openers" step with no player list and no way on, because the server let only the owner, admin and manager set the batters. The same happened after "Retired Hurt", and changing a batter by tapping the name was refused. `PUT /api/matches/:matchId/openers` now needs `score_match`, like the other scoring routes; the Playing XI, squad, roles, 12th Man and bowling XI still need `create_match`. In the app the club still sets the first openers: after the toss a scorer now reads "Match setup needed" instead of the empty step. The route no longer writes to a finished innings or match (409 `INNINGS_COMPLETED` / `MATCH_NOT_SCORABLE`).
- The openers step no longer sends the last innings' players. With the scoring screen open since the first innings, pressing "Start Live Scoring" without choosing saved the old batters and bowler, now on the wrong sides, while the lists read "Select Striker..."; it now asks for all three.
- Innings break: the ball that ended the first innings put its batters at the crease of the second, so the public page showed the fielding side's players as batting, the scorer never got the innings break screen, and the server took balls from them. The next innings now starts with nobody at the crease until its openers are chosen, and a batter listed only for the other team (saved XI or squad) is refused, as openers, as the new batter or with a ball (400 `BATTER_NOT_IN_BATTING_TEAM`). Players on no list, and matches with no saved line-up, score as before. Matches already saved at a break show no batters until the chase starts ([#201](https://github.com/Abid-Tanoli/Cric-All/pull/201)).
- Super over: the picker offers the side that batted second in the match, which bats first in a super over. It went by the order of the teams, so after a toss that sent the second team in first it named the wrong side, and the server saved those players without a word ([#201](https://github.com/Abid-Tanoli/Cric-All/pull/201)).
- Match page: a finished match no longer says "Live". It opens on the Scorecard, has no Live tab, and leads with Scorecard, Commentary and Info on a phone. The score band shows both teams' scores all the time, with the side at bat biggest and the winner standing out after the match; a match that has not started shows no 0/0. A chase now shows its target, the runs and balls left and the required rate, which never appeared before. A tied match waiting for its super over says "Match tied", not "Upcoming" ([#201](https://github.com/Abid-Tanoli/Cric-All/pull/201)).
- A bowler listed only for the batting team is now refused too, with a ball, when a bowler is chosen and for a super over (400 `BOWLER_NOT_IN_BOWLING_TEAM`), the same rule #201 gave the batters. Players on no list, on both lists, and matches with no saved line-up score as before. `node src/scripts/checkWrongTeamScorecards.js` lists saved matches that hold a batter or bowler of the wrong team; it only reads.
- The Admin player page shows the role icon for batting and bowling all-rounders again: their icon names did not exist in the icon set, so the round avatar, the role under the name and the playing profile showed nothing. They now use the all-rounder target icon, and a test checks every role the player form offers ([#200](https://github.com/Abid-Tanoli/Cric-All/pull/200)).
- The player form on sign-up now ties each label to its field, so a screen reader reads "Full Name", "Playing Role" and the rest with their inputs and a tap on a label puts the cursor in its field (the Admin copy already did). In both copies an error under a field is now read out with that field and marks it invalid. New tests check every labelled field by its label, the errors and axe's form rules ([#196](https://github.com/Abid-Tanoli/Cric-All/pull/196)).
- Sign-up now takes only the playing roles, batting styles and bowling styles the player form offers. The sign-up API accepted any text up to 60 characters in these three fields, so a request could save a role or style the rest of the app does not know; an unknown value now gets a 400 that names the field. The sign-up form is unchanged: it already offers only these values ([#188](https://github.com/Abid-Tanoli/Cric-All/pull/188)).
- Login, sign-up, password reset and code limits count each visitor. Behind nginx every visitor had the proxy's address, so the whole site shared 25 logins in 5 minutes and 5 password resets in 15. The backend now reads the visitor's address from `X-Forwarded-For`, only when a proxy named in `TRUST_PROXY` sent it (Docker Compose names the private ranges), so a made-up address gives no fresh limit; an IPv6 visitor counts by /64 network. The limits also last as long as they say: a clean-up threw their counts away after a minute. Trying again while blocked no longer makes the wait longer. **Before the deploy:** `docs/vps-deploy-runbook.md` section 13 (nginx must add the header) ([#202](https://github.com/Abid-Tanoli/Cric-All/pull/202)).
- Opening a match to score: the setup opens on the right step every time, and a live match opens on the scoring pad. When the live connection came up before the match list, its refresh showed the match first and the real opening never ran, so the setup sat on step 1 (format) even with the Playing XI saved, the full squads did not load, and a live match could open on the setup ([#185](https://github.com/Abid-Tanoli/Cric-All/pull/185)).
- Editing a ball now carries the free hit with it. A ball edited into a no-ball makes the next ball a free hit (the "Free Hit next" mark, and a batter bowled or caught on it is not out), and a no-ball edited into a legal ball takes the free hit away; the balls after it, and Undo, follow. An edit that would put a wicket on a ball it could not fall on (bowled off a no-ball, or a later ball's catch that would now be on a free hit) is refused with 409 `EDIT_WICKET_USE_UNDO`. The match page's Analytics tab now counts fours and sixes from the scorecard, the same count as the tournament pages, so they follow an edit and include a four off a no-ball; before, they came from a separate count that an edit never changed ([#183](https://github.com/Abid-Tanoli/Cric-All/pull/183)).
- Editing a ball now settles the match. An edit that takes the chase to its target (or makes a ball the innings' last) ends the innings or the match there, with the result, the same as scoring it that way; the scorer sees "The match is over". An edit that would change a finished result, such as the winning four edited to a dot, is refused with 409 `EDIT_RESULT_USE_UNDO` and saves nothing, because rankings, player figures and the points table are built on that result. The "Match Completed" screen now has "Undo last ball", which opens the match again after a confirm; before, a match that ended on a mistake could not be undone from the app. Two older faults found on the way: a match cut short is now won by its revised target (chasing 11 and reaching 12 against 20 was given to the side that lost), and undoing the last ball of a super over keeps it a super over instead of going back to a tie. The target, the required run rate and the winning margin follow an edit too ([#181](https://github.com/Abid-Tanoli/Cric-All/pull/181)).
- Live Stats in the scoring console: "Remaining Overs" counts down from the match's overs. In the first innings it showed the overs already bowled ("0.1" after one ball of a T20), and in a chase it could end in a long tail of digits ([#180](https://github.com/Abid-Tanoli/Cric-All/pull/180)).
- Scoring console: the win bar shows the two teams in two colours (both halves were the same blue), and "Match Completed" no longer prints a bare "0" under the overs ([#180](https://github.com/Abid-Tanoli/Cric-All/pull/180)).
- Admin Sync panel: the on/off settings look like switches again (they were stretched into blobs) and each has a name for screen readers. Blue buttons no longer turn yellow with pale text under the pointer ([#180](https://github.com/Abid-Tanoli/Cric-All/pull/180)).
- Dialogs and sheets dim the page behind them again. Their backdrop class (`bg-overlay`) had no colour since design D4, so the page behind an open dialog stayed at full brightness; `tokens.css` now defines it ([#179](https://github.com/Abid-Tanoli/Cric-All/pull/179)).
- `GET /api/series/:id` answers again for Events and Series. It failed with 500 for every one of them (a missing import), so an Event link by slug, as the lists and the search make it, opened "Series not found". This API and the matches, stats and squads beside it now leave out drafts, match requests the other club has not accepted, and private teams with their players, like the tournament and match lists do ([#178](https://github.com/Abid-Tanoli/Cric-All/pull/178)).
- Tournament Table and Stats: the top-four rows and the Wickets column had green numbers on a strong green fill, and in dark mode one line of the Player of the Tournament card was dark on dark. Both are readable now, also on the Admin event table ([#178](https://github.com/Abid-Tanoli/Cric-All/pull/178)).
- Editing a ball now moves the strike with it. Making a dot a single (or any odd change in the runs run) gives the balls after it to the other batter: their runs, balls faced, strike rate, shots, commentary names, wagon wheel and stands, and who is on strike now; the scorer sees "The strike has changed: check who is facing." It stops at the next wicket, because an edit never changes who was out, and where the scorer had set the batters by hand. A non-striker's run-out can no longer be edited to caught, bowled, LBW, stumped, hit wicket or hit twice, which showed the wrong batter out: the Edit ball screen leaves them out and the server answers 409 `EDIT_WICKET_USE_UNDO`. An edit now counts the over's maiden again. Undo gives a maiden back even after the next over has begun (the over's maiden mark was lost on the next ball). An edit also waits its turn with scoring and Undo (409 `SCORING_IN_PROGRESS`), and scoring no longer writes the old per-ball partnership records, which were wrong and which only matches without stands of their own still read ([#177](https://github.com/Abid-Tanoli/Cric-All/pull/177)).
- Match Analytics tab: the partnership wheel's "Total" and run count were white, so on the white card in light mode they did not show; they now use the text colours (and the card lost its `rounded-3xl` and `font-black`). The Projected Score card shows overs in cricket notation ("7/1 (0.4 ov)" instead of "0.6666666666666666 ov"), and after the first over it no longer counts the overs twice ("1.1 ov" and a CRR of 10.29 for 12 runs, not 2.17 overs and 5.54). Its chart bars read "First over: projected 480" or "After 3 overs: projected 200" instead of "Over 0: 480" ([#173](https://github.com/Abid-Tanoli/Cric-All/pull/173)).
- Editing a ball (`PUT /api/matches/:matchId/edit-ball`) now leaves the innings as if the ball had been scored that way. Before, a bye or leg-bye's runs stayed in the total when edited away and were charged to the bowler when edited in, a wide with runs counted those runs twice, dot balls never changed, the ball kept its old extra label, a run-out still counted as the bowler's wicket, and the fall of wickets kept the score from before the edit. An edit can no longer add or take away a wicket: the server answers 409 `EDIT_WICKET_USE_UNDO`, and the scorer's Edit ball screen says to undo back to that ball and score it again. It can still change how a batter was out; the batter's card, the fall of wicket and the bowler's wickets follow ([#171](https://github.com/Abid-Tanoli/Cric-All/pull/171)).
- The Analytics tab's partnership wheel now shows the same stands as the Partnerships tab. Its routes (`GET /api/matches/:id/partnerships/:inning` and `.../active`) read the match's own stands instead of the separate per-ball partnership records, which left out the wicket ball and each new pair's first ball; an old match with no stands of its own still gets those records. In the second innings the wheel's shares are now worked out from that innings' score, not the first innings'. The two routes also hide a draft or a match request the other club has not accepted, as the Partnerships tab already did ([#171](https://github.com/Abid-Tanoli/Cric-All/pull/171)).
- Match commentary reads overs the way the score does: the first over's balls are 0.1 to 0.6, not 1.1 to 1.6, so a wicket on the second ball is 0.2 in the commentary and in the fall of wickets alike. After a wicket, the over's "At the crease" names the new batter ("0 (0)") before he faces a ball, taken from the next delivery or, for the over still going on, from the innings' batters at the crease; before, it listed only the batter left (QA, 16 Dec 2026) ([#168](https://github.com/Abid-Tanoli/Cric-All/pull/168)).
- The club Members screen now reads "Adding…" on the busy Add member button, "Loading members…" while the list loads, and has a middle dot between the member count and its note. The file held these three characters in a broken encoding, so members saw garbled letters in their place ([#163](https://github.com/Abid-Tanoli/Cric-All/pull/163)).
- On a live match, the stand a wicket just ended no longer shows as the current partnership before the new pair faces a ball. The Live tab's "Part:" figure and the "Current Partnership" card now read 0 (0b) until then, and the Partnerships tab (`GET /api/matches/:id/partnerships`) no longer marks the ended stand "(Current)". The same tab also printed each wicket number twice ("11st Wicket Partnership"); it now reads "1st Wicket Partnership". Matches scored before the partnership fix above have no end mark on their stands, so they show as before ([#165](https://github.com/Abid-Tanoli/Cric-All/pull/165)).
- The Admin team form no longer asks for `/api/organizations/roots?category=undefined` when a team's main organization has no category; it shows that organization on its own. The API answers 400 (`UNKNOWN_CATEGORY`, `INVALID_CATEGORY`) for a category it cannot use instead of a 500, and an unknown category no longer lists every main organization. Looking a category up by slug or name (`?category=school`) works now; before, every value that was not an id failed the same way ([#164](https://github.com/Abid-Tanoli/Cric-All/pull/164)).
- A batter's head-to-head record against one bowler (`GET /api/players/head-to-head/:batsmanId/:bowlerId`) now gives a real em dash (—) as the average when the batter was never out to that bowler. It sent garbled text instead, because the dash had been saved in the wrong encoding ([#162](https://github.com/Abid-Tanoli/Cric-All/pull/162)).
- After a wicket, the partnership is kept under the right pair. The wicket ball (its runs, and its ball when legal) now counts in the stand it ends, and the next pair's stand opens on their first ball with the two batters who faced it. Before, the wicket closed the stand and then a new stand was opened for the wicket ball's own batters, one of them the batter just out: the ended stand lost its last ball, and the next pair's balls and runs went into the out batter's stand. Each stand's start and end wicket are now saved with the match (the save used to drop them, so an ended stand read back as still open). Undo and ball edit replay the innings' stands from its balls, so they follow the same rule, and a ball edit now saves the edited ball's extras. Saved matches are not backfilled: their stands stay as stored until a ball in that innings is undone or edited (QA of 8 Dec, partnership after a wicket, 16 Dec 2026) ([#161](https://github.com/Abid-Tanoli/Cric-All/pull/161)).
- Batters at the crease who have not faced a ball now show as batting. A batter gets a row only when a ball is scored to them, so the non-striker who had not faced yet and a new batter after a wicket were missing from the public scorecard and listed under "Did not bat", and the Live tab said "Batters will appear after scoring starts" or showed one batter. They now show as "not out 0 (0)", and the list under the scorecard is "Yet to bat" while the innings is on and "Did not bat" once it is over (QA, 15 Dec 2026) ([#160](https://github.com/Abid-Tanoli/Cric-All/pull/160)).
- Small scoring bugs from the 8 Dec QA. A run tapped while the last ball is still saving now stays for the next ball; before, the reset after the save wiped it and the next Submit sent a Dot. A no-ball now counts as a ball faced by the striker (a wide still does not), on scoring, undo and ball edit. The fall-of-wicket over counts the wicket ball (out on the 3rd ball of the 2nd over is 1.3, not 1.2). The scorecard's How Out column names the fielder and the bowler ("c Fielder b Bowler", "run out (Fielder)", "c & b") and fills the Bowler column. Team and club match cards, and the live match link preview, show overs from the ball count (1.4, not "1"). A ball in the first over can be edited again (the edit route refused over 0). Matches scored before this keep their stored balls faced and fall-of-wicket overs (QA small bugs, 15 Dec 2026) ([#158](https://github.com/Abid-Tanoli/Cric-All/pull/158)).
- The player, team and club pages no longer jump while they open. Until the data arrived each page was one "Loading..." line, so on a phone the footer showed half way up the screen and then jumped off it (layout shift CLS up to 1.13 at 375x812 on a slow connection; locally the fast API hid it on the team and club pages). The loading state is now a placeholder in the shape of the header, the four number tiles, the tabs and the panels, at least one screen tall, so nothing moves (CLS 0 at 375, 768 and 1280) ([#156](https://github.com/Abid-Tanoli/Cric-All/pull/156)).
- A club with one team can now start a tournament. A club tournament may be created with any number of teams, even just its own one, and filled up later with its own teams and other clubs' teams by invite. The minimum (knockout 2, league 3, group stage and mixed 4) now applies when fixtures are made: until then the Fixtures tab says how many teams are missing, and the server answers 422 `TOURNAMENT_NEEDS_TEAMS` to fixture preview, apply, a single tournament match or a club match filed under the tournament. A tournament also needs its minimum to go live. Once fixtures exist, team changes keep the minimum again. Invites still waiting do not count for fixtures. A tournament takes CricAll teams only, so a club's own guest sides (opponents typed by name) are refused. The platform tournament route keeps the minimum at creation (QA gap 3, 15 Dec 2026) ([#157](https://github.com/Abid-Tanoli/Cric-All/pull/157)).
- A tournament host can no longer put another club's team in its tournament without asking. The host invites the team (new tournament form, or the tournament's Teams tab: "Teams from other clubs"); the other club's owner and admins get an email, and the team joins only when that club accepts under Matches > Tournaments > Tournament invites (`GET /api/organizations/:id/tournament-invites`, `POST .../tournament-invites/:tournamentId/respond`). Until then the team is not in the tournament: no fixtures, groups or points, and it is not shown on public pages; a waiting invite still counts toward the minimum team count. The host sees each invite as waiting or declined, can withdraw a waiting one and ask again after a decline. Only public, non-guest teams of active clubs can be invited (at most 5 waiting invites from one host to one club); teams with no club are refused. A series is now played only between the club's own teams; to play another club, send a match request. Tournaments that already hold another club's team are left as they are (QA gap 6, 14 Dec 2026) ([#153](https://github.com/Abid-Tanoli/Cric-All/pull/153)).
- A club can now ask another CricAll club's real team for a standalone match. The match form has "Another club on CricAll (search)": search by team or club name (`GET /api/organizations/:id/opponent-teams`, public non-guest teams of active clubs only). The fixture is a request: the other club's owners and admins get an email and see "Match request from …" with Accept and Decline (`POST /api/organizations/:id/matches/:matchId/respond`). Until they accept, the match stays off every public list and page and cannot be set up or scored (409 `MATCH_REQUEST_PENDING`); declining calls it off (409 `MATCH_REQUEST_DECLINED`) and the asking club sees the answer. One club may have at most 5 unanswered requests waiting at another club. Before this only a private guest copy of the opponent could be made (QA of 8 Dec, gap 2) ([#151](https://github.com/Abid-Tanoli/Cric-All/pull/151)).
- Club vs club fixtures now open to the visiting club. Its Matches list and club home show the fixture as "Away · hosted by" the host, and its owner or admin can set its own Playing XI, captain, 12th Man and Super Sub (only for its own team; the host's team answers 403 `MATCH_TEAM_NOT_YOURS`). Toss, edits, call-off and the scorer choice stay with the host (403 `MATCH_HOST_ONLY`). Scoring stays with the host club unless the host picks a scorer from the visiting club: the Scorer panel now lists both clubs' scorers (new `GET /api/matches/:id/scorer-candidates`), and a visiting member who was not picked gets 403 `MATCH_SCORER_NOT_ASSIGNED`. Before this the visiting club could not see the fixture at all (QA of 8 Dec, gap 4) ([#148](https://github.com/Abid-Tanoli/Cric-All/pull/148)).
- Scoring keeps innings in order. The server used to take balls for innings 2 while innings 1 was still being played, and then closed the match with a result; it now answers 409 `INNINGS_NOT_STARTED`, refuses balls for an innings once a later one has begun (`LATER_INNINGS_STARTED`), and Undo takes the later innings' balls off first ([#146](https://github.com/Abid-Tanoli/Cric-All/pull/146)).
- Sign-up as a club, school, company or foundation no longer makes a second club. The server used to create a bare copy at sign-up (typed "other", no team, category School by default) before the app opened the club form, so new owners ended up with two clubs of the same name. Sign-up now makes the account only, the redundant category picker is gone, and the club form opens with the name already filled in, so the one club gets its real type and first team ([#144](https://github.com/Abid-Tanoli/Cric-All/pull/144)).
- Admin "Forgot password" now emails the link, through the same mail service as the sign-up code. Before, the link was only written to the server log, so the admin never got it. The link works once (also when two requests arrive together) and for 30 minutes, asking again replaces it, and the answer is the same, and as fast, for an address that is not an admin's. In production the link never goes to the log: without SMTP or `ADMIN_URL` nothing is sent and the log says why. Request logs and error reports now hide the token in reset addresses, for users too.

### Removed
- 59 files that no page opened (4,353 lines): 33 in Admin (one-line files that only pointed at Shared scoring, five small scoring wrappers, and the old `ManageMatches`, `EventSquadModal`, `PlayingXISelection`, `SquadSelectionModal` and `TossManager`), 11 in Shared (the old `ui/BigButton`, `Card`, `Field` and `Sheet`, `services/api` and `auth`, `index.js` and three more) and 15 in User (`DetailedScorecard`, `CommentaryFeed`, `LiveCommentary`, `ScorecardExport`, `HeadToHead`, `UmpirePanel`, `heroColour` and others). Nine Admin tests now check the Shared scoring files directly; the three tests that only checked removed files went with them. User lint 9 → 1, the page button ratchet 224 → 215 ([#192](https://github.com/Abid-Tanoli/Cric-All/pull/192)).
- User `pages/Series.jsx` (the old page behind Event and Series links), the old Home layout in `pages/Home.jsx` (the file now only loads the data for the current Home), and what only they used: `KnockoutRounds.jsx`, `knockoutBracket.js` and the unused quick form `CreatePlayerProfile.jsx`. `VITE_SIMPLE_UI=false` still brings back the old menu, Matches page and club dashboard, but no longer the old Home. `font-black` goes from 493 to 431 and old colour names from 1,462 to 1,226 ([#178](https://github.com/Abid-Tanoli/Cric-All/pull/178)).
- More of the older match view in User (1,135 lines): `components/InningsDashboard.jsx`, `OverTimeline.jsx`, `PlayingXI.jsx` and `Scoreboard.jsx`, which only the files removed in [#174](https://github.com/Abid-Tanoli/Cric-All/pull/174) used, and `pages/PointsTable.jsx`, which no route or page used (only its own test, removed with it). The tournament table people see is `pages/tournament/tabs/TableTab.jsx`, unchanged. Design debt drops: card shadows 172 to 164, big radii 125 to 114, `font-black` 576 to 493, Night Ink bands 39 to 37, old colour names 1,670 to 1,462 ([#175](https://github.com/Abid-Tanoli/Cric-All/pull/175)).
- User `components/Commentary.jsx`, `MatchTabs.jsx`, `MatchView.jsx` and `BqScoreboard.jsx` (1,140 lines): an older match view that no route or file used (the match page is `EnhancedMatchTabs`, and its Commentary tab is `CommentaryTab.jsx`). Its `Commentary` counted the overs twice after the first over, but no user could reach it. Design debt drops: card shadows 189 to 172, big radii 132 to 125, `font-black` 603 to 576, italics 30 to 28, Night Ink bands 44 to 39, old colour names 1,796 to 1,670 ([#174](https://github.com/Abid-Tanoli/Cric-All/pull/174)).
- Admin `pages/TeamProfile.jsx`: an old team page that no route or file used (Admin opens a team through its team detail and edit pages). Hand-made page buttons go from 242 to 237. ([#169](https://github.com/Abid-Tanoli/Cric-All/pull/169))

### Maintenance
- The local e2e script (`npm run test:e2e`) knows two rules the app has had for a while: a no-ball counts as a ball the striker faced, and the ball that reaches the target finishes the match. Scenario 1 failed on both while the app was right. Its scorecard rules now have a test that plays the same 127 balls and the chase through the scoring engine without a server, and `npm test` (so CI) runs all of `test/e2e/*.test.js`; before, only one of those four files ran there. No app code changed.
- Admin app lint is clean (13 warnings to 0, and its cap is now 0). The 12 effects with incomplete dependency lists now list what they use: a loader that a button or a save also calls is a callback, the others live inside their effect, the blank award forms are module constants, and the team form's organization chain is a plain module function. The toast provider has its own file (`ToastProvider.jsx`), so `Toast.jsx` exports only the hook. Screens load as before: new tests (`effectDependencies.test.jsx`, `ToastProvider.test.jsx`) check that each screen asks once per id, the live match view asks every 5 seconds from one timer, Rankings loads per tab and on Refresh, and toasts show and close ([#198](https://github.com/Abid-Tanoli/Cric-All/pull/198)).
- User app lint is clean: the player form reads the chosen place with react-hook-form's `useWatch` instead of `watch()`, which the React compiler could not optimise, and the User lint now allows no warnings (`--max-warnings 0`). Two new tests pin the form's place picker: a saved place shows when editing and the old-address note goes once a city is chosen, and the chosen place is sent with the form ([#195](https://github.com/Abid-Tanoli/Cric-All/pull/195)).
- CI now runs `npm run lint` for the User and Admin apps on every pull request, before their tests. A lint error, or more warnings than each app allows (User 1, Admin 13), fails the check; the User app's limit is new ([#193](https://github.com/Abid-Tanoli/Cric-All/pull/193)).
- User app lint, third part: the 9 effects that set state as they start and the 6 incomplete dependency lists are fixed (24 → 9; the 9 left are 8 in files no page opens and one warning about react-hook-form). Loading screens now follow from which request the data on screen belongs to, so they look the same as before: Home's tournaments, the club home, tournament articles and photos, the league page, the shot zones, and the international match and series pages; the install banner and button, the match toasts and the provider status check changed the same way. Two small fixes came with it: the shot zones no longer show an older innings when its answer arrives late, and the Partnerships tab loads again when a new innings starts. 13 new tests pin what each screen shows ([#191](https://github.com/Abid-Tanoli/Cric-All/pull/191)).
- User app lint, second part: the 28 places where a file exported a helper next to its component are fixed (52 → 24), so editing such a file keeps the page's state instead of reloading it. Helpers other files use moved to plain `.js` files (`utils/navPlaces.js`, `utils/orgTypeParam.js`, `context/useTheme.js`, `orgButtonClasses.js`, `useMediaList.js` and a few next to existing helpers); helpers only their own file uses are no longer exported. The match type label is now `matchTypeLabel` in `utils/matchHelpers.js`. No change in what the app does ([#189](https://github.com/Abid-Tanoli/Cric-All/pull/189)).
- User app lint, first part: 30 of the 82 problems on master are fixed (82 → 52) with no change in what the app does: unused imports, props and variables removed, tests use `globalThis` instead of `global`, the two empty `catch` blocks say why they ignore the error, and News, Highlights and the live navbar no longer call a function before it is written. CI still does not run lint; the rest (helpers that share a file with a component, and effects that set state) follow in their own PRs ([#187](https://github.com/Abid-Tanoli/Cric-All/pull/187)).
- The older colour classes (`cric-*` and `ui-*`, 1,228 uses in 82 files) are renamed to the `tokens.css` names, and their definitions are gone from `theme.css`. No colour changes: 166 screenshots (phone and desktop, light and dark) are the same before and after ([#179](https://github.com/Abid-Tanoli/Cric-All/pull/179)).
- Admin lint now checks the `.jsx` files too. Before, its config had no `files` entry, so all 110 pages and components were skipped and `npm run lint` passed on the 38 `.js` files alone. The 14 errors this turned up are fixed: unused variables and dead code removed, including a Change player dialog on Manage events that nothing could open (its file, `ChangePlayerModal.jsx`, is deleted), a second `/organizations` request on the team form whose answer was never used, and a click handler renamed so it no longer looks like a React hook. The 16 warnings (mostly `useEffect` dependencies) are left for later, and the warning limit is now 16 so it cannot grow. ([#170](https://github.com/Abid-Tanoli/Cric-All/pull/170))
- Removed 23 finished or outdated files: one-off reports and audits (Oct tournament, community feature, fixes A/B, task 0, round 5, phase 11, phase status), the old community task notes, the July system overview, the Render and Vercel deploy guides, the Vite template README in `Frontend/Admin`, and the logo designer handoff (brief, PDF and its print script), unused since Abid kept his own logo on 4 Dec. README and CONTRIBUTING now point to docs/vps-deploy-runbook.md. Everything stays in git history ([#142](https://github.com/Abid-Tanoli/Cric-All/pull/142))
- Security updates for packages that affect CricAll, none of them a major version: mongoose 9.13.6 (with mongodb 7.9.1), nodemailer 10.6.11, zod 4.6.7, body-parser, proxy-addr and the Socket.IO server packages in the backend; axios 1.23.0 and vite in both apps, and zod in the User app. `npm audit --omit=dev` goes from 12 to 2 in Backend, 10 to 6 in User and 7 to 5 in Admin, with no critical left. What is left needs a major version (Admin's React Router and zod), has no fix on npm (`xlsx`, Admin bulk import only), or is code CricAll does not run.

### Documentation
- Deploy checklist for everything merged since the live version, #141 to #203 (`docs/DEPLOY-CHECKLIST.md`): which open branches belong in the release, env names, the nginx work, what happens to the new indexes, the order, the rollback and the checks after it, with "verify nahi hua" on whatever nobody has run. The six problems of the 24 Dec check, one more found on the way (model indexes are not built at server start) and the npm updates left out on purpose are in `docs/product/06-BUGS-AND-RISKS.md`; the handoff is brought up to #203. `docs/OPENCODE-HANDOVER.md` holds the order, the open decisions and a step-by-step brief for each piece of code work left: the index problem, a repeated innings end, the one-tap scoring screen, two to eleven players a side, a four-step match start, scoring without internet, children's privacy and the removal of the old setup.
- Handoff brought up to #198 (`docs/product/HANDOFF.md`): the Admin lint fix (#198) and the #196 handoff (#197) are in the merged list and the deploy prompt, with a live check that the Admin pages open and a save still shows its toast ([#199](https://github.com/Abid-Tanoli/Cric-All/pull/199)).
- Handoff brought up to #196 (`docs/product/HANDOFF.md`): the player form lint fix (#195) and label fix (#196) and the 23 Dec handoff (#194) are in the merged list and the deploy prompt, with a live check for the player form labels ([#197](https://github.com/Abid-Tanoli/Cric-All/pull/197)).
- Handoff brought up to 23 Dec (`docs/product/HANDOFF.md`): merged but not deployed #142-#193 (the help button, the scoring open fix, the sign-up role and style check, the lint cleanup, the 59 unused files and the CI lint step added since 22 Dec), no pull request waiting, and the deploy prompt's facts and live checks up to #193 ([#194](https://github.com/Abid-Tanoli/Cric-All/pull/194)).
- Handoff brought up to 22 Dec (`docs/product/HANDOFF.md`): merged but not deployed #142-#183, the four branches waiting for their PRs, the help number going in the server `.env`, and a fresh count of the files no page opens (59). Garbled text in the two end-to-end Vite configs and one test comment is fixed ([#186](https://github.com/Abid-Tanoli/Cric-All/pull/186)).
- Handoff brought up to 18 Dec (`docs/product/HANDOFF.md`): what is merged but not deployed (#142-#175), the D4 leftovers done, and the deploy prompt's facts and live checks for the scoring and form changes. The Admin hand-made buttons task (Prompt 7 item 7) was dropped by Abid on 17 Dec, so the HANDOFF ratchet prompt and the design plan's §10 no longer aim for 0 there; that count may still only go down. The plan (`05-IMPLEMENTATION-PLAN.md`) records the 16-18 Dec progress ([#176](https://github.com/Abid-Tanoli/Cric-All/pull/176)).
- Handoff brought up to 15 Dec (`docs/product/HANDOFF.md`), replacing the unmerged 11 Dec version: what is merged but not deployed (#142-#161, design D0-D6 complete), the next deploy with the one-time nginx step, prompts for switching ads on (with the open question of ads on player pages), the D4 leftovers and the design ratchet, what only Abid can do, and which branches and office PC worktrees are left. The plan (`05-IMPLEMENTATION-PLAN.md`) records the 8-15 Dec progress, the D5 part of T5.2 and the question of ads on minors' pages; the design plan records where its §10 targets stand ([#159](https://github.com/Abid-Tanoli/Cric-All/pull/159)).
- Design plan decisions (`docs/brand/07-DESIGN-ARCHITECTURE.md` §11): Night Ink band only on the Home hero and the match score band, one sticky rail ad at 1280+, at most 3 ads on a phone and 2 plus the rail on desktop, the club page branch folded into D2, and server-side meta for public pages in D5. Based on a look at CricHeroes, CricClubs, Stumps, SportsOS and ESPNcricinfo ([#143](https://github.com/Abid-Tanoli/Cric-All/pull/143)).
- Design architecture plan (`docs/brand/07-DESIGN-ARCHITECTURE.md`): what the 8 Dec review of the live site found (six page-header styles, mixed filters, shadows and colours without meaning), one layer model from tokens to page templates, ad zones for phone, tablet and desktop, the SEO gaps, and phases D0 to D6 ([#142](https://github.com/Abid-Tanoli/Cric-All/pull/142)).
- The 8 Dec deploy (VPS `47dbbbe` → `225036a`, `user-frontend` only, live build `20261208.1010`) is recorded in the changelog, the plan and the handoff, together with the phone, tablet and desktop checks Claude ran on 7 Dec and what is left for Abid ([#141](https://github.com/Abid-Tanoli/Cric-All/pull/141))

## 2026-12-08

### Fixed
- Home: on a live match card, the side still to bat says "Yet to bat" instead of 0/0, as the Matches page already did; both now use one shared check for an innings that has begun ([#140](https://github.com/Abid-Tanoli/Cric-All/pull/140))

### Documentation
- The 7 Dec deploy (VPS `0781567` → `47dbbbe`, both frontends rebuilt, live build `20261207.1353`) is recorded in the changelog, the plan, the handoff and the brand plan, with what was checked from outside and what is left for a phone check ([#139](https://github.com/Abid-Tanoli/Cric-All/pull/139))

## 2026-12-07

The brand refresh (route B, "Tape Ball") went live on the public site and in Admin: [#137](https://github.com/Abid-Tanoli/Cric-All/pull/137) holds the code, [#138](https://github.com/Abid-Tanoli/Cric-All/pull/138) the brand docs.

### Changed
- New brand colours and fonts, step 2 of the brand refresh (route B, "Tape Ball"): Tape Yellow main buttons with Night Ink text, Boundary Blue links and selected tabs, Chalk and Night Ink surfaces in light and dark, one token set with shadcn/ui names in Frontend/Shared/styles/tokens.css (every text pair tested at 4.5:1). Older page colours point at the new tokens, so every page changes together. Fonts are now Atkinson Hyperlegible Next for text and Barlow Semi Condensed for scores and headings, self-hosted and precached for offline use instead of loaded from Google Fonts. Dark-mode styles now follow the theme button instead of the phone setting. The shadcn CLI and MCP server are set up for both apps, with a Claude skill for the design rules ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- No more emojis in either app: category chips, team and club pages, tabs, toasts, umpire signals, empty states and Admin forms use one icon set (Lucide, plus cricket bat and ball icons in the same style) through a shared Icon component that follows the text size and theme colour. A test stops new emojis ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- One navigation model on every screen (brand refresh step 3): phones get five bottom tabs (Home, Matches, Tournaments, My club or Join, More), tablets a rail on the left instead of a stretched phone layout, desktops a header with the places, Teams and Players, a More menu, theme, My club and an account menu. The theme switch, account links and the other sections live in More. Matches, Teams, Tournaments and Players filter through one slim row of selects (level, age, category) and a Place button, with Clear filters, instead of stacks of pill chips; Matches uses the full width ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Navigation, rest of brand refresh step 3: a red dot on Matches (bottom bar, tablet rail and desktop header) while any match is live, checked once a minute, with "live now" for screen readers; on the match page a slim score row (both innings, overs, Live, target or result) stays under the tabs once the score header has scrolled away; the Admin sidebar uses the new colours, Lucide icons instead of two-letter codes, groups its tools under headings, keeps every label at 14px or more and marks the current page with a yellow icon chip ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Readable on every screen (brand refresh step 4): no text under 14px anywhere in either app, on phones too. The old rules that shrank headings, tables and form fields to 10-13px on small screens are gone, and about 2,500 small-text classes and chart labels moved up to 14px. Scores grow with their card instead of the screen (list rows 20-28px, score cards 24-32px, match header 32-56px), Home live cards sit two to a row on tablets, cards drop team initials when narrow, and a phone turned sideways shows the scoring screen's score beside the run pad with Wicket and Submit always on screen. Checked on 27 pages at 360, 412, 768, 1024, 1280 and 1440px: no small text, no sideways scroll ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Community in the navigation: once the owner switches the community on (Admin → Community), it is a link in the desktop header next to Teams and Players and the first row of More on phones and tablets, even before the first post (the page invites one). Switched off, it stays hidden. At 1024px the account button shows the initial only, so the header fits; the header's Install app button shows from 1280px (the footer and the install banner offer it below that) ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- The CricAll logo keeps its shape in the new colours (brand refresh step 5): Tape Yellow bat and globe, a red cricket ball and Night Ink outlines, on a Night Ink tile in the header, tablet rail, footer, login pages and Admin sidebar. Home screen icons, the browser tab icon, the link preview image and the browser bar use Night Ink instead of white and near-black, the Admin icon badge is Boundary Blue instead of orange, and the offline page has a yellow Retry button with larger text ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Every page in the new colours (brand refresh step 6): about 3,000 leftover grey, red, green, blue and orange colour classes in both apps now use the shared colour set, so pages look the same as the redesigned ones and follow the dark theme; old gradient banners became flat Night Ink or plain surfaces; labels are no longer written in spaced-out capitals. The Tournaments and Community pages filter with one slim row of selects instead of rows of pill buttons. The scoring ground uses the ball colours (six yellow, four blue) with larger labels, the Install app button matches the header buttons, tournament stats sections share one calm header, the match share image uses the new colours, and a light team colour (yellow, white) no longer hides the team name on its page. Text that was too faint to read dropped from 195 to 49 places on the 29 checked pages (light and dark, phone and desktop) ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Every page in the new colours, part 2 (brand refresh step 6): the last stock colour classes (about 480) are gone from both apps, none left. The blue page banners (Teams, Players, Rankings, News, Videos, the match page, commentary and league pages) are Night Ink like the rest; sixes use the yellow ball colour, and a six written as text uses a darker amber that stays readable; match charts follow the dark theme. Labels typed in capitals ("LIVE CRICKET SCORES", "ECON", "FOUR!") are written normally, and a hidden emoji in the scoring commentary heading is now an icon. Phones show three match tabs and More instead of cutting a tab off, batter names on the Admin scoring screen no longer break one letter per line, and Admin Manage Events filters with one select instead of a row of pills. Text that was too faint to read dropped from 49 places to none on the 29 checked pages (light and dark, phone and desktop) ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))

### Fixed
- The top bar now stays at the top while scrolling on every page, and the match tabs stick just under it instead of sliding behind it (the page wrappers clipped sideways overflow in a way that switched off sticky positioning) ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Admin scoring: the Wicket and Submit ball bar sticks to the bottom of the screen again while the scorer scrolls (the Admin page frame switched sticky off the same way), a match row on Matches no longer shows "0/0" for a team that has not batted (live matches say "Yet to bat"), the team name on a team page is readable again in dark mode, and the header's Install app button no longer appears on phones beside the account (its hide class lost to the button's own layout class) ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))
- Screen readers and keyboards (brand refresh step 7, checked with axe on every page and every match, team, player and scoring tab): form fields on the Admin players and tournaments pages and in the shared player form are linked to their labels, the Graphs tab's shot-zone filter has a name, the team page tabs point at a real panel, the match Info tab's squad cards are no longer marked up as a label and value list, and the Register cards and the account menu are read out with the text they show. The Playing XI band is Night Ink instead of grey text on blue, and buttons that fill yellow, blue, green or red on hover keep their dark or matching text instead of turning white. Home no longer jumps when matches arrive: it holds their place while loading, so on a slow phone the page moves 0.002 instead of 0.37 (Lighthouse layout shift), and the footer and scoring section headings follow the page heading order; every form field now has a name a screen reader can read, including the team, event, blog and organization forms, squad pickers and the scoring setup ([#137](https://github.com/Abid-Tanoli/Cric-All/pull/137))

### Documentation
- Brand refresh groundwork in docs/brand: research on navigation, fonts, responsiveness and logos, a brand and logo brief for a designer (with three routes and AI-tool prompts), the step-by-step plan, and a visual board of the three routes ([#138](https://github.com/Abid-Tanoli/Cric-All/pull/138))
- The 2 Dec deploy (VPS `b3249e7` → `0781567`, all three containers) is recorded in the changelog, the plan and the handoff, with what was checked live and what is left for a phone check ([#136](https://github.com/Abid-Tanoli/Cric-All/pull/136))

## 2026-12-02

### Changed
- More pages on the shared UI kit: header and More sheet, Home, the match score header and tabs, team and club pages, the Players filters, and the club dashboard forms, pickers and dialogs (scorer picker, report / deletion request). 44px buttons with focus rings everywhere, native selects with the kit look (new `NativeSelect`), desktop two-column team and club pages; same text and behaviour ([#135](https://github.com/Abid-Tanoli/Cric-All/pull/135))
- Desktop and tablet layouts: one page container and breakpoints (phone, tablet 640, desktop 1024, wide 1440). Home and Matches use two columns on desktop instead of a stretched phone column, filters wrap in a side column, match tabs keep match info beside long tables on wide screens, the org dashboard and Admin content get sensible widths, and the match page Back button is history-aware ([#130](https://github.com/Abid-Tanoli/Cric-All/pull/130))

### Added
- Shared UI kit (shadcn/ui-style, Radix + Tailwind) in Frontend/Shared/ui/shadcn on the existing --ui-* tokens, used first on the Teams list; a Back arrow on every inner page of both apps (history first, a sensible parent page when opened from a link), and the phone Back button now closes dialogs, sheets and the mobile menu. The CricAll logo is served in sharp, small retina sizes and the wide logo keeps its aspect ratio; team logos in match summaries and the overlay are no longer stretched or cropped ([#129](https://github.com/Abid-Tanoli/Cric-All/pull/129))
- Tournament format wizard for organizers: single match, best-of-N series (with a "series decided" banner), league / tri-series with a final or top-four playoffs, knockout with a seeded or random draw and an optional third-place match, and groups + knockout with an automatic group split. Live "N teams -> X matches, Y rounds" preview, rules in plain words, Urdu helper text, and the fixture list is shown before anything is created ([#131](https://github.com/Abid-Tanoli/Cric-All/pull/131))

### Fixed
- App updates no longer reload open tabs by surprise. A new version installs in the background and both apps (User and Admin) show a small "A new version is ready" banner with Update and Later; only Update reloads, once. The banner waits while a match is being scored or a field is being edited, never shows on the first install, and the build version is shown in the footer (User) and sidebar (Admin) ([#127](https://github.com/Abid-Tanoli/Cric-All/pull/127))
- Knockout fixtures for a team count that is not 4, 8 or 16 no longer repeat round-one pairings (6 teams planned 4 first-round matches instead of 2) ([#131](https://github.com/Abid-Tanoli/Cric-All/pull/131))

### Maintenance
- Backend tests never read `Backend/.env`, wherever they run: `npm test`, `npm run test:one` and the new `npm run start:test` (local API for the E2E-style suites) preload `test/helpers/isolateTestEnv.js`, which turns dotenv off for every test process and the scripts they start, and stops the run if a MongoDB URL points at a non-local host. Before this, 15 test files imported scripts that load the real database and mail settings by path ([#133](https://github.com/Abid-Tanoli/Cric-All/pull/133))

### Documentation
- T1.3 (custom overs) and bug B17 are marked complete after the live check on 2 Dec. In it, a 7-over Custom match ran from the first ball to the result, each innings ended at 7.0 by itself, and the bowler quota stopped at 2 overs ([#134](https://github.com/Abid-Tanoli/Cric-All/pull/134))
- T1.2 (`clientBallId`) is marked complete after its live check on 1 Dec, in which a resent ball and a resent undo each came back as `duplicate` and the score did not change ([#132](https://github.com/Abid-Tanoli/Cric-All/pull/132))
- TRD §5.3.1 (T3.2, engine in the browser) gets four corrections for T3.5. The adapter fails on plain JSON at `markModified`. The engine's undo is not the server's undo. The Vite alias to `Backend/` does not work in the Docker build. The offline queue needs a new `clientBallId` for every tap ([#128](https://github.com/Abid-Tanoli/Cric-All/pull/128))
- The 30 Nov deploy (VPS `6d36538` → `b3249e7`) is recorded in the plan and the handoff. The backup check in the runbook, the backup guide and the handoff greps the last 10 journal lines for "Backup written", because the off-site and systemd lines that follow it push it out of `-n 3` ([#126](https://github.com/Abid-Tanoli/Cric-All/pull/126))

## 2026-11-30

### Added
- A club with one team can schedule a match: the match form has "Your team" and "Opponent", and "Team not on CricAll" lets the owner type the opponent's name. The server creates a private guest team (`isGuest`, `isPublic: false`) with 11 placeholder players once per name and re-uses it; players added to it are guests too. The match is public like any other (match list, club page, team page, sitemap), but the guest team and its players never appear in the team directory, search, player lists, rankings or the club's own teams count. A name that is one of the club's teams is refused, and a guest side cannot play a tournament or series fixture (T4.4) ([#125](https://github.com/Abid-Tanoli/Cric-All/pull/125))
- Dynamic sitemap of public records at `GET /api/seo/sitemap.xml`, named in `robots.txt`: public club, team, tournament and match pages (started or finished matches only), with the same visibility rules as the public lists, so private clubs, hidden teams, drafts and test fixtures stay out. Players are not listed. Cached for an hour (T5.2) ([#114](https://github.com/Abid-Tanoli/Cric-All/pull/114))
- Sign-in and password pages, the account, `/my-players`, `/dashboard`, everything under `/organization`, `/community/new` and the OBS overlay get `<meta name="robots" content="noindex">` and no canonical, both in the HTML the server sends (`dist/noindex.html`, routed by `serve.json`) and in the app, so search engines leave private pages out (T5.2) ([#111](https://github.com/Abid-Tanoli/Cric-All/pull/111))

### Changed
- Matches, Players, Rankings, Tournaments and Teams filter by level with one row of big chips (All, Local clubs, Registered clubs, Schools, Colleges, Universities, Companies) instead of the small "Organization type" select; same `?orgType=` links. Shown with the simple UI flag (T8.1, T8.2) ([#117](https://github.com/Abid-Tanoli/Cric-All/pull/117))
- The public Home on a phone (simple UI) is CricAll's own: one dark hero ("Local cricket, live", a one-line summary, one big "Score your match free" / "Open My club" button), then Live now as full-width cards with full team names, a big score and "Follow live", Coming up with a date block, Latest results (paper scorecards say "Scorecard only"), "Find your team" tiles for local clubs, schools, colleges, universities and companies, tournaments, the latest Community posts and stories (T8.4) ([#118](https://github.com/Abid-Tanoli/Cric-All/pull/118))
- On a phone, four big buttons stay at the bottom of the screen: Home, Matches, Tournaments and My club ("Join" when signed out). Teams, Players, Community, Rankings, Videos and the account links are under one "More" button in the header, which replaces the menu drawer. The bar stays off the live scoring screen and steps aside while typing (T2.3) ([#115](https://github.com/Abid-Tanoli/Cric-All/pull/115))
- The old handler "My Dashboard" link is gone: My club is the one place to run a club. `/dashboard` takes a club member to My club; an old handler account without a club is shown how to create one, and `?legacy=1` still opens the old page (T6.3) ([#115](https://github.com/Abid-Tanoli/Cric-All/pull/115))
- My club (`/organization`) is phone-first: it opens on a Home with one big "Start a match", Teams and Tournaments shortcuts, and the live and next matches with "Continue scoring". The nine tabs became four sections (Home, Matches, Teams, More); every old screen is still there under Matches or More with the same permission checks, and the open section is in the URL, so the phone's back button steps back through them. `VITE_SIMPLE_UI=false` brings back the nine tabs (T2.4) ([#112](https://github.com/Abid-Tanoli/Cric-All/pull/112))
- Matches (`/live`) on a phone lists matches under their tournament: one card per tournament with a "View tournament" link, and for each match its status, match number, ground and date, both teams with big scores, the result, and "Scorecard only" for a paper scorecard. The All, Live, Upcoming and Results tabs stay. Matches, Teams and Tournaments get a row of age chips (Under-19 to Under-10, Open age) under the level chips; it sets `?ageGroup=`, which `GET /api/matches`, `/api/teams`, `/api/tournaments` and `/api/events` now filter on. A team or event has its own age group; a match counts when it or one of its teams has it; a tournament when one of its teams or matches has it; "Open" means no youth group at all; an unknown value is a 400. The public match list also returns `matchNumber`. `VITE_SIMPLE_UI=false` keeps the old page (T8.7, T8.3, T8.6) ([#120](https://github.com/Abid-Tanoli/Cric-All/pull/120))
- Backend upload library `multer` 1.4.5-lts.2 → 2.5.0, which fixes the known 1.x vulnerabilities (`npm ci` no longer warns). Uploads keep the same 5 MB caps, accepted types and 400 errors. Two small differences: a file of exactly 5 MB is now accepted (only bigger files are refused, as the image checks already did), and a file sent under the wrong form field says "Unexpected file field" instead of "Unexpected field" ([#123](https://github.com/Abid-Tanoli/Cric-All/pull/123))

### Fixed
- A signed-in, verified account that joined as "Player", with Google (`viewer`) or as an old `handler` can create its club. "Create my club" no longer ends in 403 "Only organization admins can create organizations.". The account becomes `organization_admin` and owner when its first club is saved, and the change is in the club's audit log. The platform role is not changed, the verified-email rule stays, and suspended accounts are still refused. The create page explains an unverified email in plain words ([#121](https://github.com/Abid-Tanoli/Cric-All/pull/121))
- `/news` (CricAll's own stories) and `/cricket-news` (curated headlines) have their own titles and descriptions instead of sharing the Blogs page's (T5.2) ([#113](https://github.com/Abid-Tanoli/Cric-All/pull/113))
- Every public page is canonical to itself instead of the home page (Ahrefs Site Audit: 17 pages "not indexable", 9 "non-canonical page in sitemap"). The build writes each of the 10 sitemap routes as its own HTML (`dist/live/index.html` and so on) with that page's title, description, canonical, `og:*` and X card tags; every other route gets `dist/app.html`, which has no canonical, and the app sets one per route. The User container runs `serve` without `-s` so `serve.json` can route the pages. Also: Organization JSON-LD, titles of 30–59 and descriptions of 110–154 characters, and crawler links to `/rankings` and `/blogs` (T5.2) ([#110](https://github.com/Abid-Tanoli/Cric-All/pull/110))

### Documentation
- Handoff for working from another PC: current state, deploy steps, checks and what is left (`docs/product/HANDOFF.md`) ([#122](https://github.com/Abid-Tanoli/Cric-All/pull/122))
- The VPS deploy runbook, the backup guide and the backup systemd units use the real server checkout `~/cric-all` instead of `/opt/cricall`. The runbook opens with the routine deploy the owner runs: backup first and check for "Backup written", `git stash` / `git pull origin master` / `git stash pop`, rebuild only the changed services, one line at a time, no deploy on a Sunday or match day. The units carry a `<deploy-user-home>` placeholder to replace when installing them, because systemd does not expand `~` ([#124](https://github.com/Abid-Tanoli/Cric-All/pull/124))
- Cricinfo study for local browsing (`docs/product/10-LOCAL-BROWSE.md`, new plan tasks M8), a guide for handing the 8 clubs to their owners and inviting new teams (`docs/launch/CLUB-HANDOVER.md`), and a Facebook / Instagram / X / LinkedIn launch kit with the Community plan (`docs/launch/SOCIAL-LAUNCH-KIT.md`) ([#116](https://github.com/Abid-Tanoli/Cric-All/pull/116))

## 2026-11-28

### Added
- Readable UI tokens (4.5:1 colours, 16px text, 48px+ targets) and opt-in `BigButton`, `Card`, `Sheet`, `Field` components in `Frontend/Shared/ui`; nothing uses them yet (T2.2, B24) ([#96](https://github.com/Abid-Tanoli/Cric-All/pull/96))
- Club owners set the points for a win, a tie and a no result on a tournament's Points tab; saving recomputes the points table straight away (T1.4) ([#102](https://github.com/Abid-Tanoli/Cric-All/pull/102))
- Fixture generation can play every league or group pair twice (double round), and a league's preview can end with its final as 1st v 2nd on the points table; "Create the final" adds that match once every league match is finished. Applying again still never duplicates a fixture (T1.5) ([#105](https://github.com/Abid-Tanoli/Cric-All/pull/105))
- Custom overs: a fixture or a tournament can be "Custom" with 1–50 overs, plus a ball type (hard, tape, tennis) and an optional bowler quota; overs are accepted only with "Custom", so a T20 cannot be shortened; the engine ends a Custom innings at its own overs (B17, T1.3) ([#103](https://github.com/Abid-Tanoli/Cric-All/pull/103))
- Ahrefs Web Analytics (cookieless, no personal data) on the public site: one async script in the `<head>` of production builds; `VITE_AHREFS_ANALYTICS_KEY=off` builds without it ([#108](https://github.com/Abid-Tanoli/Cric-All/pull/108))

### Fixed
- The player-of-the-match audit entry is written before the answer is sent; the `tournamentAwards` audit test no longer fails now and then (B22) ([#107](https://github.com/Abid-Tanoli/Cric-All/pull/107))
- A ball or undo the scorer app sends again after a lost answer is recorded once, not twice (`clientBallId` / `clientActionId`, B6, T1.2) ([#97](https://github.com/Abid-Tanoli/Cric-All/pull/97))
- `/live` lists a match that finished today under Results, newest first; Results used to show yesterday's matches only (B10, T0.5) ([#99](https://github.com/Abid-Tanoli/Cric-All/pull/99))
- The Players directory lists every player (it loads every page, not only the first 100) and its role filter reads the saved playing role, with "All-Rounder" covering the batting and bowling all-rounders; player cards show that role (B11, T0.8) ([#101](https://github.com/Abid-Tanoli/Cric-All/pull/101))
- Deleting a player with cricket records (matches, balls, squads, awards) is refused with 409 and a merge hint; deleting a match, or the event or tournament that holds it, also removes its balls, deliveries and other per-match rows; Admin shows the refusal instead of failing silently or reporting success (B16, T0.7) ([#100](https://github.com/Abid-Tanoli/Cric-All/pull/100))
- Home and match views name each innings after the team that batted it, so a live score sits next to the right team (B8, T0.5) ([#92](https://github.com/Abid-Tanoli/Cric-All/pull/92))
- Player merge also moves official awards, custom awards and replaced-bowler blocks (B15, T0.7) ([#94](https://github.com/Abid-Tanoli/Cric-All/pull/94))
- Updating a team or a player no longer resets fields the form did not send: a hidden team stays hidden, a location is kept (B4, T0.2) ([#87](https://github.com/Abid-Tanoli/Cric-All/pull/87))
- Public site: leftover copy removed, and `/live` shows a live match whose date has passed (B9, T0.3) ([#88](https://github.com/Abid-Tanoli/Cric-All/pull/88))
- Net run rate uses the balls actually faced (a side bowled out is charged its full quota) and has the right sign when the second-listed team bats first; an abandoned match gives both sides their no-result points (B1–B3, T1.1) ([#90](https://github.com/Abid-Tanoli/Cric-All/pull/90))

### Security
- Scorers can no longer reset an innings or a match: the Reset buttons are hidden from them, and the reset API now needs the owner, admin or manager role (`create_match`) and answers 403 to a score handler (B19, T1.6) ([#98](https://github.com/Abid-Tanoli/Cric-All/pull/98))
- An anonymous socket can no longer broadcast `match:updateList`, and an empty join no longer crashes the server; unused DLS code removed (B12, B13, T0.4) ([#89](https://github.com/Abid-Tanoli/Cric-All/pull/89))

### Documentation
- Product plan in `docs/product/` ([#91](https://github.com/Abid-Tanoli/Cric-All/pull/91)); test-data cleanup takes its backup on the host ([#93](https://github.com/Abid-Tanoli/Cric-All/pull/93)); plan status for 27 and 28 Nov ([#95](https://github.com/Abid-Tanoli/Cric-All/pull/95), [#106](https://github.com/Abid-Tanoli/Cric-All/pull/106)); TRD §5.3.1: the scoring engine runs in the browser (T3.2) ([#104](https://github.com/Abid-Tanoli/Cric-All/pull/104))

## 2026-11-26

### Fixed
- Updating a club no longer wipes fields the form did not send, and the club page shows its live match and working links (B4, B14, T0.1) ([#86](https://github.com/Abid-Tanoli/Cric-All/pull/86))

### Security
- Private club fields are no longer returned without login on `/organizations/roots`, `/tree`, `/:id/children` and `/:id/chain` (B5, T0.1) ([#86](https://github.com/Abid-Tanoli/Cric-All/pull/86))

## 2026-11-25

### Added
- Add owner-scoped compressed organization image uploads ([#82](https://github.com/Abid-Tanoli/Cric-All/pull/82))
- Let club owners assign match scorers and validate toss winners ([#83](https://github.com/Abid-Tanoli/Cric-All/pull/83))
- Enrich the public team page with live/upcoming fixtures and top performers ([#84](https://github.com/Abid-Tanoli/Cric-All/pull/84))
- Public club page at /club/:slug ([#85](https://github.com/Abid-Tanoli/Cric-All/pull/85))

## 2026-11-24

### Added
- Owner can add players to a team from the Squad tab ([#79](https://github.com/Abid-Tanoli/Cric-All/pull/79))

### Fixed
- Store and show the squad shirt number, keep role/playingRole in sync ([#80](https://github.com/Abid-Tanoli/Cric-All/pull/80))
- Recompute post-match tables on every completion path ([#81](https://github.com/Abid-Tanoli/Cric-All/pull/81))

### Maintenance
- Add guarded user purge script and runbook ([#77](https://github.com/Abid-Tanoli/Cric-All/pull/77))

### Documentation
- Add club owner journey audit ([#78](https://github.com/Abid-Tanoli/Cric-All/pull/78))

## 2026-11-23

### Added
- Add email-only 6-digit verification on signup ([#76](https://github.com/Abid-Tanoli/Cric-All/pull/76))

### Fixed
- Fix location fields rejected on org, player and register flows; show per-field errors ([#75](https://github.com/Abid-Tanoli/Cric-All/pull/75))

### Maintenance
- Add a guarded test-data cleanup command ([#73](https://github.com/Abid-Tanoli/Cric-All/pull/73))
- Add encrypted off-site copy of database and uploads backups ([#74](https://github.com/Abid-Tanoli/Cric-All/pull/74))

## 2026-11-22

### Added
- Add organization types, type details and registered-club verification ([#71](https://github.com/Abid-Tanoli/Cric-All/pull/71))
- Add automatic first team, team roles, registration branching and orgType filters ([#72](https://github.com/Abid-Tanoli/Cric-All/pull/72))

## 2026-11-21

### Added
- Installable Admin app (PWA) ([#68](https://github.com/Abid-Tanoli/Cric-All/pull/68))
- One-folder branding with automatic multi-app asset generation ([#69](https://github.com/Abid-Tanoli/Cric-All/pull/69))
- Add curated location dropdowns, filters and Admin locations ([#70](https://github.com/Abid-Tanoli/Cric-All/pull/70))

## 2026-11-20

### Added
- Local sponsor management across backend, User and Admin apps ([#62](https://github.com/Abid-Tanoli/Cric-All/pull/62))
- Group next bowler by overs bowled and add plain commentary when AI is off ([#63](https://github.com/Abid-Tanoli/Cric-All/pull/63))
- Official tournament awards with citations and publish gating (`6a092fd`)
- End-of-over card, roomy rows and new bowler/batter events ([#65](https://github.com/Abid-Tanoli/Cric-All/pull/65))
- Add OBS live scoreboard overlay route ([#66](https://github.com/Abid-Tanoli/Cric-All/pull/66))
- Tool to find and bulk-fix players with missing or invalid roles ([#67](https://github.com/Abid-Tanoli/Cric-All/pull/67))

## 2026-11-19

### Added
- Enable real SMTP delivery for backend notifications ([#58](https://github.com/Abid-Tanoli/Cric-All/pull/58))
- Admin one-click team/org deletion approval and separate Super Sub setup ([#59](https://github.com/Abid-Tanoli/Cric-All/pull/59))
- Match-level AI commentary setting shared by all scorers ([#60](https://github.com/Abid-Tanoli/Cric-All/pull/60))
- Series management screen for organization owners ([#61](https://github.com/Abid-Tanoli/Cric-All/pull/61))

## 2026-11-17

### Added
- Innings break screen before the second-innings openers ([#54](https://github.com/Abid-Tanoli/Cric-All/pull/54))
- Installable app (PWA) with Install button, update toast and offline page ([#55](https://github.com/Abid-Tanoli/Cric-All/pull/55))
- AdSense integration (off by default), privacy page, ads.txt ([#56](https://github.com/Abid-Tanoli/Cric-All/pull/56))
- About, Contact, Terms, SEO metadata, sitemap and crawler fallback for AdSense review ([#57](https://github.com/Abid-Tanoli/Cric-All/pull/57))

## 2026-11-16

### Added
- App-style scoring screen, next-bowler modal, AI-off simple mode ([#53](https://github.com/Abid-Tanoli/Cric-All/pull/53))

## 2026-11-14

### Fixed
- Single-match events create their match, Live Scores lists all results ([#51](https://github.com/Abid-Tanoli/Cric-All/pull/51))
- Atomic, idempotent organization handover with a single owner ([#52](https://github.com/Abid-Tanoli/Cric-All/pull/52))

## 2026-11-13

### Added
- Organization owners create and run tournaments and series ([#48](https://github.com/Abid-Tanoli/Cric-All/pull/48))
- Organization owners score matches from the User app ([#49](https://github.com/Abid-Tanoli/Cric-All/pull/49))
- Issue reports, deletion requests and admin inbox ([#50](https://github.com/Abid-Tanoli/Cric-All/pull/50))

## 2026-11-12

### Added
- Pick Playing XI from the whole club roster, inline new player ([#46](https://github.com/Abid-Tanoli/Cric-All/pull/46))
- Organization-owned tournaments and series, admin-only deletes ([#47](https://github.com/Abid-Tanoli/Cric-All/pull/47))

### Fixed
- Recompute chase rate and enforce bowler rules ([#45](https://github.com/Abid-Tanoli/Cric-All/pull/45))

## 2026-11-11

### Added
- Show tournament champions on public pages ([#42](https://github.com/Abid-Tanoli/Cric-All/pull/42))

### Fixed
- Derive tournament champion/runner-up from completed Final ([#41](https://github.com/Abid-Tanoli/Cric-All/pull/41))
- Make ball undo restore the exact pre-ball state ([#43](https://github.com/Abid-Tanoli/Cric-All/pull/43))
- Correct run-out ends, bowler credit, and free-hit persistence ([#44](https://github.com/Abid-Tanoli/Cric-All/pull/44))

## 2026-11-07

### Added
- Make tournament impact result-aware and add official Top 3 podium ([#39](https://github.com/Abid-Tanoli/Cric-All/pull/39))
- Showcase Official Tournament Awards ([#40](https://github.com/Abid-Tanoli/Cric-All/pull/40))

## 2026-11-06

### Added
- Import Final result as a draft manual scorecard ([#37](https://github.com/Abid-Tanoli/Cric-All/pull/37))

### Fixed
- Fix manual scorecard overs format validation ([#36](https://github.com/Abid-Tanoli/Cric-All/pull/36))
- Fix Final import: map Dr Suleman and scope man-of-the-match to the finalist team ([#38](https://github.com/Abid-Tanoli/Cric-All/pull/38))

## 2026-11-05

### Fixed
- Show and save batting position in the old-player edit forms ([#34](https://github.com/Abid-Tanoli/Cric-All/pull/34))

### Maintenance
- Sync VPS deploy config (ports, Mongo env, backups) ([#35](https://github.com/Abid-Tanoli/Cric-All/pull/35))

## 2026-11-04

### Fixed
- Keep tournaments visible on the public series list ([#32](https://github.com/Abid-Tanoli/Cric-All/pull/32))
- Player merge integrity, match squad/XI validation, cleanup runbook ([#33](https://github.com/Abid-Tanoli/Cric-All/pull/33))

## 2026-11-03

### Added
- Placeholder player report and safe rename/merge tooling ([#29](https://github.com/Abid-Tanoli/Cric-All/pull/29))

### Fixed
- Fix full-squad match setup and unannounced XI display ([#28](https://github.com/Abid-Tanoli/Cric-All/pull/28))
- Make placeholder player report complete and add decision-support columns ([#30](https://github.com/Abid-Tanoli/Cric-All/pull/30))
- Resolve placeholder teams from squads and scorecard orientation, add looser candidate columns ([#31](https://github.com/Abid-Tanoli/Cric-All/pull/31))

## 2026-10-31

### Added
- Matches-played column and Player of the Tournament impact ranking ([#27](https://github.com/Abid-Tanoli/Cric-All/pull/27))

### Fixed
- Tournament squads 404, run rate, fall-of-wickets overs, reconnect bar, hide unconfigured international section ([#25](https://github.com/Abid-Tanoli/Cric-All/pull/25))
- Correct team label for bowlers on stats boards and derive player profile stats from matches ([#26](https://github.com/Abid-Tanoli/Cric-All/pull/26))

## 2026-10-30

### Added
- Final fixture script, correct W badge in bracket, derived tournament status/dates ([#23](https://github.com/Abid-Tanoli/Cric-All/pull/23))
- Organization ownership handover with temporary password and forced password change ([#24](https://github.com/Abid-Tanoli/Cric-All/pull/24))

### Fixed
- Keep SF result importers team-scoped (no cross-team player reuse) ([#22](https://github.com/Abid-Tanoli/Cric-All/pull/22))

## 2026-10-29

### Added
- Import Semi-Final 2 result (Khan Associates vs Young Star) as a draft ([#21](https://github.com/Abid-Tanoli/Cric-All/pull/21))

## 2026-10-28

### Added
- Admin: list, open and publish manual scorecard drafts ([#16](https://github.com/Abid-Tanoli/Cric-All/pull/16))
- Create tournament semi-finals via shared fixture service and idempotent script ([#18](https://github.com/Abid-Tanoli/Cric-All/pull/18))
- Add optional batting position (opener/middle/lower/tailender) to players ([#19](https://github.com/Abid-Tanoli/Cric-All/pull/19))

### Fixed
- Show team names on tournament fixtures and results (no more TBD) ([#17](https://github.com/Abid-Tanoli/Cric-All/pull/17))

## 2026-09-28 to 2026-10-20 (foundation)

Summary of the work before pull requests were used consistently. See `git log` for detail. Work before 28 Sep 2026 (PR #4, #5, June 2026) is not listed. PR #20 was never merged; the official awards change (`6a092fd`) went in without a PR.

### Added
- Tournament hub: Cricinfo-style series page and admin content manager ([#8](https://github.com/Abid-Tanoli/Cric-All/pull/8))
- Squads CSV import script, dry run by default ([#9](https://github.com/Abid-Tanoli/Cric-All/pull/9))
- Knockouts for local clubs: manual scorecards, scorer assignment, bracket progression and awards ([#10](https://github.com/Abid-Tanoli/Cric-All/pull/10))
- Player photos and team logos attach scripts with runbooks ([#11](https://github.com/Abid-Tanoli/Cric-All/pull/11), [#14](https://github.com/Abid-Tanoli/Cric-All/pull/14))
- Community posts, comments, likes, reports and admin moderation, off by default ([#12](https://github.com/Abid-Tanoli/Cric-All/pull/12), [#13](https://github.com/Abid-Tanoli/Cric-All/pull/13))
- `REQUIRE_VERIFIED_ACCOUNT` switch for the verification gate ([#7](https://github.com/Abid-Tanoli/Cric-All/pull/7))
- 12th Man rule replacing Super Sub copy; feature-flagged navigation; AI commentary off by default (`45f41a6`, `1ac6215`, `818c628`)
- Phone-number signup and login with OTP (`902df33`); phone verification is currently switched off in config
- Email verification, Google identity linking, token versioning, zod validation and rate limits on auth (`ef63454`)

### Fixed
- Tournament fixtures were not scorable without a database repair (`a4cf64e`)
- Invitations work for phone-only accounts (`581fd4d`)

### Security
- Fixtures and private teams hidden from every public read path (`fc11f2b`)
- Public data sanitizers and per-organization team names (`a6d4b60`)
- Cross-tenant and NoSQL injection test suites (`623e9d2`)
- Scoring routes honour `score_match`; squad routes need `create_match` (`7a9cac0`)

### Documentation
- Pre-launch credential rotation checklist (`cbb3886`)
- Phase 0 audit and phase status table (`4d4f71f`, `cf5eba9`)
