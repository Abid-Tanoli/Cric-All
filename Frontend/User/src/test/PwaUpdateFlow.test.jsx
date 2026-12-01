import React from 'react'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PwaUpdatePrompt, { usePwaUpdateHold } from '@shared/pwa/PwaUpdatePrompt'
import {
  LATER_SNOOZE_MS,
  RELOAD_GUARD_MS,
  __resetPwaUpdateForTests,
  applyPwaUpdate,
  canReloadAt,
  isEditableElement,
  setupPwaUpdates,
  shouldShowUpdatePrompt,
} from '@shared/pwa/updateFlow'

const base = { waiting: true, snoozedAt: 0, updating: false, holds: 0, editing: false }

describe('shouldShowUpdatePrompt', () => {
  it('shows only when a new build is waiting', () => {
    expect(shouldShowUpdatePrompt(base, 1000)).toBe(true)
    expect(shouldShowUpdatePrompt({ ...base, waiting: false }, 1000)).toBe(false)
  })

  it('stays hidden during live scoring holds, typing and an update in progress', () => {
    expect(shouldShowUpdatePrompt({ ...base, holds: 1 }, 1000)).toBe(false)
    expect(shouldShowUpdatePrompt({ ...base, editing: true }, 1000)).toBe(false)
    expect(shouldShowUpdatePrompt({ ...base, updating: true }, 1000)).toBe(false)
  })

  it('"Later" snoozes the banner for a while', () => {
    const snoozedAt = 10_000
    expect(shouldShowUpdatePrompt({ ...base, snoozedAt }, snoozedAt + 1000)).toBe(false)
    expect(shouldShowUpdatePrompt({ ...base, snoozedAt }, snoozedAt + LATER_SNOOZE_MS + 1)).toBe(true)
  })
})

describe('reload loop guard', () => {
  it('refuses a second reload inside the guard window', () => {
    expect(canReloadAt(0, 5000)).toBe(true)
    expect(canReloadAt(5000, 5000 + 1000)).toBe(false)
    expect(canReloadAt(5000, 5000 + RELOAD_GUARD_MS + 1)).toBe(true)
  })
})

describe('isEditableElement', () => {
  it('treats text fields as editing and buttons as not', () => {
    const input = document.createElement('input')
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    expect(isEditableElement(input)).toBe(true)
    expect(isEditableElement(document.createElement('textarea'))).toBe(true)
    expect(isEditableElement(checkbox)).toBe(false)
    expect(isEditableElement(document.createElement('button'))).toBe(false)
  })
})

function fakeWindow({ controller = {} } = {}) {
  const win = new EventTarget()
  win.document = document
  win.navigator = { serviceWorker: { controller } }
  win.location = { reload: vi.fn() }
  win.setInterval = vi.fn()
  win.setTimeout = (fn) => setTimeout(fn, 0)
  win.clearTimeout = clearTimeout
  return win
}

function fakeStorage() {
  const map = new Map()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }
}

describe('setupPwaUpdates', () => {
  let handlers
  let updateSW
  const registerSW = (opts) => {
    handlers = opts
    return updateSW
  }

  beforeEach(() => {
    __resetPwaUpdateForTests()
    updateSW = vi.fn()
  })
  afterEach(() => __resetPwaUpdateForTests())

  it('shows no banner on the first install', () => {
    setupPwaUpdates(registerSW, { win: fakeWindow({ controller: null }), storage: fakeStorage() })
    render(<PwaUpdatePrompt />)
    act(() => handlers.onNeedRefresh())
    expect(screen.queryByText(/A new version is ready/i)).toBeNull()
  })

  it('never reloads when another tab activated the update; it offers it instead', () => {
    const win = fakeWindow()
    setupPwaUpdates(registerSW, { win, storage: fakeStorage() })
    render(<PwaUpdatePrompt />)
    act(() => handlers.onNeedReload())
    expect(win.location.reload).not.toHaveBeenCalled()
    expect(screen.getByText(/A new version is ready/i)).toBeInTheDocument()
  })

  it('Update posts SKIP_WAITING and reloads exactly once on controller change', () => {
    const win = fakeWindow()
    setupPwaUpdates(registerSW, { win, storage: fakeStorage() })
    act(() => handlers.onRegisteredSW('/sw.js', { waiting: {}, update: vi.fn() }))
    render(<PwaUpdatePrompt />)
    act(() => handlers.onNeedRefresh())

    act(() => screen.getByRole('button', { name: /^update$/i }).click())
    expect(updateSW).toHaveBeenCalledTimes(1)
    expect(win.location.reload).not.toHaveBeenCalled()

    act(() => handlers.onNeedReload())
    act(() => handlers.onNeedReload())
    expect(win.location.reload).toHaveBeenCalledTimes(1)
  })

  it('Later hides the banner without reloading', () => {
    const win = fakeWindow()
    setupPwaUpdates(registerSW, { win, storage: fakeStorage() })
    render(<PwaUpdatePrompt />)
    act(() => handlers.onNeedRefresh())
    act(() => screen.getByRole('button', { name: /later/i }).click())
    expect(screen.queryByText(/A new version is ready/i)).toBeNull()
    expect(win.location.reload).not.toHaveBeenCalled()
  })

  it('holds the banner while a scoring screen is open and shows it after leaving', () => {
    setupPwaUpdates(registerSW, { win: fakeWindow(), storage: fakeStorage() })
    function Scoring() {
      usePwaUpdateHold(true)
      return null
    }
    render(<PwaUpdatePrompt />)
    const scoring = render(<Scoring />)
    act(() => handlers.onNeedRefresh())
    expect(screen.queryByText(/A new version is ready/i)).toBeNull()
    act(() => scoring.unmount())
    expect(screen.getByText(/A new version is ready/i)).toBeInTheDocument()
  })

  it('applyPwaUpdate is a no-op before registration', () => {
    expect(() => applyPwaUpdate()).not.toThrow()
  })
})
