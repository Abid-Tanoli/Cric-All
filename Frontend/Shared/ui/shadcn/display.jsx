import React from 'react'
import { Tabs as TabsPrimitive } from 'radix-ui'
import { cva } from 'class-variance-authority'
import { cn, focusRing } from './utils'

// ---- Badge
export const badgeVariants = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-semibold', {
  variants: {
    variant: {
      default: 'border-transparent bg-ui-primary text-ui-on-primary',
      secondary: 'border-transparent bg-ui-divider text-ui-text',
      success: 'border-transparent bg-ui-success text-ui-on-success',
      destructive: 'border-transparent bg-ui-danger text-ui-on-danger',
      outline: 'border-ui-border text-ui-text',
    },
  },
  defaultVariants: { variant: 'default' },
})

export function Badge({ className, variant, ...props }) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

// ---- Skeleton
export function Skeleton({ className, ...props }) {
  return <div data-slot="skeleton" aria-hidden="true" className={cn('animate-pulse rounded-ui bg-ui-divider', className)} {...props} />
}

// ---- Tabs
export function Tabs({ className, ...props }) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn('flex flex-col gap-3', className)} {...props} />
}

export function TabsList({ className, ...props }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn('no-scrollbar flex w-full items-center gap-1 overflow-x-auto rounded-ui bg-ui-divider/60 p-1', className)}
      {...props}
    />
  )
}

export function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        `inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md px-3 font-semibold text-ui-muted transition-colors hover:text-ui-text disabled:opacity-50 data-[state=active]:bg-ui-surface data-[state=active]:text-ui-text data-[state=active]:shadow-sm ${focusRing}`,
        className,
      )}
      {...props}
    />
  )
}

export function TabsContent({ className, ...props }) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn('outline-none', className)} {...props} />
}

// ---- Table (scrolls sideways inside its own box on small screens)
export function Table({ className, ...props }) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table data-slot="table" className={cn('w-full caption-bottom border-collapse text-left', className)} {...props} />
    </div>
  )
}
export function TableHeader({ className, ...props }) {
  return <thead data-slot="table-header" className={cn('[&_tr]:border-b [&_tr]:border-ui-divider', className)} {...props} />
}
export function TableBody({ className, ...props }) {
  return <tbody data-slot="table-body" className={cn('[&_tr:last-child]:border-0', className)} {...props} />
}
export function TableRow({ className, ...props }) {
  return <tr data-slot="table-row" className={cn('border-b border-ui-divider transition-colors hover:bg-ui-divider/40', className)} {...props} />
}
export function TableHead({ className, ...props }) {
  return <th data-slot="table-head" className={cn('h-10 whitespace-nowrap px-2 font-semibold text-ui-muted', className)} {...props} />
}
export function TableCell({ className, ...props }) {
  return <td data-slot="table-cell" className={cn('whitespace-nowrap px-2 py-2 align-middle', className)} {...props} />
}
export function TableCaption({ className, ...props }) {
  return <caption data-slot="table-caption" className={cn('mt-3 text-ui-muted', className)} {...props} />
}
