import { resolveBackFallback } from '@shared/navigation/backNavigation'

/** Back targets for Admin inner pages when there is no in-app history. */
export const ADMIN_BACK_RULES = [
  { match: /^\/admin\/teams\/([^/]+)\/edit$/, fallback: (m) => `/admin/teams/${m[1]}` },
  { match: /^\/admin\/tournaments\/[^/]+\/content$/, fallback: '/admin/tournaments' },
  { match: /^\/admin\/series\/[^/]+/, fallback: '/admin/tournaments' },
  { match: /^\/admin\/score\/.+/, fallback: '/admin/score' },
  { match: /^\/admin\/users\/verification$/, fallback: '/admin' },
  // Generic: /admin/<section>/<anything> goes back to /admin/<section>.
  { match: /^\/admin\/([^/]+)\/.+/, fallback: (m) => `/admin/${m[1]}` },
]

export function getAdminBackFallback(pathname, search = '') {
  return resolveBackFallback(pathname, search, ADMIN_BACK_RULES)
}
