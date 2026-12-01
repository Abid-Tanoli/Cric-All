import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BackButton } from '@shared/ui/shadcn/back-button'
import { getUserBackFallback } from '../navigation/backRoutes'

/**
 * One consistent Back arrow under the header on every inner page (the
 * installed app has no browser back button). Top-level pages render nothing.
 */
export default function PageBackBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const fallback = getUserBackFallback(location.pathname, location.search)
  if (!fallback) return null

  return (
    <nav aria-label="Back" className="mx-auto w-full max-w-7xl px-2 pt-2 sm:px-4">
      <BackButton navigate={navigate} fallback={fallback} />
    </nav>
  )
}
