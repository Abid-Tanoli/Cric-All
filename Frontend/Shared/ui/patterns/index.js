/**
 * CricAll page patterns (docs/brand/07-DESIGN-ARCHITECTURE.md §3, §5): the
 * pieces every page is built from, on top of the kit in ../shadcn. A page
 * should not hand-make its own header, stat tile, match row, entity card,
 * status switch or empty state; if a pattern is missing, add it here.
 * Preview them all at /_kit in the User app's dev server.
 */
export { EntityAvatar, initialsOf } from './EntityAvatar'
export { PageHeader, SectionHeader } from './PageHeader'
export { EntityHeader, EntityCard } from './EntityHeader'
export { StatGrid, StatTile } from './StatTile'
export { MatchRow } from './MatchRow'
export { Segmented } from './Segmented'
export { Callout, EmptyState, ErrorState } from './Callout'
export { ResponsiveFilters, useMediaQuery } from './ResponsiveFilters'
export { DetailTabs, DetailLayout } from './DetailTabs'
export { FormPage, FormSection, FormActions } from './FormPage'
export { HelpButton, normalizeWhatsappNumber, whatsappHelpLink } from './HelpButton'
export { HELP_TOPICS } from './helpTopics'
