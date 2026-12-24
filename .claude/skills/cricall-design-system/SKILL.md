---
name: cricall-design-system
description: How to build or change any CricAll screen with the CricAll design system (route B, "Tape Ball") - colour tokens in Frontend/Shared/styles/tokens.css, the shared shadcn/ui kit in Frontend/Shared/ui/shadcn, Atkinson Hyperlegible Next and Barlow Semi Condensed fonts, dark mode, and the accessibility rules. Use it for every UI task in Frontend/User, Frontend/Admin or Frontend/Shared, even small ones - a new page, a button, a form, a card, a scorecard, a chart, a colour or font change, adding a shadcn component, "make this look better", fixing contrast or layout on phones - and whenever someone mentions tokens, theme, brand, Tailwind classes, shadcn, styling or design for CricAll.
---

# CricAll design system (route B, Tape Ball)

CricAll is a grassroots cricket app for Pakistani clubs, schools, colleges, universities, companies and NGOs. Many users score matches on cheap Android phones in sunlight and some read little English. The brand comes from the tape-wrapped tennis ball of street cricket. Decisions and reasons: `docs/brand/` (01 research, 02 brief, 03 plan, 04 font spike). Screen rules: `docs/product/03-UI-UX.md`.

## Colour: tokens only

Use the utilities from `tokens.css`. A raw hex or a stock Tailwind colour (`bg-orange-500`, `#ff6b35`, `text-gray-400`) skips the contrast tests and breaks dark mode.

| Need | Classes |
|---|---|
| Page / text | `bg-background text-foreground` |
| Card, sheet, popover | `bg-card text-card-foreground border border-border` |
| Secondary text | `text-muted-foreground` (quiet fill `bg-muted`) |
| **Main action, one per screen** | `<Button>` (default variant) = `bg-primary text-primary-foreground`: Tape Yellow with Night Ink text |
| Links, accent text, selected tab line, active indicator | `text-link`, `border-link`, `bg-link` (Boundary Blue) |
| Danger: delete, end innings, errors | `bg-destructive text-destructive-foreground` / `text-destructive` |
| Saved, won, connected | `bg-success text-success-foreground` |
| Check first, rain delay | `bg-warning-soft text-warning-soft-foreground` |
| Live match | `bg-live text-live-foreground`, always with the word "Live" |
| Field edge / focus | `border-input`, `ring-ring` |
| Ball outcomes | `bg-ball-four/-six/-wicket/-extra/-dot/-run` with the matching `-foreground`; the chip shows 4, 6, W, Wd too. A six written as text ("Six!", a sixes count) is `text-ball-six-text` (dark amber in light, light yellow in dark), never `text-ball-six` |
| Charts | `var(--chart-1)` ... `var(--chart-5)` in this order; 1 = batting first, 2 = chasing. In SVG: grid `var(--border)`, labels `var(--muted-foreground)`, see-through fills `color-mix(in srgb, var(--chart-1) 20%, transparent)`, so the chart follows the theme |
| Drawing on a fixed Night Ink field (the wagon wheel ground) | fixed hex that reads on Night Ink: six `#ffc20e`, four `#8fb0ff`, other runs `#c3cbe0`, labels `fill-night-muted`; the field does not change with the theme, so its colours do not either |
| Dark band (hero, score band, modal header) that stays dark in both themes | `bg-night` with `text-night-foreground` (white) and `text-night-muted` for secondary text; on it, Tape Yellow may be text (`text-primary`, 9.9:1) and Boundary Blue may not |
| Soft tint behind coloured text | `bg-destructive/10`, `bg-link/10`, `bg-warning-soft`; for green text use `bg-success/5` (at /10 the green text drops under 4.5:1) |

**The one hard rule: Tape Yellow (`primary`) is a fill, never text or a thin line on a light surface.** It is 1.62:1 on white. Selected tabs, active nav, accent words and focus rings use `link`. On a yellow fill the text is always `text-primary-foreground` (Night Ink).

Colour never carries meaning alone: Live has the word, ball chips show their label, badges have text.

**The older colour classes are gone** (Dec 2026): `bg-cric-card`, `text-cric-muted`, `bg-ui-surface` and the rest make no CSS any more. Old → new: `cric-bg` `background`, `cric-card` / `ui-surface` `card`, `cric-text` / `ui-text` `foreground`, `cric-muted` / `ui-muted` `muted-foreground`, `cric-border` / `ui-divider` `border`, `ui-border` `input`, `cric-accent` / `ui-accent` `link`, `cric-on-accent` `link-foreground`, `ui-danger` `destructive`, `ui-focus` `ring`. A `bg-link` fill carries `text-link-foreground`, never `text-white` (white fails in dark mode). The backdrop behind a dialog or sheet is `bg-overlay`. The `--ui-*` variables stay only for the `.ui-*` rules in `theme.css`.

