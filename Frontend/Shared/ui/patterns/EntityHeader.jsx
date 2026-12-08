import React from 'react'
import { cn } from '../shadcn/utils'
import { Badge } from '../shadcn/display'
import { Icon } from '../icons'
import { EntityAvatar } from './EntityAvatar'

/** A meta chip: a string, or { label, icon }. */
function MetaChip({ item }) {
  const label = typeof item === 'string' ? item : item?.label
  if (!label) return null
  return (
    <Badge variant="neutral">
      {typeof item === 'object' && item.icon ? <Icon name={item.icon} /> : null}
      {label}
    </Badge>
  )
}

/**
 * The top of a detail page (team, club, player, series, tournament): logo or
 * initials, the name as the page's h1, a few chips and the page actions.
 * Light card, not a dark band (decision 1). A team colour shows only as a
 * thin stripe on top, so any colour works in both themes. The name is the
 * page h1; pass `titleAs` only where the page already has one.
 */
export function EntityHeader({ name, logo, colour, kicker, meta = [], description, actions, titleAs: Title = 'h1', className, children }) {
  return (
    <header
      data-slot="entity-header"
      className={cn('@container overflow-hidden rounded-xl border border-border bg-card text-card-foreground', className)}
    >
      {colour ? <div data-slot="entity-colour" aria-hidden="true" className="h-1 w-full" style={{ backgroundColor: colour }} /> : null}
      <div className="flex flex-col gap-4 p-4 sm:p-5 @md:flex-row @md:items-center">
        <EntityAvatar src={logo} name={name} size="lg" />
        <div className="min-w-0 flex-1">
          {kicker ? <p className="text-sm font-semibold text-muted-foreground">{kicker}</p> : null}
          <Title className="break-words font-display text-title-page font-bold text-foreground">{name}</Title>
          {meta.length ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {meta.map((item, index) => (
                <li key={typeof item === 'string' ? item : item?.label || index}>
                  <MetaChip item={item} />
                </li>
              ))}
            </ul>
          ) : null}
          {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 @md:shrink-0">{actions}</div> : null}
      </div>
      {children}
    </header>
  )
}

/**
 * A card in a grid of teams, clubs, players or tournaments. `as` makes the
 * whole card a link (pass the router Link and `to`). No gradient cover: a
 * team colour is a thin stripe, the logo carries the identity.
 */
export function EntityCard({
  title,
  subtitle,
  logo,
  colour,
  meta = [],
  footer,
  titleAs: Title = 'h3',
  as: Comp = 'div',
  className,
  ...props
}) {
  const interactive = Comp !== 'div' || Boolean(props.onClick)
  return (
    <Comp
      data-slot="entity-card"
      className={cn(
        '@container flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground',
        interactive &&
          'outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
      {...props}
    >
      {colour ? <div data-slot="entity-colour" aria-hidden="true" className="h-1 w-full" style={{ backgroundColor: colour }} /> : null}
      <div className="flex items-center gap-3 p-4">
        <EntityAvatar src={logo} name={title} size="md" />
        <div className="min-w-0 flex-1">
          <Title className="truncate font-display text-title-card font-semibold text-foreground">{title}</Title>
          {subtitle ? <p className="truncate text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
      </div>
      {meta.length ? (
        <ul className="flex flex-wrap gap-2 px-4 pb-4">
          {meta.map((item, index) => (
            <li key={typeof item === 'string' ? item : item?.label || index}>
              <MetaChip item={item} />
            </li>
          ))}
        </ul>
      ) : null}
      {footer ? <div className="mt-auto border-t border-border px-4 py-3 text-sm text-muted-foreground">{footer}</div> : null}
    </Comp>
  )
}
