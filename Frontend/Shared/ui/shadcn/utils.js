import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge class names; later Tailwind classes win over earlier ones. */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

/** Focus ring used by every interactive primitive (keyboard only). */
export const focusRing =
  'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'
