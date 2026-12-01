import React from 'react'
import { Toaster as Sonner, toast } from 'sonner'

/** Sonner toasts themed with the shared tokens. Mount once per app. */
export function Toaster(props) {
  return (
    <Sonner
      position="top-center"
      closeButton
      toastOptions={{
        style: {
          background: 'var(--ui-surface)',
          color: 'var(--ui-text)',
          border: '1px solid var(--ui-divider)',
          borderRadius: 'var(--ui-radius)',
          fontSize: 'var(--ui-font-size-body)',
        },
      }}
      {...props}
    />
  )
}

export { toast }
