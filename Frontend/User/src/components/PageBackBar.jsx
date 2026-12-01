import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BackButton } from '@shared/ui/shadcn/back-button'
import { getUserBackFallback } from '../navigation/backRoutes'

const PAGES_WITH_OWN_BACK = /^\/(match|matches)\/[^/]+\/?$/

/**
 * One consistent Back arrow under the header on every inner page (the
 * installed app has no browser back button). Top-level pages render nothing.
 */
export default function PageBackBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const fallback = getUserBackFallback(location.pathname, location.search)
  // The match page has its own top bar with the same Back button.
  if (!fallback || PAGES_WITH_OWN_BACK.test(location.pathname)) return null

  return (
    <nav aria-label="Back" className="mx-auto w-full max-w-7xl px-2 pt-2 sm:px-4">
      <BackButton navigate={navigate} fallback={fallback} />
    </nav>
  )
}
