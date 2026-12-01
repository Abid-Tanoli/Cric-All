import React, { useCallback, useState } from 'react'
import { Dialog as DialogPrimitive, DropdownMenu as MenuPrimitive } from 'radix-ui'
import { cva } from 'class-variance-authority'
import { cn, focusRing } from './utils'
import { useCloseOnBack } from '../../navigation/backNavigation'

const CloseIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" {...props}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)

/** Root with phone Back support: Back closes the dialog/sheet instead of the page. */
function useOverlayState({ open: openProp, defaultOpen = false, onOpenChange, closeOnBack = true }) {
  const [inner, setInner] = useState(defaultOpen)
  const controlled = openProp !== undefined
  const open = controlled ? openProp : inner
  const setOpen = useCallback(
    (value) => {
      if (!controlled) setInner(value)
      onOpenChange?.(value)
    },
    [controlled, onOpenChange],
  )
  useCloseOnBack(closeOnBack && open, () => setOpen(false))
  return [open, setOpen]
}

export function Dialog({ open, defaultOpen, onOpenChange, closeOnBack, ...props }) {
  const [isOpen, setOpen] = useOverlayState({ open, defaultOpen, onOpenChange, closeOnBack })
  return <DialogPrimitive.Root data-slot="dialog" open={isOpen} onOpenChange={setOpen} {...props} />
}

export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

function Overlay({ className, ...props }) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn('fixed inset-0 z-[115] bg-ui-overlay', className)}
      {...props}
    />
  )
}

function CloseButton() {
  return (
    <DialogPrimitive.Close
      className={`absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-md text-ui-muted hover:text-ui-text ${focusRing}`}
    >
      <CloseIcon className="size-5" />
      <span className="sr-only">Close</span>
    </DialogPrimitive.Close>
  )
}

export function DialogContent({ className, children, showClose = true, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <Overlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          // Bottom sheet on phones, centred dialog from 640px.
          'fixed inset-x-0 bottom-0 z-[116] flex max-h-[90dvh] flex-col gap-4 overflow-y-auto rounded-t-2xl border border-ui-divider bg-ui-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] text-ui-text shadow-xl outline-none',
          'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-ui',
          className,
        )}
        {...props}
      >
        {children}
        {showClose ? <CloseButton /> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export function DialogHeader({ className, ...props }) {
  return <div data-slot="dialog-header" className={cn('flex flex-col gap-1 pr-10', className)} {...props} />
}
export function DialogFooter({ className, ...props }) {
  return <div data-slot="dialog-footer" className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} {...props} />
}
export function DialogTitle({ className, ...props }) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn('font-bold leading-tight', className)} {...props} />
}
export function DialogDescription({ className, ...props }) {
  return <DialogPrimitive.Description data-slot="dialog-description" className={cn('text-ui-muted', className)} {...props} />
}

// ---- Sheet (side/bottom panel built on the same Dialog primitive)
export const Sheet = Dialog
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close

const sheetVariants = cva(
  'fixed z-[116] flex flex-col gap-4 overflow-y-auto border-ui-divider bg-ui-surface p-5 text-ui-text shadow-xl outline-none',
  {
    variants: {
      side: {
        right: 'inset-y-0 right-0 h-full w-[85vw] max-w-sm border-l',
        left: 'inset-y-0 left-0 h-full w-[85vw] max-w-sm border-r',
        bottom: 'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-2xl border-t pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]',
        top: 'inset-x-0 top-0 max-h-[90dvh] border-b',
      },
    },
    defaultVariants: { side: 'right' },
  },
)

export function SheetContent({ className, side, children, showClose = true, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <Overlay />
      <DialogPrimitive.Content data-slot="sheet-content" className={cn(sheetVariants({ side }), className)} {...props}>
        {children}
        {showClose ? <CloseButton /> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
export const SheetHeader = DialogHeader
export const SheetFooter = DialogFooter
export function SheetTitle({ className, ...props }) {
  return <DialogPrimitive.Title data-slot="sheet-title" className={cn('font-bold leading-tight', className)} {...props} />
}
export const SheetDescription = DialogDescription

// ---- DropdownMenu
export function DropdownMenu({ open, defaultOpen, onOpenChange, closeOnBack, ...props }) {
  const [isOpen, setOpen] = useOverlayState({ open, defaultOpen, onOpenChange, closeOnBack })
  return <MenuPrimitive.Root data-slot="dropdown-menu" open={isOpen} onOpenChange={setOpen} {...props} />
}
export const DropdownMenuTrigger = MenuPrimitive.Trigger
export const DropdownMenuGroup = MenuPrimitive.Group

export function DropdownMenuContent({ className, sideOffset = 6, ...props }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn('z-[120] min-w-[10rem] overflow-hidden rounded-ui border border-ui-divider bg-ui-surface p-1 text-ui-text shadow-lg', className)}
        {...props}
      />
    </MenuPrimitive.Portal>
  )
}

export function DropdownMenuItem({ className, variant = 'default', ...props }) {
  return (
    <MenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        'relative flex min-h-11 cursor-default select-none items-center gap-2 rounded-md px-3 py-2 outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-ui-divider data-[disabled]:opacity-50',
        variant === 'destructive' && 'text-ui-danger',
        className,
      )}
      {...props}
    />
  )
}
export function DropdownMenuLabel({ className, ...props }) {
  return <MenuPrimitive.Label className={cn('px-3 py-1.5 text-sm font-semibold text-ui-muted', className)} {...props} />
}
export function DropdownMenuSeparator({ className, ...props }) {
  return <MenuPrimitive.Separator className={cn('-mx-1 my-1 h-px bg-ui-divider', className)} {...props} />
}
