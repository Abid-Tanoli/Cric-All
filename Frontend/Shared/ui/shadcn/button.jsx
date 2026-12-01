import React from 'react'
import { Slot } from 'radix-ui'
import { cva } from 'class-variance-authority'
import { cn, focusRing } from './utils'

export const buttonVariants = cva(
  `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-ui font-semibold transition-colors disabled:pointer-events-none disabled:bg-ui-disabled disabled:text-ui-on-disabled [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 ${focusRing}`,
  {
    variants: {
      variant: {
        default: 'bg-ui-primary text-ui-on-primary hover:bg-ui-primary/90',
        destructive: 'bg-ui-danger text-ui-on-danger hover:bg-ui-danger/90',
        outline: 'border border-ui-border bg-ui-surface text-ui-text hover:bg-ui-divider/60',
        secondary: 'bg-ui-divider text-ui-text hover:bg-ui-divider/70',
        ghost: 'text-ui-text hover:bg-ui-divider/60',
        link: 'text-ui-primary underline-offset-4 hover:underline',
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
