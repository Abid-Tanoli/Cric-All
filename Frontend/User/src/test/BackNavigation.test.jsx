import React from 'react'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { getUserBackFallback } from '../navigation/backRoutes'
import { goBack } from '@shared/navigation/backNavigation'
import PageBackBar from '../components/PageBackBar'
import BrandMark, { brandSrcSet } from '@shared/branding/BrandMark'
import { Button, Dialog, DialogContent, DialogTitle, DialogDescription } from '@shared/ui/shadcn'

describe('getUserBackFallback', () => {
  it.each([
    ['/', null],
    ['/live', null],
    ['/teams', null],
    ['/tournaments', null],
    ['/organization', null],
    ['/match/abc', '/live'],
    ['/summary/abc', '/live'],
    ['/teams/123', '/teams'],
    ['/teams/leagues/9', '/teams/leagues'],
    ['/club/my-club', '/teams'],
    ['/players/p1', '/players'],
    ['/series/s1', '/tournaments'],
    ['/series/s1/points', '/series/s1'],
    ['/series/s1/articles/hello', '/series/s1'],
    ['/organization/o1/matches/m1/score/live', '/organization'],
    ['/organization/new', '/dashboard'],
    ['/community/post/1', '/community'],
    ['/privacy', '/'],
  ])('%s -> %s', (path, expected) => {
    expect(getUserBackFallback(path)).toBe(expected)
  })

  it('a dashboard section goes back to the dashboard home of the same org', () => {
    expect(getUserBackFallback('/organization', '?s=matches&org=o1')).toBe('/organization?org=o1')
    expect(getUserBackFallback('/organization', '?s=home&org=o1')).toBeNull()
  })
})

describe('goBack', () => {
  it('steps back when the app has history, else replaces with the fallback', () => {
    const navigate = vi.fn()
    goBack(navigate, '/teams', { history: { state: { idx: 2 } } })
    expect(navigate).toHaveBeenCalledWith(-1)
    navigate.mockClear()
    goBack(navigate, '/teams', { history: { state: { idx: 0 } } })
    expect(navigate).toHaveBeenCalledWith('/teams', { replace: true })
  })
})

describe('PageBackBar', () => {
  it('shows Back on inner pages only', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/teams/1']}>
        <PageBackBar />
      </MemoryRouter>,
    )
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument()
    unmount()
    render(
      <MemoryRouter initialEntries={['/live']}>
        <PageBackBar />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: /back/i })).toBeNull()
  })
})

describe('UI kit', () => {
  it('Button defaults to type=button and a 44px target', () => {
    render(<Button>Save</Button>)
    const button = screen.getByRole('button', { name: 'Save' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button.className).toContain('min-h-11')
  })

  it('the phone Back button closes an open dialog', async () => {
    vi.useFakeTimers()
    const onOpenChange = vi.fn()
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Body</DialogDescription>
        </DialogContent>
      </Dialog>,
    )
    act(() => vi.runAllTimers())
    act(() => window.dispatchEvent(new PopStateEvent('popstate')))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    vi.useRealTimers()
  })
})

describe('BrandMark', () => {
  it('keeps the aspect ratio and serves retina sizes', () => {
    render(<BrandMark size={32} />)
    const img = screen.getByAltText('CricAll logo')
    expect(img).toHaveAttribute('width', '32')
    expect(img).toHaveAttribute('height', '32')
    expect(img.className).toContain('object-contain')
    expect(img.getAttribute('srcset')).toContain('/brand/emblem-64.png 2x')
  })

  it('the wide logo is sized by height only', () => {
    render(<BrandMark full size={32} alt="Full" />)
    const img = screen.getByAltText('Full')
    expect(img).not.toHaveAttribute('width')
    expect(img).toHaveAttribute('height', '32')
    expect(brandSrcSet('logo-full', 32)).toContain('/brand/logo-full-128.png 4x')
  })
})
