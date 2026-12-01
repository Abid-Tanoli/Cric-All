/* global __APP_VERSION__ */

/**
 * Build label injected by each app's vite.config.js (`define.__APP_VERSION__`):
 * APP_VERSION from the build environment when set, otherwise the UTC build time.
 */
export function getAppVersion() {
  return typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__ ? String(__APP_VERSION__) : 'dev'
}

/** Value for vite.config.js `define`. Node only (reads process.env). */
export function appVersionDefine() {
  const fromEnv = process.env.APP_VERSION && String(process.env.APP_VERSION).trim()
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '.')
  return JSON.stringify(fromEnv || stamp)
}
