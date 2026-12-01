import { registerSW } from 'virtual:pwa-register'
import { setupPwaUpdates } from '@shared/pwa/updateFlow'

/**
 * Service worker registration. The update flow (banner, Update/Later, single
 * guarded reload, focus/visibility/interval checks) lives in
 * Frontend/Shared/pwa/updateFlow.js and is shared with the Admin app.
 */
export function setupPwa() {
  setupPwaUpdates(registerSW)
}