No raw Tailwind palette colours (`slate-*`, `gray-*`, `red-*`, `blue-*`, `purple-*` ...), no `orange`, no gradients and no `#hex` classes in pages: Marhala 6 (4 Dec 2026) moved all of them (about 3,500) to these tokens, and none are left, so keep it at zero. Purple was the old six colour: it became the ball-six tokens. Old category hues became `link` or the chart colours. Only two things keep fixed route B hex values on purpose: drawings on a fixed Night Ink field (row above), and an exported image (the match share card), because CSS variables do not survive the export. An always-dark widget on a light page is a bug: chart and stat cards are `bg-card`, like every other card. White text never sits on `bg-success`, `bg-link`, `bg-destructive` or `bg-primary`: those turn light in dark mode (or are yellow), so use their `-foreground`. A team's own colour (`primaryColor`) can be any hex, so it is never a background for text: show it as a small swatch beside the name, as the team page does, and keep dark bands `bg-night`.

## Type
- `font-sans` = Atkinson Hyperlegible Next (body default). `font-display` = Barlow Semi Condensed, for scores and headings of 20px and up (`h1`-`h3` and the old `.font-raj` already use it).
- Both are self-hosted (Fontsource, imported in each app's `main.jsx`) and precached by the service worker. Do not add Google Fonts links.
- Body `text-base` (16px); smallest `text-sm` (14px), on every screen width. No `text-xs`, no `text-[7px]`-`text-[13px]`, no inline `fontSize` under 14 (SVG chart labels included), no `uppercase`, no wide `tracking-*` in new code. Printed reports (`printMatchReport`) and the stream overlay (`Overlay.jsx`) are the only exceptions. Do not type labels in capitals either ("LIVE", "ECON", "WELCOME BACK"): write "Live", "Econ", "Welcome back". Abbreviations (DRS, NRR, T/NR, ICC) stay. A value the code compares (the scorer's `'NO BALL'` extras) keeps its capitals; map it to a label for the screen.
- No global font sizes: the apps' `index.css` sets no sizes on `h1`-`h3`, `p`, `td` or `li` and has no small-screen shrink rules. Unlayered CSS like that beats Tailwind classes, so it silently overrode them; size text with classes only.
- Every changing number (score, overs, run rate, table cells) gets `tabular-nums`. Scores use the fluid utilities from tokens.css, which grow with the nearest `@container` parent (at most 2.5x min): `font-display font-bold tabular-nums` plus `text-score-row` in list rows (20-28px), `text-score` on score cards (24-32px), `text-score-hero` in the match header (32-56px). Put `@container` on the card or row that holds the score.
- Urdu only in forms, confirmations, errors, connection status and help: `<UrduHint>` (sets `lang="ur" dir="rtl"`). Everything else English.

## Layout, touch, motion
- One `.page-container` per page; breakpoints `sm`/`md` tablet, `lg` desktop, `wide:` 1440. Page layout follows the screen (`md:grid-cols-2` from 768); a card's inside follows the card: `@container` on the card, then `@sm:` / `@[16rem]:` variants (initials, bigger names) so it looks right in a one-, two- or three-column grid alike. A panel that sits in a narrow column on desktop (the scoring live panel next to the pad) lays out by its own width too: `@container` on the panel, `@sm:` / `@2xl:` on its rows and grid. Screen breakpoints there squeezed names to one letter per line.
- A tab row that cannot fit moves the extra tabs into More; it never cuts a tab label off. The match tabs show 3 on a phone, 4 from 768px, 6 from 1024px and all 12 from 1280px (`ROW_COUNTS` in `EnhancedMatchTabs.jsx`); measure the labels before you add a tab.
- Match page (template C): one `BackButton` and one "…" menu (`MatchActions`: Share, Print or save as PDF), then the Night Ink score band with its status badge (`matchBandLabel` in `utils/matchRow.js`) and both teams' scores (`MatchBandScore`: the side at bat biggest, the winner strong after the match, no card before the start), then the tabs. Anything that says "Live" follows the match status: a finished match has no Live tab and leads with Scorecard, Commentary, Info. The page header already has the logo and the theme switch, so the match toolbar never repeats them.
- Home (template D): hero with one button and no counts, then Live now, Latest results, Coming up, Find your team, Tournaments. A section that fails or is empty is hidden, not explained (Stories use `useBlogs` and render only with posts).
- `phone-landscape:` (tokens.css) is a phone turned sideways (landscape, at most 500px tall). The scoring screen uses it to put the score beside the pad and bring runs, extras and Wicket / Submit to the top.
- No sideways scroll at 360, 412, 768, 1024, 1280 or 1440. Long tables scroll inside their own wrapper, never the page.
- Targets at least 48px, main buttons 56px, scoring pad 64px. The main action fits a 360x640 screen without scrolling.
- Cards use a border, not a shadow; shadows only on floating things. `rounded-lg` controls, `rounded-xl` cards, `rounded-full` chips.
- Motion only in answer to a tap, 150-300ms. Reduce-motion users get none (tokens.css).
- **No emojis, anywhere in the UI** (labels, toasts, empty states, data lists). They render differently on every phone and cannot take the theme colour; `noEmoji.test.js` fails on them. Use the one icon set instead: `import { Icon } from "@shared/ui/icons"` (relative path inside Frontend/Shared), then `<Icon name="trophy" />`. It sizes to the text (1.1em) and takes `currentColor`, so a parent's `text-4xl` or `text-link` sets it. Names live in `ICONS` in `Frontend/Shared/ui/icons.jsx` (Lucide plus `bat` and `ball` cricket glyphs); add a Lucide icon there rather than importing `lucide-react` all over. Data lists store the icon name (`icon: "school"`) and the render site draws `<Icon name={item.icon} />`. Native `<option>` text cannot hold icons: text only. Icons are decorative; for an icon that stands alone pass `label`, and give icon-only buttons an `aria-label`.
- Dark mode: `.dark` on `<html>` (the theme button). `dark:` utilities follow it (custom variant in tokens.css).

## Navigation and filters
- **One navigation model:** the same five places everywhere: Home, Matches, Tournaments, My club (Join when signed out), More. Phones (< 640px): `BottomNav`; tablets (640-1023px): `NavRail` on the left (the page shifts by its 100px); desktop: links in `Header`. Other sections, the theme switch and the account live in `MoreSheet`, in `useBrowseSections` order (Community first). The desktop header shows the items marked `desktop: true` (Community, Teams, Players) as links and the rest in its More menu; at 1024 that row is full, so a new header item needs a 1024 check signed in and out (the account button shows only its initial below 1280, Install app only from 1280). Add a section through `useBrowseSections` (siteSections.js), not by editing the bars.
- Community follows the owner's switch (Admin → Community, `useCommunityConfig`): on, it is listed even with no posts; off, it is hidden everywhere.
- To hide a component that sets its own `display` (like `InstallAppButton`'s `inline-flex`), wrap it: `<span className="hidden xl:inline-flex"><X /></span>`. A `hidden` class passed into it loses to its own class.
- Active place: a Tape Yellow pill behind the icon (bars) or a Boundary Blue underline (desktop links). Never a big filled button for "current page".
- Live matches: `App.jsx` asks `useHasLiveMatch` once a minute and passes `liveNow` to the bars; they draw `<LiveDot>` on Matches plus `<LiveNowText>` (", live now") for screen readers. The dot does not blink.
- Sticky bars: the header publishes its height as `--app-header-h`; anything that sticks below it uses `sticky top-[var(--app-header-h,0px)]` (see the match tabs and `MatchMiniScore`). Never put `overflow-x-hidden` (or `overflow-y-auto` on something that does not have a fixed height) on a page wrapper, the Admin `Layout` / `<main>`, or `html`/`body`/`#root`: it turns them into scroll boxes that never scroll and switches sticky off (it broke the scoring Submit bar). Use `overflow-x-clip`.
- Admin: `Admin/src/components/Sidebar.jsx` groups tools under headings, one `<Icon>` per tool, the current page marked with a `bg-sidebar-primary` icon chip on `bg-sidebar-accent`. Add a tool to `SECTIONS` there. The page padding and the Back button live in `Admin/src/components/Layout.jsx` (`<main>`; Back targets in `navigation/backRoutes.js`): a page adds no `min-h-screen`, background, padding or back link of its own, and starts with `PageHeader` (lists), `EntityHeader` (one team or event) or `FormPage` (forms). Admin uses the same kit and patterns as User: no Night Ink bands on modal or table headers (`bg-card` / `bg-muted`), the main button yellow, the rest `outline`.
- **Filters on list pages:** `ResponsiveFilters` (patterns) holding the search field plus `FilterSelect`s (native selects: the phone's own picker, `rounded-lg` like every control), `LevelFilter`, `AgeFilter`, `LocationFilters` (a Place button opening a dialog) and `ClearFilters`. From 640px it is one row; on a phone only the search and one "Filters (n)" button show, and the controls open in a bottom sheet. Pass `activeCount={useFilterCount(urlKeys, ownFilters)}` (`hooks/useFilterCount.js`; the place levels count once) and give `ClearFilters` `active` and `onClear` for filters kept in page state. Place is the only location filter: no City or Country text boxes. No stacks of pill chips and no filter sidebars. Keep filter state in the URL so a shared link reproduces the view. Admin has no FilterBar: its lists use the same slim native select (Manage Events → Event type).
- Status switches (All / Live / Upcoming / Results) are a neutral segmented control (`bg-muted` track, selected `bg-card`), not yellow.

## Components
Import from the kit: `import { Button, Card, CardHeader, CardTitle, CardContent, Input, Label, UrduHint, Badge, Tabs, Table, Dialog, Sheet, Select, NativeSelect } from "@shared/ui/shadcn"`. Check `Frontend/Shared/ui/shadcn/index.js` before building something new.

### Page patterns (build pages from these)
Plan and reasons: `docs/brand/07-DESIGN-ARCHITECTURE.md` (decisions in §11). Pages are built from `import { ... } from "@shared/ui/patterns"`, not from hand-made headers, tiles and rows. Preview them all at `/_kit` on the User dev server (dev only, not in builds) at 360, 768 and 1280, light and dark.

| Pattern | Use for |
|---|---|
| `PageHeader` | The one h1 of a list page: title, one-line description, at most one action, desktop breadcrumbs. Light, no icon before the title |
| `SectionHeader` | An h2 with an optional count ("8 teams") and a "See all" action. Night Ink, never blue or slanted |
| `EntityHeader` | Top of a detail page (team, club, player, series): logo or initials, name as h1 (`titleAs` only if the page already has an h1), chips, actions. A team colour is a 4px stripe, never a band |
| `EntityCard` | A team, club, player or tournament in a grid; `as={Link}` makes the whole card a link. `badge` (status, top right), `meta` (quiet icon + text facts, never pills), children (one body line). For a second link (club page) make the title a Link with `after:absolute after:inset-0` and give the footer link `relative z-10`, and pass `name` so the avatar initials come from plain text. Titles wrap to two lines rather than cut off. No gradient cover |
| `StatGrid` + `StatTile` | Up to four numbers (2 columns on a phone, 4 from 1024px). Every tile the same colour. More facts go in a tile's `hint` ("132 fours"), not a fifth tile |
| `DetailTabs` | The tab row of a detail page, under the stat tiles: Boundary Blue underline, sticky under the header, the first 3 tabs on a phone (5 on a tablet) and the rest in a More menu, so a label is never cut. In-page tabs (`value` + `onValueChange`, Radix) for team, club and player; route tabs (`linkAs={Link}` and a `to` per tab) for the tournament hub. Pass `phoneCount={2}` when a long label ("Fixtures & Results") would not fit three at 360px. Deep links use `?tab=` |
| `DetailLayout` | The body of a tab: with `rail` it puts a 300px right column beside the main column at 1280+ (sticky under the tab row) and stacks it below the main column on smaller screens; without `rail`, one column. The rail holds useful content (performers, player details, table and leaders). `railAd={<AdSlot zone="rail" />}` adds the Z4 unit under it: then the rail runs the full height and only the ad sticks |
| `MatchRow` | Any match in any list: two sides, score or "Yet to bat" (live only), Live badge with the word, result line in Night Ink. `statusLabel` names other states ("Innings break", "Result"), `note` adds a quiet word, `inset` is a row inside a grouped card (`<ul className="divide-y divide-border">`) |
| `Segmented` | All / Live / Upcoming / Results, innings, Team / Player: neutral track, never yellow or blue |
| `ResponsiveFilters` | Wraps FilterSelect & co.: one row from 640px; on a phone the search plus one "Filters (n)" button opening a bottom sheet |
| `Callout` | A highlighted note. `tone="neutral"` for awards (Player of the Match); `warning` only for a real warning |
| `EmptyState` / `ErrorState` | Nothing yet / failed to load: one line and one way forward ("Try again") |
| `EntityAvatar` | Logo, or initials when there is none |
| `FormPage` + `FormSection` + `FormActions` | Template E, every form or owner screen (create club, team, player, match, settings): h1 and one line, one column at most 640px, each group of fields a `FormSection` (bordered card, h2), then the `actions` in a Submit bar that sticks to the bottom (above the phone's bottom bar via `--cric-bottom-nav`), Cancel first and the one yellow main button last. With `onSubmit` the body is a `<form>`. No ads on these screens. A long form with its own tabs (Admin TeamForm) puts `DetailTabs` inside and `FormActions` after it |

Night Ink band (`bg-night`): only the Home hero and the match score band (decision 1). Type scale: `text-title-page` (h1, 28-32px), `text-title-section` (h2, 20px), `text-title-card` (18px), all with `font-display`; weights 400, 600 and 700 only.

**Design ratchet:** `Frontend/User/src/test/designGuard.test.js` counts card shadows, `rounded-2xl`/`3xl`/`rounded-[..]`, `font-black`, `italic`, gradients, `bg-night`, old `cric-*`/`ui-*` colour names and hand-made `<button>` in pages, across both apps and Shared. A count may only go down: if yours went up, use the kit or a pattern; if it went down, run `node scripts/designCounts.mjs --write` in `Frontend/User` and commit the lower baseline (the test also fails while the baseline is higher than the code). Since 21 Dec 2026 the counts for radii, `font-black`, italics, gradients and old colour names are 0, the shadows left are all on floating things, and `bg-night` is left on the Home hero, the match score band, the wagon wheel ground and the live score toast: keep it so.

**Ads (User app, D6):** import from `components/ads/AdSlot` (that exact path: with ads off the build swaps it for an empty stub). Where a unit may go is decided by `placements.js` from the URL, not by the page: `<AdSlot />` is Z2/Z3/Z5 (after the stat tiles, under the match tab, after the Home scores), `<AdSlot zone="rail" />` goes in `DetailLayout`'s `railAd`, and lists use `<ListAd ordinal={n} />` at the spots `listAdPositions` (rows, cards) or `sectionAdPlan` (grouped grids) return, so a unit never leaves a hole in a grid and the third one hides from 640px. A unit holds its space (300x250, 728x90 or 300x600) with a 14px "Advertisement" label and 24px above and below, and stays as a light box when no ad comes. Never put one at the top of a page, beside the score band, BottomNav or a sticky Submit bar, or on forms, scoring, auth, empty, error or 404 pages; a new page type needs a rule in `placements.js` first. `VITE_ADS_PREVIEW=true` shows labelled boxes locally without loading Google; live ads wait for Abid (`VITE_ADS_ENABLED`).

### Adding a shadcn/ui component
`Frontend/User/components.json` (style `radix-vega`, JavaScript) puts files in `Frontend/Shared/ui/shadcn`. The shadcn MCP server (`.mcp.json`) can search the registry.
1. `cd Frontend/User`, `npx shadcn@latest add <name> --dry-run`, then without `--dry-run`.
2. A new npm dependency goes into `Frontend/Admin` too, with an alias in all four `vite.config.js` / `vitest.config.js` files (Shared has no node_modules; see the `cn` and `lucide-react` entries).
3. Admin runs React 18: wrap components that take a `ref` in `React.forwardRef`, like the other kit files.
4. Fit our rules: controls `min-h-11`+, 16px text (14px for small parts). If old page CSS still changes its size, add its `data-slot` to `Frontend/Shared/styles/ui-kit.css`.
5. Export it from `index.js`.

## Before a UI task is done
1. `npm test` in each app you touched (both if Shared changed). `designTokens.test.js` and `readableUiTheme.test.js` fail if a colour loses contrast or yellow is used as text; `designGuard.test.js` fails if retired patterns grow.
2. `npm run build` passes.
3. Look at it: dev server from a worktree (`npm run brand`, then `npx vite --port <free port>`), screenshots at 360, 768 and 1280, light and dark.
4. `docs/product/03-UI-UX.md` section 9 checklist.

## Changing the system
New colour or rule: edit `tokens.css`, add the pair to `designTokens.test.js`, update `docs/brand` and this skill in the same PR. Compute contrast, never guess; chart colours go through the dataviz skill's validator. Logo (Abid, 4 Dec 2026): CricAll keeps its own emblem, recoloured to route B: Tape Yellow bat and globe, a red cricket ball, Night Ink outlines. It sits on a Night Ink tile (`<BrandMark chip />`, token `brand-tile`, the same in both themes), and app icons, favicons and the share image use Night Ink behind it (`Frontend/Shared/branding/brand.json`). Never put the emblem straight on white or Chalk without the tile: the yellow bat fades there. To change the logo, replace `logo-emblem.png` (see that folder's README); `npm run brand` rebuilds every icon.
