import React, { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { cn } from '@shared/ui/shadcn'
import { getClientId, isAdPreview, isAdsEnabled, isAdTestMode, loadAdsense, pushSlot } from './adsense'
import { AD_LIMITS, getPlacement } from './placements'

/**
 * Box sizes. The space is held before the ad loads and kept when no ad comes,
 * so the page never jumps (CLS 0). `auto` follows the column it sits in, not
 * the screen: 300x250, and 728x90 once the column is 728px wide.
 */
const SHAPES = {
  auto: 'h-[250px] w-[300px] @min-[728px]:h-[90px] @min-[728px]:w-[728px]',
  box: 'h-[250px] w-[300px]',
  tall: 'h-[600px] w-[300px]',
}

const SIZE_TEXT = {
  auto: (
    <>
      <span className="@min-[728px]:hidden">300 x 250</span>
      <span className="hidden @min-[728px]:inline">728 x 90</span>
    </>
  ),
  box: '300 x 250',
  tall: '300 x 600',
}

// Z4: from 1280px only, held under the header (and the page's own sticky bar,
// through --ad-rail-offset) while the content beside it scrolls.
const RAIL = 'ad-rail hidden xl:block xl:sticky xl:top-[calc(var(--app-header-h,0px)+var(--ad-rail-offset,0px))]'

// Start loading a unit when it is this close to the screen.
const NEAR_SCREEN = '400px 0px'

// The zone names of the design doc, for the preview boxes.
const ZONE_NAMES = { list: 'Z1 list', detail: 'Z2 detail', match: 'Z3 match', home: 'Z5 home', owner: 'Owner page' }

function zoneName(placement) {
  return placement.zone === 'rail' ? 'Z4 rail' : ZONE_NAMES[placement.kind] || placement.kind
}

/**
 * One AdSense unit in a zone of the page (placements.js decides if this page
 * may show it). Renders nothing while ads are off, which is also how the
 * production build ships until AdSense approves the site.
 *
 * @param {object} props
 * @param {'content'|'rail'|'route'} [props.zone]
 * @param {'auto'|'box'|'tall'} [props.size] defaults to tall in the rail, auto elsewhere
 * @param {React.ElementType} [props.as] 'li' inside a list
 * @param {string} [props.className]
 */
export default function AdSlot(props) {
  if (!isAdsEnabled() && !isAdPreview()) return null
  return <PlacedAdSlot {...props} />
}

/**
 * A Z1 unit between list rows. `ordinal` counts the list's units from 0: the
 * third one shows on phones only (decision 3: phones 3, wider screens 2).
 */
export function ListAd({ ordinal = 0, className, ...props }) {
  return <AdSlot zone="content" className={cn(ordinal >= AD_LIMITS.wide && 'sm:hidden', className)} {...props} />
}

function PlacedAdSlot({ zone = 'content', size, as = 'div', className }) {
  const Tag = as
  const { pathname } = useLocation()
  const placement = getPlacement(pathname, zone)
  if (!placement) return null
  const shape = SHAPES[size] ? size : zone === 'rail' ? 'tall' : 'auto'

  return (
    // At least 24px between the unit and any button or link (AdSense policy on
    // accidental clicks). Not a landmark: a page may hold several units.
    <Tag data-ad-zone={zone} className={cn('min-w-0 py-6', zone === 'rail' && RAIL, className)}>
      <p className="text-center text-sm text-muted-foreground">Advertisement</p>
      <div className="@container mt-1 flex w-full justify-center">
        {isAdPreview() ? (
          <div
            data-testid="ad-preview"
            className={cn(
              'flex items-center justify-center rounded-lg border border-dashed border-border bg-muted px-3 text-center text-sm text-muted-foreground',
              SHAPES[shape],
            )}
          >
            <span>
              {zoneName(placement)} · {SIZE_TEXT[shape]}
            </span>
          </div>
        ) : (
          // A new page (path) gets a new element, so it asks for its own ad.
          <AdUnit key={`${pathname}:${placement.slot}`} slot={placement.slot} shape={shape} />
        )}
      </div>
    </Tag>
  )
}

function AdUnit({ slot, shape }) {
  const insRef = useRef(null)

  useEffect(() => {
    const ins = insRef.current
    if (!ins) return undefined
    let active = true
    const fill = () => {
      loadAdsense().then((loaded) => {
        // Blocked or offline: the empty box stays, the page does not move.
        if (active && loaded) pushSlot(ins)
      })
    }
    if (typeof IntersectionObserver === 'undefined') {
      fill()
      return () => {
        active = false
      }
    }
    // A hidden unit (display: none, like the rail on a phone) never comes into
    // view, so it never asks for an ad.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        fill()
      },
      { rootMargin: NEAR_SCREEN },
    )
    observer.observe(ins)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [slot])

  return (
    <ins
      ref={insRef}
      className={cn('adsbygoogle rounded-lg bg-muted', SHAPES[shape])}
      style={{ display: 'inline-block' }}
      data-ad-client={getClientId()}
      data-ad-slot={slot}
      data-adtest={isAdTestMode() ? 'on' : undefined}
    />
  )
}
