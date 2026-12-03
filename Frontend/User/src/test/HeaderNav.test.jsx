import React from 'react'
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '../context/ThemeContext'
import MoreSheet from '../components/MoreSheet'
import { resetCricketProviderStatusCache } from '../hooks/useCricketProviderStatus'
import { resetCommunityHasPostsCache } from '../hooks/useCommunityHasPosts'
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
// the first two and keeps the rest in a More menu), so the flags are checked there.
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

describe('Browse sections: community link', () => {
  beforeEach(() => {
    resetCommunityHasPostsCache()
    resetCricketProviderStatusCache()
    provider.configured = false
    getFeed.mockReset()
  })

  it('shows the link when the community has at least one post', async () => {
    getFeed.mockResolvedValue({ posts: [{ _id: 'post-1' }], nextCursor: null, hasMore: false })
    renderHeaderWithCommunity(true)
    expect(await screen.findByRole('link', { name: 'Community' })).toHaveAttribute('href', '/community')
  })

  it('hides the link when the community is on but has no posts', async () => {
    getFeed.mockResolvedValue({ posts: [], nextCursor: null, hasMore: false })
    renderHeaderWithCommunity(true)
    await waitFor(() => expect(getFeed).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByRole('link', { name: 'Community' })).not.toBeInTheDocument()
  })

  it('asks for one post only, and once per page load', async () => {
    getFeed.mockResolvedValue({ posts: [{ _id: 'post-1' }], nextCursor: null, hasMore: false })
    const first = renderHeaderWithCommunity(true)
    await screen.findByRole('link', { name: 'Community' })
    first.unmount()
    renderHeaderWithCommunity(true)
    expect(await screen.findByRole('link', { name: 'Community' })).toBeInTheDocument()
    expect(getFeed).toHaveBeenCalledTimes(1)
    expect(getFeed).toHaveBeenCalledWith({ limit: 1 })
  })

  it('keeps the link when the check fails and asks again on the next mount', async () => {
    getFeed.mockRejectedValueOnce(new Error('network'))
    const first = renderHeaderWithCommunity(true)
    expect(await screen.findByRole('link', { name: 'Community' })).toBeInTheDocument()
    first.unmount()
    getFeed.mockResolvedValue({ posts: [], nextCursor: null, hasMore: false })
    renderHeaderWithCommunity(true)
    await waitFor(() => expect(getFeed).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByRole('link', { name: 'Community' })).not.toBeInTheDocument()
  })

  it('requests nothing while the community is switched off', async () => {
    renderHeaderWithCommunity(false)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(getFeed).not.toHaveBeenCalled()
    expect(screen.queryByRole('link', { name: 'Community' })).not.toBeInTheDocument()
  })
})
