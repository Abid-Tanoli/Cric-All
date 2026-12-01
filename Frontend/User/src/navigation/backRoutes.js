import { resolveBackFallback } from '@shared/navigation/backNavigation'

/**
 * Where Back goes on each inner page when there is no in-app history (a shared
 * link opened in a new tab, an installed-app cold start). Top-level pages (the
 * bottom tabs and header links) match no rule and get no Back button.
 * Order matters: the first matching rule wins.
 */
export const USER_BACK_RULES = [
  // Matches
  { match: /^\/(match|matches|summary)\/[^/]+/, fallback: '/live' },
  { match: /^\/cricket\/match\/[^/]+/, fallback: '/live' },
  // Tournaments / series
  { match: /^\/series\/([^/]+)\/articles\/[^/]+/, fallback: (m) => `/series/${m[1]}` },
  { match: /^\/series\/([^/]+)\/[^/]+/, fallback: (m) => `/series/${m[1]}` },
  { match: /^\/series\/[^/]+/, fallback: '/tournaments' },
  { match: /^\/cricket\/series\/[^/]+/, fallback: '/tournaments' },
  // Teams, clubs, players
  { match: /^\/teams\/leagues\/[^/]+/, fallback: '/teams/leagues' },
  { match: /^\/teams\/[^/]+/, fallback: '/teams' },
  { match: /^\/club\/[^/]+/, fallback: '/teams' },
  { match: /^\/players\/[^/]+/, fallback: '/players' },
  { match: /^\/compare(\/|$)/, fallback: '/players' },
  { match: /^\/my-players$/, fallback: '/dashboard' },
  // International
  { match: /^\/international\/.+/, fallback: '/international' },
  // Organization screens (the dashboard itself is a top-level tab)
  { match: /^\/organization\/new$/, fallback: '/dashboard' },
  { match: /^\/organization\/.+/, fallback: '/organization' },
  {
    // A section inside the dashboard (?s=matches, ?s=teams...) goes back to its home.
    match: /^\/organization$/,
    fallback: (_m, params) => {
      const section = params.get('s')
      if (!section || section === 'home') return null
      const org = params.get('org')
      return org ? `/organization?org=${encodeURIComponent(org)}` : '/organization'
    },
  },
  // Community
  { match: /^\/community\/.+/, fallback: '/community' },
  // Account and auth helpers
  { match: /^\/account$/, fallback: '/' },
  { match: /^\/change-password$/, fallback: '/account' },
  { match: /^\/(forgot-password|reset-password|verify-email|verify-phone)(\/|$)/, fallback: '/login' },
  // Info pages
  { match: /^\/(about|contact|privacy|terms)$/, fallback: '/' },
]

export function getUserBackFallback(pathname, search = '') {
  return resolveBackFallback(pathname, search, USER_BACK_RULES)
}
