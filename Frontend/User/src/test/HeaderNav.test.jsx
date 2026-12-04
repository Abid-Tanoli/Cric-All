import React from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../context/ThemeContext'
import MoreSheet from '../components/MoreSheet'
import { resetCricketProviderStatusCache } from '../hooks/useCricketProviderStatus'
import CommunityConfigContext from '../community/CommunityConfigContext'
import { getFeed } from '../services/communityApi'

// The International entry needs BOTH the build flag and a provider configured on
// the server, so the status call is mocked instead of reaching the API.
const provider = vi.hoisted(() => ({ configured: false }))
vi.mock('../services/cricApi', () => ({
  getCricketProviderStatus: vi.fn(async () => ({ configured: provider.configured })),
}))

vi.mock('../services/communityApi', () => ({
  getCommunityConfig: vi.fn(),
  getFeed: vi.fn(),
}))

// Every browse section is listed in the More sheet (the desktop header shows
// Community, Teams and Players and keeps the rest in a More menu), so the flags
// are checked there.
const header = (
  <ThemeProvider>
    <MemoryRouter>
      <MoreSheet open onOpenChange={() => {}} user={null} onLogout={() => {}} />
    </MemoryRouter>
  </ThemeProvider>
)

const renderHeader = () => render(header)

const renderHeaderWithCommunity = (enabled) =>
  render(
    <CommunityConfigContext.Provider value={{ status: 'ready', enabled, postMode: 'auto', refresh: () => {} }}>
      {header}
    </CommunityConfigContext.Provider>
  )

describe('Browse sections: feature flags (Task 3)', () => {
  beforeEach(() => {
    provider.configured = false
    resetCricketProviderStatusCache()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('hides external-only sections by default', async () => {
    renderHeader()
    expect(screen.queryByText('International')).not.toBeInTheDocument()
    expect(screen.queryByText('Highlights')).not.toBeInTheDocument()
    expect(screen.queryByText('News')).not.toBeInTheDocument()
    // Let the provider status settle so nothing renders after the test ends.
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByText('International')).not.toBeInTheDocument()
  })

  it('keeps platform-backed sections visible', () => {
    renderHeader()
    expect(screen.getByText('Teams')).toBeInTheDocument()
    expect(screen.getByText('Players')).toBeInTheDocument()
    expect(screen.getByText('Videos')).toBeInTheDocument()
    expect(screen.getByText('Rankings')).toBeInTheDocument()
  })

  it('restores International with VITE_SHOW_INTERNATIONAL=true and a configured provider', async () => {
    vi.stubEnv('VITE_SHOW_INTERNATIONAL', 'true')
    provider.configured = true
    renderHeader()
    expect(await screen.findByText('International')).toBeInTheDocument()
  })

  it('keeps International hidden while the status API reports no provider', async () => {
    vi.stubEnv('VITE_SHOW_INTERNATIONAL', 'true')
    provider.configured = false
    renderHeader()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByText('International')).not.toBeInTheDocument()
  })

  it('restores Highlights and News with their env flags', () => {
    vi.stubEnv('VITE_SHOW_HIGHLIGHTS', 'true')
    vi.stubEnv('VITE_SHOW_CRICKET_NEWS', 'true')
    renderHeader()
    expect(screen.getByText('Highlights')).toBeInTheDocument()
    expect(screen.getByText('News')).toBeInTheDocument()
  })
})

// Abid, 4 Dec 2026: Community follows the Admin switch alone. Switched on, the
// link shows even before the first post; it is the first row of the More sheet.
describe('Browse sections: community link', () => {
  beforeEach(() => {
    resetCricketProviderStatusCache()
    provider.configured = false
    getFeed.mockReset()
  })

  it('shows the link as soon as the community is switched on, first in the list', () => {
    renderHeaderWithCommunity(true)
    expect(screen.getByRole('link', { name: 'Community' })).toHaveAttribute('href', '/community')
    const rows = screen.getAllByRole('link').map((a) => a.textContent.trim())
    expect(rows[0]).toBe('Community')
  })

  it('does not wait for posts: the feed is never asked for the link', async () => {
    getFeed.mockResolvedValue({ posts: [], nextCursor: null, hasMore: false })
    renderHeaderWithCommunity(true)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getFeed).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Community' })).toBeInTheDocument()
  })

  it('hides the link while the community is switched off', async () => {
    renderHeaderWithCommunity(false)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByRole('link', { name: 'Community' })).not.toBeInTheDocument()
  })
})
