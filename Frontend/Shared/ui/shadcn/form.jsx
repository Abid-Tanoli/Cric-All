import React from 'react'
import { Label as LabelPrimitive, Select as SelectPrimitive } from 'radix-ui'
import { cn, focusRing } from './utils'

const fieldBase = `w-full min-w-0 rounded-ui border border-input bg-card px-3 text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground aria-invalid:border-destructive ${focusRing}`

export const Input = React.forwardRef(function Input({ className, type = 'text', ...props }, ref) {
  return <input ref={ref} type={type} data-slot="input" className={cn(fieldBase, 'min-h-11 py-2', className)} {...props} />
})

export const Textarea = React.forwardRef(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} data-slot="textarea" className={cn(fieldBase, 'min-h-24 py-2', className)} {...props} />
})

// Slate-500 chevron: readable on the light and the dark surface.
const NATIVE_CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

/**
 * A native <select> with the field look. Phones get their own picker, and the
 * element still fires ordinary change events, so long forms can use it where
 * the Radix Select (a listbox popover) would be heavier.
 */
export const NativeSelect = React.forwardRef(function NativeSelect({ className, style, ...props }, ref) {
  return (
    <select
      ref={ref}
      data-slot="native-select"
      className={cn(fieldBase, 'min-h-11 cursor-pointer appearance-none bg-no-repeat py-2 pr-9', className)}
      style={{ backgroundImage: NATIVE_CHEVRON, backgroundPosition: 'right 0.75rem center', backgroundSize: '1rem', ...style }}
      {...props}
    />
  )
})

export function Label({ className, ...props }) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn('flex items-center gap-2 font-semibold text-foreground peer-disabled:opacity-60', className)}
      {...props}
    />
  )
}

/** Short Urdu helper line under a form field (English UI, Urdu helper only). */
export function UrduHint({ className, ...props }) {
  return <p lang="ur" dir="rtl" className={cn('text-sm leading-relaxed text-muted-foreground', className)} {...props} />
}

const Chevron = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" {...props}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)
const Check = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" {...props}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
)

export const Select = SelectPrimitive.Root
export const SelectGroup = SelectPrimitive.Group
export const SelectValue = SelectPrimitive.Value

export const SelectTrigger = React.forwardRef(function SelectTrigger({ className, children, ...props }, ref) {
  return (
    <SelectPrimitive.Trigger
      ref={ref}
      data-slot="select-trigger"
      className={cn(fieldBase, 'flex min-h-11 items-center justify-between gap-2 py-2 data-[placeholder]:text-muted-foreground', className)}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <Chevron className="size-4 opacity-70" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
})

export function SelectContent({ className, children, position = 'popper', ...props }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position={position}
        className={cn(
          'relative z-[120] max-h-[min(24rem,var(--radix-select-content-available-height))] min-w-[8rem] overflow-y-auto rounded-ui border border-border bg-card text-foreground shadow-lg',
          position === 'popper' && 'w-[var(--radix-select-trigger-width)] translate-y-1',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

export function SelectItem({ className, children, ...props }) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        'relative flex min-h-11 w-full cursor-default select-none items-center rounded-md py-2 pl-3 pr-8 outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-border data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <span className="absolute right-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="size-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
    </SelectPrimitive.Item>
  )
}
