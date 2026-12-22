import React, { useEffect, useState } from 'react'
import InstallAppButton from './InstallAppButton'
import { usePwaInstall } from '../hooks/usePwaInstall'

const STORAGE_KEY = 'cricall:pwa-install-dismissed-at'
const DISMISS_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

function dismissedRecently() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const dismissedAt = Number(raw)
    if (!Number.isFinite(dismissedAt)) return false
    return Date.now() - dismissedAt < DISMISS_WINDOW_MS
  } catch {
    // Private mode or a blocked storage API: show the banner instead of failing.
    return false
  }
}

function rememberDismissal() {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Date.now()))
  } catch {
    /* Storage unavailable — the banner simply shows again next visit. */
  }
}

/**
 * Dismissible bottom banner for first visits on installable browsers.
 * "Not now" hides it for ~14 days, then it may appear once more.
 */
export default function InstallAppBanner({ delayMs = 2500 }) {
  const { canInstall, needsManualGuide, installed } = usePwaInstall()
  const [visible, setVisible] = useState(false)

  const installable = canInstall || needsManualGuide

  // The banner shows delayMs after the page can offer an install. When the app
  // gets installed or the offer goes away, the cleanup puts it away, so a later
  // offer waits the full delay again.
  useEffect(() => {
    if (installed || !installable || dismissedRecently()) return undefined
    const timer = setTimeout(() => setVisible(true), delayMs)
    return () => {
      clearTimeout(timer)
      setVisible(false)
    }
  }, [installable, installed, delayMs])

  if (!visible || !installable) return null

  const dismiss = () => {
    rememberDismissal()
    setVisible(false)
  }

  return (
    <div
      role="region"
      aria-label="Install CricAll"
      className="pwa-safe-bottom fixed inset-x-0 bottom-[var(--cric-bottom-nav,0px)] z-[90] border-t border-border bg-card/95 px-4 pt-3 shadow-xl backdrop-blur"
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3 pb-1">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold capitalize text-foreground">
            Install CricAll
          </p>
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
            Faster live scores, one tap away.
          </p>
        </div>
        <InstallAppButton variant="banner" label="Install" />
        <button
          type="button"
          onClick={dismiss}
          className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-border px-3 text-sm font-bold capitalize text-muted-foreground transition-colors hover:text-foreground"
        >
          Not now
        </button>
      </div>
    </div>
  )
}
