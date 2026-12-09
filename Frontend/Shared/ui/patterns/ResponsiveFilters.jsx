import React from 'react'
import { cn } from '../shadcn/utils'
import { Button } from '../shadcn/button'
import { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription } from '../shadcn/overlay'
import { Icon } from '../icons'

/** True while `query` matches; `fallback` where matchMedia is missing (tests, old browsers). */
export function useMediaQuery(query, fallback = false) {
  const read = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallback
  const [matches, setMatches] = React.useState(read)
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const list = window.matchMedia(query)
    const update = () => setMatches(list.matches)
    update()
    if (list.addEventListener) {
      list.addEventListener('change', update)
      return () => list.removeEventListener('change', update)
    }
    list.addListener(update)
    return () => list.removeListener(update)
  }, [query])
  return matches
}

/**
 * The filters of a list page. From 640px: one slim row (search + selects).
 * On a phone: the search, then one "Filters (2)" button that opens a bottom
 * sheet with the same controls, so filters never fill the first screen
 * (they used to wrap into two or three rows of pills).
 *
 * children:    the FilterSelect / LevelFilter / LocationFilters controls
 * search:      optional search field, always visible
 * activeCount: how many filters are on (shown on the phone button)
 * onClear:     optional; shows "Clear filters" in the sheet when something is on
 * label:       names the row for screen readers ("Filter matches")
 */
export function ResponsiveFilters({ children, search, activeCount = 0, onClear, title = 'Filters', label, className }) {
  const wide = useMediaQuery('(min-width: 640px)', true)
  if (wide) {
    return (
      <div data-slot="filters" role={label ? 'group' : undefined} aria-label={label} className={cn('flex flex-wrap items-center gap-2', className)}>
        {search ? <div className="min-w-56 flex-1">{search}</div> : null}
        {children}
      </div>
    )
  }
  const buttonText = activeCount ? `${title} (${activeCount})` : title
  return (
    <div data-slot="filters" className={cn('flex items-center gap-2', className)}>
      {search ? <div className="min-w-0 flex-1">{search}</div> : null}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" className={cn('shrink-0', activeCount && 'border-link text-link')}>
            <Icon name="filters" />
            {buttonText}
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription className="sr-only">Choose what the list shows.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col items-stretch gap-3 [&_select]:w-full [&>button]:w-full">{children}</div>
          <SheetFooter className="flex-row gap-2">
            {onClear && activeCount ? (
              <Button variant="ghost" onClick={onClear}>
                Clear filters
              </Button>
            ) : null}
            <SheetClose asChild>
              <Button className="flex-1">Show results</Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
