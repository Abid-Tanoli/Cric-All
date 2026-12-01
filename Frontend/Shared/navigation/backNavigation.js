import { useEffect, useRef } from 'react'

/**
 * Back navigation shared by the User and Admin apps.
 *
 * An installed (standalone) PWA has no browser back button, and a page opened
 * from a shared link has no history to go back to. `goBack` steps back in
 * history when the app itself navigated here, and otherwise replaces the page
 * with a sensible parent route, so Back never leaves the app or loops.
 */

/** True when React Router has an earlier entry of this app in history. */
export function hasInAppHistory(win = typeof window !== 'undefined' ? window : undefined) {
  const idx = win?.history?.state?.idx
  return typeof idx === 'number' && idx > 0
}

export function goBack(navigate, fallback = '/', win) {
  if (hasInAppHistory(win)) navigate(-1)
  else navigate(fallback, { replace: true })
}

/**
 * Resolve the Back target for a path from ordered rules.
 * Each rule: { match: RegExp, fallback: string | (match, search) => string | null }.
 * Returns null for a top-level page (no Back button), else the fallback route.
 */
export function resolveBackFallback(pathname, search, rules) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  for (const rule of rules) {
    const m = path.match(rule.match)
    if (!m) continue
    return typeof rule.fallback === 'function' ? rule.fallback(m, new URLSearchParams(search || '')) : rule.fallback
  }
  return null
}

let overlaySeq = 0

/**
 * While `active`, the phone/browser Back button closes this overlay (dialog,
 * sheet, menu) instead of leaving the page. Closing it any other way removes
 * the extra history entry again, so Back is never "trapped".
 */
export function useCloseOnBack(active, onClose) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined
    const id = `overlay-${++overlaySeq}`
    let pushed = false
    let closedByBack = false
    const onPop = () => {
      if (!pushed) return
      closedByBack = true
      closeRef.current?.()
    }
    // Deferred so React StrictMode's mount/unmount/mount in development does
    // not push and pop an entry (which would close the overlay at once).
    const timer = window.setTimeout(() => {
      window.history.pushState({ ...(window.history.state || {}), __cricallOverlay: id }, '')
      pushed = true
      window.addEventListener('popstate', onPop)
    }, 0)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('popstate', onPop)
      // Only undo our own entry: if the overlay closed because the app navigated
      // somewhere else, going back would undo that navigation.
      if (pushed && !closedByBack && window.history.state?.__cricallOverlay === id) window.history.back()
    }
  }, [active])
}
