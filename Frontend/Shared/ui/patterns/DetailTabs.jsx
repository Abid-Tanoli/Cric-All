import React from 'react'
import { cn } from '../shadcn/utils'
import { Button } from '../shadcn/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../shadcn/display'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '../shadcn/overlay'
import { Icon } from '../icons'

// One look for every tab: a Boundary Blue underline on the open one, never a filled pill.
const TAB =
  'relative inline-flex min-h-12 shrink-0 items-center whitespace-nowrap rounded-none border-b-2 border-transparent bg-transparent px-3 font-semibold text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'
const TAB_ON = 'border-link text-link hover:text-link'

/**
 * Where each tab shows: a phone has room for `phoneCount` labels, a tablet
 * (640-1023px) for `tabletCount`, a desktop for all of them. The rest of each
 * width goes under More, so a label is never cut off (skill: tabs + More).
 */
function placement(index, phoneCount, tabletCount) {
  if (index < phoneCount) return { row: '', menu: 'hidden' }
  if (index < tabletCount) return { row: 'hidden sm:inline-flex', menu: 'sm:hidden' }
  return { row: 'hidden lg:inline-flex', menu: '' }
}

function moreButtonClass(count, phoneCount, tabletCount) {
  if (count <= phoneCount) return 'hidden'
  if (count <= tabletCount) return 'sm:hidden'
  return 'lg:hidden'
}

function MoreMenu({ tabs, activeIndex, phoneCount, tabletCount, renderItem }) {
  const visibility = moreButtonClass(tabs.length, phoneCount, tabletCount)
  if (visibility === 'hidden') return null
  const active = tabs[activeIndex]
  const inPhoneMenu = activeIndex >= phoneCount
  const inTabletMenu = activeIndex >= tabletCount
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            TAB,
            'h-auto gap-1.5 hover:bg-transparent',
            visibility,
            inPhoneMenu && 'max-sm:border-link max-sm:text-link',
            inTabletMenu && 'border-link text-link',
          )}
        >
          More
          {inPhoneMenu ? <span className={cn('max-w-32 truncate', !inTabletMenu && 'sm:hidden')}>· {active.label}</span> : null}
          <Icon name="chevronDown" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {tabs.map((tab, index) => {
          const { menu } = placement(index, phoneCount, tabletCount)
          if (menu === 'hidden') return null
          return renderItem(tab, index === activeIndex, menu)
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The tab row of a detail page (team, club, player, tournament), under the
 * EntityHeader. Two ways to use it:
 *
 * - Panels on one URL: pass `value`, `onValueChange` and the open panel as
 *   `children`. The tabs are real ARIA tabs (`role="tab"`).
 * - One URL per tab: pass `linkAs` (the router Link) and a `to` on each tab.
 *   The open one carries `aria-current="page"`.
 *
 * `tabs` is a list of `{ value, label, to? }`. It sticks under the app header
 * while the page scrolls, so the sections stay one tap away.
 */
export function DetailTabs({
  tabs,
  value,
  onValueChange,
  linkAs: LinkComp,
  label,
  phoneCount = 3,
  tabletCount = 5,
  sticky = true,
  className,
  children,
}) {
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.value === value),
  )
  const bar = cn(
    'z-20 -mx-4 flex items-stretch border-b border-border bg-background px-4 sm:mx-0 sm:px-0',
    sticky && 'sticky top-[var(--app-header-h,0px)]',
    className,
  )

  if (LinkComp) {
    return (
      <nav aria-label={label} data-slot="detail-tabs" className={bar}>
        <div className="no-scrollbar flex min-w-0 flex-1 items-stretch gap-1 overflow-x-auto">
          {tabs.map((tab, index) => {
            const on = index === activeIndex && tab.value === value
            return (
              <LinkComp
                key={tab.value}
                to={tab.to}
                aria-current={on ? 'page' : undefined}
                className={cn(TAB, on && TAB_ON, placement(index, phoneCount, tabletCount).row)}
              >
                {tab.label}
              </LinkComp>
            )
          })}
        </div>
        <MoreMenu
          tabs={tabs}
          activeIndex={activeIndex}
          phoneCount={phoneCount}
          tabletCount={tabletCount}
          renderItem={(tab, on, menu) => (
            <DropdownMenuItem key={tab.value} asChild className={cn(menu, on && 'font-semibold text-link')}>
              <LinkComp to={tab.to} aria-current={on ? 'page' : undefined}>
                {tab.label}
              </LinkComp>
            </DropdownMenuItem>
          )}
        />
      </nav>
    )
  }

  return (
    <Tabs value={value} onValueChange={onValueChange} className="gap-0">
      <div data-slot="detail-tabs" className={bar}>
        <TabsList aria-label={label} className="min-w-0 flex-1 items-stretch gap-1 rounded-none bg-transparent p-0">
          {tabs.map((tab, index) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              // Radix switches on mouse-down and focus; a plain click (tests, some
              // assistive tech) must switch too.
              onClick={() => onValueChange?.(tab.value)}
              className={cn(
                TAB,
                'min-h-12 data-[state=active]:border-link data-[state=active]:bg-transparent data-[state=active]:text-link data-[state=active]:shadow-none',
                placement(index, phoneCount, tabletCount).row,
              )}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <MoreMenu
          tabs={tabs}
          activeIndex={activeIndex}
          phoneCount={phoneCount}
          tabletCount={tabletCount}
          renderItem={(tab, on, menu) => (
            <DropdownMenuItem
              key={tab.value}
              onSelect={() => onValueChange?.(tab.value)}
              className={cn(menu, on && 'font-semibold text-link')}
            >
              {tab.label}
            </DropdownMenuItem>
          )}
        />
      </div>
      <TabsContent value={value} className="pt-5">
        {children}
      </TabsContent>
    </Tabs>
  )
}

/**
 * The body of a detail page under its tabs: the content, and from 1280px a
 * 300px rail on the right (sticky under the header). Below 1280 the rail
 * drops under the content, so nothing in it is lost on a phone.
 *
 * `railAd` is the desktop ad unit (Z4, an AdSlot in the rail zone) under the
 * rail. When it is drawn (it carries the `ad-rail` class), the rail runs the
 * full height of the content and only the ad stays in view, so a tall rail is
 * never cut off at the bottom of the screen. With ads off nothing changes.
 */
export function DetailLayout({ rail, railAd, railLabel, children, className }) {
  if (!rail) return <div className={cn('min-w-0 space-y-6', className)}>{children}</div>
  return (
    <div className={cn('grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start', className)}>
      <div className="min-w-0 space-y-6">{children}</div>
      <aside
        aria-label={railLabel}
        className="min-w-0 space-y-6 [--ad-rail-offset:4rem] xl:sticky xl:top-[calc(var(--app-header-h,0px)+4rem)] xl:has-[.ad-rail]:static xl:has-[.ad-rail]:self-stretch"
      >
        {rail}
        {railAd}
      </aside>
    </div>
  )
}
