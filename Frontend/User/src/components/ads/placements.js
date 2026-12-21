/**
 * Where AdSense units may go in the User app (design D6,
 * docs/brand/07-DESIGN-ARCHITECTURE.md section 7).
 *
 * Zones:
 * - Z1 list pages: between rows, first after the 6th row (12th card in a grid).
 * - Z2 detail pages (team, club, tournament): after the stat tiles.
 * - Z3 match page: under the open tab, below 1280px.
 * - Z4 one sticky unit in the right rail from 1280px (detail and match pages).
 * - Z5 Home: after the scores (right column on a desktop).
 * Owner pages get one unit at the end of the page.
 *
 * Never a top banner, anchor, vignette or popup, and nothing on scoring,
 * forms, settings, auth, error, offline or empty pages, or on a page about one
 * player. Anything not listed in RULES renders nothing.
 */
const clean = (value) => (value || '').trim()

export const SLOTS = {
  home: clean(import.meta.env.VITE_ADSENSE_SLOT_HOME),
  match: clean(import.meta.env.VITE_ADSENSE_SLOT_MATCH),
  team: clean(import.meta.env.VITE_ADSENSE_SLOT_TEAM),
  list: clean(import.meta.env.VITE_ADSENSE_SLOT_LIST),
  rail: clean(import.meta.env.VITE_ADSENSE_SLOT_RAIL),
}

// Preview mode (VITE_ADS_PREVIEW=true) draws the boxes without slot ids.
const PREVIEW = import.meta.env.VITE_ADS_PREVIEW === 'true'

/**
 * Decision 3: units in a page's content. Phones get at most 3 (a short page
 * gets 1 because rows run out); 640px and up at most 2, plus the rail from
 * 1280px; owner pages 1.
 */
export const AD_LIMITS = Object.freeze({ phone: 3, wide: 2, owner: 1 })

/**
 * Z1 spacing. Rows are about 72px, so 20 rows is about 1,500px. Cards: 12 fills
 * whole rows at 1, 2, 3 and 4 columns, so a unit never leaves a hole in a grid
 * (`unit`: a unit inside a section only goes after a multiple of it).
 * Groups: one card per tournament, units only between the cards.
 */
export const LIST_AD_SPACING = Object.freeze({
  rows: Object.freeze({ first: 6, every: 20, unit: 1 }),
  cards: Object.freeze({ first: 12, every: 24, unit: 12 }),
  groups: Object.freeze({ first: 6, every: 20, unit: Infinity }),
})

export const DENYLIST = [
  // Live scoring / match setup / innings break (owner side).
  /^\/organization\/[^/]+\/matches\/[^/]+\/score(?:\/|$)/,
  /\/score(?:\/|$)/,
  /\/(?:setup|wizard|innings[-/]?break)(?:\/|$)/i,
  // Forms, settings and account actions.
  /\/(?:settings|account|change-password|edit|create|new|form|forms)(?:\/|$)/i,
  /^\/my-players(?:\/|$)/,
  // One player's page: many are school-age, and the app cannot tell which (the
  // age group is "Open" unless someone sets it). Abid's decision, 21 Dec 2026;
  // the sitemap leaves these pages out for the same reason.
  /^\/players\/[^/]+/,
  // Auth flows.
  /^\/(?:login|register|auth|forgot-password|reset-password|verify-email|verify-phone)(?:\/|$)/,
  // Error/offline/404 and placeholder (empty) pages.
  /^\/(?:offline|error|404|community)(?:\/|$)/,
]

// Team sub-pages that list outside feeds, not a CricAll team.
const TEAM_FEEDS = '(?:international|leagues|incubation)'

const RULES = [
  { pattern: /^\/$/, kind: 'home', slotKey: 'home' },
  { pattern: /^\/(?:live|tournaments|series|teams|players|rankings)\/?$/, kind: 'list', slotKey: 'list' },
  { pattern: /^\/match(?:es)?\/[^/]+\/?$/, kind: 'match', slotKey: 'match', rail: true },
  {
    pattern: new RegExp(`^\\/(?:teams\\/(?!${TEAM_FEEDS}(?:\\/|$))[^/]+|club\\/[^/]+)\\/?$`),
    kind: 'detail',
    slotKey: 'team',
    rail: true,
  },
  { pattern: /^\/series\/[^/]+(?:\/[a-z-]+)?\/?$/, kind: 'detail', slotKey: 'list', rail: true },
  // Owner pages: one unit at the end of the page, drawn by the app shell.
  { pattern: /^\/(?:organization|dashboard)\/?$/, kind: 'owner', slotKey: 'list', route: true },
]

export function isDenylisted(pathname) {
  return DENYLIST.some((pattern) => pattern.test(pathname || ''))
}

function slotFor(key) {
  return SLOTS[key] || (PREVIEW ? `preview-${key}` : '')
}

/**
 * The unit allowed for one zone of a page, or null.
 * @param {string} pathname
 * @param {'content'|'rail'|'route'} zone content = inside the page (Z1, Z2,
 *   Z3, Z5); rail = Z4; route = the app shell's unit at the end of owner pages
 * @returns {{kind: string, zone: string, slot: string, path: string} | null}
 */
export function getPlacement(pathname, zone = 'content') {
  const path = pathname || ''
  if (isDenylisted(path)) return null
  const rule = RULES.find((entry) => entry.pattern.test(path))
  if (!rule) return null
  if (zone === 'route' ? !rule.route : rule.route) return null
  if (zone === 'rail' && !rule.rail) return null
  const slot = slotFor(zone === 'rail' ? 'rail' : rule.slotKey)
  if (!slot) return null
  return { kind: rule.kind, zone, slot, path }
}

/**
 * Z1: after how many rows each list unit goes (never after the last row).
 * @param {number} count rows in the list
 * @param {{first: number, every: number}} spacing
 * @param {number} max
 * @returns {number[]} a unit goes before the row at each index
 */
export function listAdPositions(count, spacing = LIST_AD_SPACING.rows, max = AD_LIMITS.phone) {
  const positions = []
  for (let at = spacing.first; at < count && positions.length < max; at += spacing.every) {
    positions.push(at)
  }
  return positions
}

/**
 * Z1 for a list in sections (teams by category, matches by tournament). A
 * unit goes between two sections, or inside a section after a multiple of
 * `spacing.unit` rows, once `first` rows (then `every` rows) came since the
 * last one. Never before the first row or after the last.
 * @param {number[]} sizes rows in each section, in order
 * @returns {{section: number, index: number}[]} index 0 = before the section,
 *   index k = before its k-th row; a unit's ordinal is its place in this list
 */
export function sectionAdPlan(sizes, spacing = LIST_AD_SPACING.cards, max = AD_LIMITS.phone) {
  const plan = []
  const unit = spacing.unit || 1
  let seen = 0
  let need = spacing.first
  sizes.forEach((size, section) => {
    if (section > 0 && seen >= need && plan.length < max) {
      plan.push({ section, index: 0 })
      seen = 0
      need = spacing.every
    }
    // `mark` is where counting started, in this section's own row numbers.
    let mark = -seen
    for (let index = unit; index < size; index += unit) {
      if (index - mark >= need && plan.length < max) {
        plan.push({ section, index })
        mark = index
        need = spacing.every
      }
    }
    seen = size - mark
  })
  return plan
}

/** The ordinal of the unit planned before row `index` of `section`, or -1. */
export function planOrdinal(plan, section, index) {
  return plan.findIndex((entry) => entry.section === section && entry.index === index)
}
