import React from 'react'
import { Slot } from 'radix-ui'
import { cva } from 'class-variance-authority'
import { cn, focusRing } from './utils'

export const buttonVariants = cva(
  `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-ui font-semibold transition-colors disabled:pointer-events-none disabled:bg-disabled disabled:text-disabled-foreground [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 ${focusRing}`,
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-card text-foreground hover:bg-border/60',
        secondary: 'bg-border text-foreground hover:bg-border/70',
        ghost: 'text-foreground hover:bg-border/60',
        link: 'text-link underline-offset-4 hover:underline',
      },
      size: {
        // 44px minimum on every size: touch target rule for phones.
        default: 'min-h-11 px-4 py-2',
        sm: 'min-h-11 px-3',
        lg: 'min-h-14 px-6',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export const Button = React.forwardRef(function Button(
  { className, variant, size, asChild = false, type, ...props },
  ref,
) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      ref={ref}
      data-slot="button"
      data-size={size || 'default'}
      type={asChild ? type : type || 'button'}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
})
