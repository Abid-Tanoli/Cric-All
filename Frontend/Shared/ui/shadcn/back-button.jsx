import React from 'react'
import { goBack } from '../../navigation/backNavigation'
import { cn, focusRing } from './utils'

/**
 * Back arrow for inner pages. Steps back in history when this app navigated
 * here; otherwise (link opened in a new tab, installed app cold start) it
 * replaces the page with `fallback`. `navigate` is the app's react-router
 * navigate function (Shared code does not import react-router itself).
 */
export function BackButton({ navigate, fallback = '/', label = 'Back', className, ...props }) {
  return (
    <button
      type="button"
      data-slot="back-button"
      onClick={() => goBack(navigate, fallback)}
      className={cn(
        `inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-ui px-2 font-semibold text-ui-text hover:bg-ui-divider/60 ${focusRing}`,
        className,
      )}
      {...props}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" className="size-5" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      <span>{label}</span>
    </button>
  )
}
