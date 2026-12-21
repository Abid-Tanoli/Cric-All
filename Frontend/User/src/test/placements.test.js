import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function loadPlacements() {
  vi.resetModules()
  return import('../components/ads/placements')
}

describe('ads placements (design D6)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_ADSENSE_CLIENT', 'ca-pub-1234567890')
    vi.stubEnv('VITE_ADSENSE_SLOT_HOME', 'slot-home')
    vi.stubEnv('VITE_ADSENSE_SLOT_MATCH', 'slot-match')
    vi.stubEnv('VITE_ADSENSE_SLOT_TEAM', 'slot-team')
    vi.stubEnv('VITE_ADSENSE_SLOT_LIST', 'slot-list')
    vi.stubEnv('VITE_ADSENSE_SLOT_RAIL', 'slot-rail')
    vi.stubEnv('VITE_ADS_PREVIEW', 'false')
  })

  afterEach(() => vi.unstubAllEnvs())

  it('places content units on Home, list, detail and match pages', async () => {
    const { getPlacement } = await loadPlacements()
    const expected = [
      ['/', 'home', 'slot-home'],
      ['/live', 'list', 'slot-list'],
      ['/tournaments', 'list', 'slot-list'],
      ['/series', 'list', 'slot-list'],
      ['/teams', 'list', 'slot-list'],
      ['/players', 'list', 'slot-list'],
      ['/rankings', 'list', 'slot-list'],
      ['/match/123', 'match', 'slot-match'],
      ['/matches/123', 'match', 'slot-match'],
      ['/teams/42', 'detail', 'slot-team'],
      ['/club/crescent-club', 'detail', 'slot-team'],
      ['/series/abc', 'detail', 'slot-list'],
      ['/series/abc/points-table', 'detail', 'slot-list'],
    ]
    for (const [path, kind, slot] of expected) {
      expect(getPlacement(path), path).toMatchObject({ kind, slot, zone: 'content' })
    }
  })

  it('has a rail unit (Z4) on detail and match pages only', async () => {
    const { getPlacement } = await loadPlacements()
    for (const path of ['/match/1', '/teams/42', '/club/abc', '/series/abc']) {
      expect(getPlacement(path, 'rail'), path).toMatchObject({ slot: 'slot-rail', zone: 'rail' })
    }
    for (const path of ['/', '/live', '/teams', '/rankings', '/organization']) {
      expect(getPlacement(path, 'rail'), path).toBeNull()
    }
  })

  // Abid, 21 Dec 2026: many players are school-age and the app cannot tell who
  // is (the age group is "Open" unless someone sets it), so no page about one
  // player carries ads. The Players list keeps its own.
  it('puts no unit on a player page', async () => {
    const { getPlacement, isDenylisted } = await loadPlacements()
    for (const path of ['/players/42', '/players/42/', '/players/6b28ff3567def9a8325914e3', '/compare/1/2']) {
      for (const zone of ['content', 'rail', 'route']) {
        expect(getPlacement(path, zone), `${path} ${zone}`).toBeNull()
      }
    }
    expect(isDenylisted('/players/42')).toBe(true)
    expect(isDenylisted('/players')).toBe(false)
    expect(isDenylisted('/players/')).toBe(false)
  })

  it('gives owner pages one unit from the app shell and nothing in their content', async () => {
    const { getPlacement, AD_LIMITS } = await loadPlacements()
    expect(AD_LIMITS.owner).toBe(1)
    for (const path of ['/organization', '/dashboard']) {
      expect(getPlacement(path, 'route'), path).toMatchObject({ kind: 'owner' })
      expect(getPlacement(path, 'content'), path).toBeNull()
    }
    // Public pages place their own units; the shell adds none.
    for (const path of ['/', '/live', '/teams/42', '/match/1']) {
      expect(getPlacement(path, 'route'), path).toBeNull()
    }
  })

  it('denies scoring, forms, auth, error and offline pages, and unlisted pages', async () => {
    const { getPlacement, isDenylisted } = await loadPlacements()
    const denied = [
      '/organization/org-1/matches/m-1/score/overs',
      '/match/1/setup/wizard',
      '/match/1/innings-break',
      '/organization/settings',
      '/organization/new',
      '/account',
      '/change-password',
      '/login',
      '/register',
      '/forgot-password',
      '/verify-email/token',
      '/verify-phone',
      '/404',
      '/error',
      '/offline',
      '/community',
    ]
    for (const path of denied) {
      expect(isDenylisted(path), path).toBe(true)
      for (const zone of ['content', 'rail', 'route']) expect(getPlacement(path, zone), `${path} ${zone}`).toBeNull()
    }
    // Outside feeds and unlisted pages render no unit at all.
    for (const path of ['/teams/international', '/teams/leagues/7', '/cricket/match/1', '/international/1', '/news', '/totally-unknown-page']) {
      expect(getPlacement(path), path).toBeNull()
    }
  })

  it('draws nothing in a zone without a slot id, unless the local preview is on', async () => {
    vi.stubEnv('VITE_ADSENSE_SLOT_RAIL', '')
    let placements = await loadPlacements()
    expect(placements.getPlacement('/teams/42', 'rail')).toBeNull()

    vi.stubEnv('VITE_ADS_PREVIEW', 'true')
    placements = await loadPlacements()
    expect(placements.getPlacement('/teams/42', 'rail')).toMatchObject({ slot: 'preview-rail' })
  })

  it('Z1 rows: first after the 6th row, then every 20, at most 3', async () => {
    const { listAdPositions, LIST_AD_SPACING, AD_LIMITS } = await loadPlacements()
    expect(AD_LIMITS).toMatchObject({ phone: 3, wide: 2 })
    expect(listAdPositions(0)).toEqual([])
    expect(listAdPositions(6)).toEqual([]) // never after the last row
    expect(listAdPositions(7)).toEqual([6]) // a short page gets one
    expect(listAdPositions(26)).toEqual([6])
    expect(listAdPositions(27)).toEqual([6, 26])
    expect(listAdPositions(500)).toEqual([6, 26, 46])
    expect(listAdPositions(500, LIST_AD_SPACING.rows, 2)).toEqual([6, 26])
  })

  it('Z1 cards: only after whole rows at 1, 2, 3 and 4 columns', async () => {
    const { listAdPositions, LIST_AD_SPACING } = await loadPlacements()
    const positions = listAdPositions(200, LIST_AD_SPACING.cards)
    expect(positions).toEqual([12, 36, 60])
    for (const at of positions) for (const columns of [1, 2, 3, 4]) expect(at % columns).toBe(0)
  })

  it('Z1 in sections: between sections or after whole rows, spaced and capped', async () => {
    const { sectionAdPlan, planOrdinal, LIST_AD_SPACING } = await loadPlacements()
    // Small categories: units go between them once 12 cards came before.
    expect(sectionAdPlan([5, 5, 5, 30, 4])).toEqual([
      { section: 3, index: 0 },
      { section: 3, index: 24 },
    ])
    // One big category: after 12, then every 24, never mid-row.
    expect(sectionAdPlan([80])).toEqual([
      { section: 0, index: 12 },
      { section: 0, index: 36 },
      { section: 0, index: 60 },
    ])
    // Tournament cards: only between the cards, never inside one.
    const plan = sectionAdPlan([4, 3, 30, 2, 25, 1], LIST_AD_SPACING.groups)
    expect(plan).toEqual([
      { section: 2, index: 0 },
      { section: 3, index: 0 },
      { section: 5, index: 0 },
    ])
    expect(planOrdinal(plan, 3, 0)).toBe(1)
    expect(planOrdinal(plan, 4, 0)).toBe(-1)
    // Nothing before the first section, nothing for a short page.
    expect(sectionAdPlan([40, 3], LIST_AD_SPACING.groups)).toEqual([{ section: 1, index: 0 }])
    expect(sectionAdPlan([3, 2], LIST_AD_SPACING.groups)).toEqual([])
  })
})
