import React from 'react'
import { cn } from '../shadcn/utils'

const SIZES = {
  sm: 'size-8 text-sm rounded-lg',
  md: 'size-12 text-base rounded-xl',
  lg: 'size-16 text-xl rounded-xl @md:size-20 @md:text-2xl',
}

/** "Baldia Zalmi" -> "BZ", "Sky" -> "S". */
export function initialsOf(name = '') {
  const words = String(name).trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()
}

/**
 * Logo of a team, club, player or tournament, or its initials when there is
 * no logo. The name always sits next to it, so the image is decorative.
 */
export function EntityAvatar({ src, name, size = 'md', className }) {
  const [failed, setFailed] = React.useState(false)
  const box = cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden border border-border font-display font-bold',
    SIZES[size] || SIZES.md,
    className,
  )
  if (src && !failed) {
    return (
      <span data-slot="entity-avatar" className={cn(box, 'bg-card')}>
        <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-contain" onError={() => setFailed(true)} />
      </span>
    )
  }
  return (
    <span data-slot="entity-avatar" aria-hidden="true" className={cn(box, 'bg-muted text-foreground')}>
      {initialsOf(name)}
    </span>
  )
}
