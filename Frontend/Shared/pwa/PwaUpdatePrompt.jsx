import React, { useEffect, useSyncExternalStore } from 'react'
import {
  applyPwaUpdate,
  getPwaUpdateState,
  holdPwaUpdate,
  shouldShowUpdatePrompt,
  snoozePwaUpdate,
  subscribePwaUpdate,
} from './updateFlow'

/**
 * Keep the update banner away while `active` is true (live scoring, a form with
 * unsaved input). The banner shows once the screen is left or `active` clears.
 */
export function usePwaUpdateHold(active = true) {
  useEffect(() => {
    if (!active) return undefined
    return holdPwaUpdate()
  }, [active])
}

/**
 * Small non-blocking "A new version is ready" banner. Nothing reloads until the
 * user taps Update; "Later" hides it for a while.
 */
export default function PwaUpdatePrompt({ bottomOffset = '0px' }) {
  const state = useSyncExternalStore(subscribePwaUpdate, getPwaUpdateState, getPwaUpdateState)

  if (!shouldShowUpdatePrompt(state)) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[110] flex justify-center px-4"
      style={{ bottom: `calc(${bottomOffset} + env(safe-area-inset-bottom, 0px) + 16px)` }}
    >
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border border-cric-border bg-cric-card px-4 py-3 shadow-2xl">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-cric-text">A new version is ready.</p>
          <p lang="ur" dir="rtl" className="text-sm text-cric-muted">
            نیا ورژن تیار ہے، اپڈیٹ دبائیں۔
          </p>
        </div>
        <button
          type="button"
          onClick={() => snoozePwaUpdate()}
          className="min-h-[44px] shrink-0 rounded-lg px-3 text-sm font-bold text-cric-muted transition-colors hover:text-cric-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-cric-accent"
        >
          Later
        </button>
        <button
          type="button"
          onClick={() => applyPwaUpdate()}
          className="min-h-[44px] shrink-0 rounded-lg bg-cric-accent px-4 text-sm font-black uppercase tracking-widest text-cric-on-accent transition-colors hover:bg-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cric-accent"
        >
          Update
        </button>
      </div>
    </div>
  )
}
