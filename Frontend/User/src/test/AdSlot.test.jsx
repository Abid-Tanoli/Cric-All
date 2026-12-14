import React, { StrictMode } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  push: vi.fn(),
}))

vi.mock('../components/ads/adsense', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, loadAdsense: mocks.load, pushSlot: mocks.push }
})

// jsdom has no IntersectionObserver: this one lets a test bring units into view.
const observed = []
class FakeObserver {
  constructor(callback, options) {
    this.callback = callback
    this.options = options
    this.targets = new Set()
    observed.push(this)
  }
  observe(target) {
    this.targets.add(target)
  }
  disconnect() {
    this.targets.clear()
  }
}

function scrollIntoView() {
  act(() => {
    for (const observer of [...observed]) {
      const entries = [...observer.targets].map((target) => ({ target, isIntersecting: true }))
      if (entries.length) observer.callback(entries, observer)
    }
  })
}

let AdSlot
let ListAd

function renderAt(path, element = <AdSlot />) {
  return render(<MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>)
}

describe('AdSlot', () => {
  beforeAll(async () => {
    // Slot ids are read once when placements.js loads.
    vi.stubEnv('VITE_ADSENSE_SLOT_HOME', 'slot-home')
    vi.stubEnv('VITE_ADSENSE_SLOT_MATCH', 'slot-match')
    vi.stubEnv('VITE_ADSENSE_SLOT_TEAM', 'slot-team')
    vi.stubEnv('VITE_ADSENSE_SLOT_LIST', 'slot-list')
    vi.stubEnv('VITE_ADSENSE_SLOT_RAIL', 'slot-rail')
    const module = await import('../components/ads/AdSlot')
    AdSlot = module.default
    ListAd = module.ListAd
  })

  beforeEach(() => {
    observed.length = 0
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    mocks.load.mockReset().mockResolvedValue(true)
    mocks.push.mockReset().mockReturnValue(true)
    vi.stubEnv('VITE_ADS_ENABLED', 'true')
    vi.stubEnv('VITE_ADSENSE_CLIENT', 'ca-pub-1234567890')
    vi.stubEnv('VITE_ADS_PREVIEW', 'false')
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('renders nothing when ads are off or the client id is missing', () => {
    vi.stubEnv('VITE_ADS_ENABLED', 'false')
    expect(renderAt('/').container).toBeEmptyDOMElement()

    cleanup()
    vi.stubEnv('VITE_ADS_ENABLED', 'true')
    vi.stubEnv('VITE_ADSENSE_CLIENT', '')
    expect(renderAt('/').container).toBeEmptyDOMElement()
  })

  it('renders nothing on scoring, settings and sign-in pages', () => {
    for (const path of ['/organization/org-1/matches/m-1/score/overs', '/organization/settings', '/login']) {
      expect(renderAt(path).container, path).toBeEmptyDOMElement()
      cleanup()
    }
  })

  it('holds its space before the ad loads, with a 14px label and no 100px margin', () => {
    const { container } = renderAt('/')
    const unit = container.querySelector('[data-ad-zone="content"]')
    expect(unit).toHaveClass('py-6')
    expect(unit.getAttribute('style')).toBeNull()
    expect(screen.getByText('Advertisement')).toHaveClass('text-sm', 'text-muted-foreground')
    // Not a landmark: a list page can hold several units.
    expect(screen.queryByRole('complementary')).toBeNull()
    const ins = container.querySelector('ins.adsbygoogle')
    expect(ins).toHaveClass('h-[250px]', 'w-[300px]', '@min-[728px]:h-[90px]', '@min-[728px]:w-[728px]')
    expect(ins).toHaveAttribute('data-ad-client', 'ca-pub-1234567890')
    expect(ins).toHaveAttribute('data-ad-slot', 'slot-home')
    // A fixed box, not Google's auto format, so the size never changes after load.
    expect(ins).not.toHaveAttribute('data-ad-format')
  })

  it('loads the script only when the unit comes near the screen, and pushes once', async () => {
    const { container } = renderAt('/')
    expect(mocks.load).not.toHaveBeenCalled()
    expect(observed[0].options.rootMargin).toBe('400px 0px')

    scrollIntoView()
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1))
    expect(mocks.load).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledWith(container.querySelector('ins.adsbygoogle'))
  })

  it('pushes exactly once per unit under StrictMode', async () => {
    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/']}>
          <AdSlot />
        </MemoryRouter>
      </StrictMode>,
    )
    scrollIntoView()
    await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1))
  })

  it('keeps the empty box when the loader is blocked, so the page does not jump', async () => {
    mocks.load.mockResolvedValue(false)
    const { container } = renderAt('/')
    scrollIntoView()
    await waitFor(() => expect(mocks.load).toHaveBeenCalled())
    expect(mocks.push).not.toHaveBeenCalled()
    expect(container.querySelector('ins.adsbygoogle')).toBeInTheDocument()
    expect(screen.getByText('Advertisement')).toBeInTheDocument()
  })

  it('draws the rail unit (Z4) from 1280px only, 300x600, on detail and match pages', () => {
    const { container } = renderAt('/teams/42', <AdSlot zone="rail" />)
    const unit = container.querySelector('[data-ad-zone="rail"]')
    expect(unit).toHaveClass('ad-rail', 'hidden', 'xl:block', 'xl:sticky')
    expect(container.querySelector('ins.adsbygoogle')).toHaveClass('h-[600px]', 'w-[300px]')
    expect(container.querySelector('ins.adsbygoogle')).toHaveAttribute('data-ad-slot', 'slot-rail')
    cleanup()

    // Home and list pages have no rail.
    expect(renderAt('/', <AdSlot zone="rail" />).container).toBeEmptyDOMElement()
    cleanup()
    expect(renderAt('/players', <AdSlot zone="rail" />).container).toBeEmptyDOMElement()
  })

  it('shows the third list unit on phones only', () => {
    const { container } = renderAt(
      '/players',
      <ul>
        <ListAd as="li" ordinal={0} />
        <ListAd as="li" ordinal={2} />
      </ul>,
    )
    const units = container.querySelectorAll('li[data-ad-zone="content"]')
    expect(units).toHaveLength(2)
    expect(units[0]).not.toHaveClass('sm:hidden')
    expect(units[1]).toHaveClass('sm:hidden')
  })

  it('preview mode draws the boxes with zone and size and never loads Google', () => {
    vi.stubEnv('VITE_ADS_ENABLED', 'false')
    vi.stubEnv('VITE_ADS_PREVIEW', 'true')
    const { container } = renderAt('/match/1', <AdSlot />)
    expect(screen.getByTestId('ad-preview')).toHaveTextContent('Z3 match')
    expect(container.querySelector('ins')).toBeNull()
    scrollIntoView()
    expect(mocks.load).not.toHaveBeenCalled()
  })
})
