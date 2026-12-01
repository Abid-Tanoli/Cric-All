import React from 'react'
import { cn } from './utils'

export function Card({ className, ...props }) {
  return (
    <div
      data-slot="card"
      className={cn('flex flex-col gap-4 rounded-ui border border-ui-divider bg-ui-surface p-4 text-ui-text shadow-sm sm:p-5', className)}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }) {
  return <div data-slot="card-header" className={cn('flex flex-col gap-1', className)} {...props} />
}

export function CardTitle({ className, as: Tag = 'h3', ...props }) {
  return <Tag data-slot="card-title" className={cn('font-bold leading-tight', className)} {...props} />
}

export function CardDescription({ className, ...props }) {
  return <p data-slot="card-description" className={cn('text-ui-muted', className)} {...props} />
}

export function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn('flex flex-col gap-3', className)} {...props} />
}

export function CardFooter({ className, ...props }) {
  return <div data-slot="card-footer" className={cn('flex flex-wrap items-center gap-2', className)} {...props} />
}
