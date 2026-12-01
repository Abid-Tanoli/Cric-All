/**
 * PWA update flow shared by the User and Admin apps.
 *
 * Why this exists: with `registerType: 'prompt'`, vite-plugin-pwa's own
 * `registerSW()` arms a `controlling` listener that calls
 * `window.location.reload()` as soon as a new worker takes control. When one
 * tab (or the installed app) activates the update, EVERY other open tab reloads
 * on the spot, including a scorer in the middle of an over. Passing
 * `onNeedReload` replaces that forced reload with this flow:
 *
 *  - A new worker installs in the background and waits.
 *  - The app shows a small "A new version is ready" banner (never on the first
 *    install, never while an update hold is active or a field is being edited).
 *  - Only the user's Update click posts SKIP_WAITING, waits for the new worker
 *    to take control and reloads ONCE (guarded against reload loops).
 *  - If another tab activated the update, this tab is told, not reloaded.
 *
 * Framework free so the state logic can be unit tested in jsdom.
 */

export const UPDATE_CHECK_INTERVAL_MS = 45 * 60 * 1000
export const UPDATE_CHECK_THROTTLE_MS = 60 * 1000
export const LATER_SNOOZE_MS = 30 * 60 * 1000
export const RELOAD_GUARD_MS = 15 * 1000
export const CONTROLLER_WAIT_MS = 5 * 1000
const RELOAD_KEY = 'cricall:pwa-reloaded-at'

// ---------------------------------------------------------------- store

const state = {
  waiting: false, // a new build is ready (waiting worker, or already active in another tab)
  snoozedAt: 0, // "Later" timestamp
  updating: false, // Update clicked, waiting for the new worker
  holds: 0, // screens that must not be interrupted (live scoring, unsaved forms)
  editing: false, // focus is inside a text field / select
}
const listeners = new Set()
let snapshot = { ...state }

function emit() {
  snapshot = { ...state }
  listeners.forEach((listener) => listener())
}

export function subscribePwaUpdate(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getPwaUpdateState() {
  return snapshot
}

/** Pure: should the banner be visible for this state at time `now`? */
export function shouldShowUpdatePrompt(s, now = Date.now()) {
  if (!s.waiting || s.updating) return false
  if (s.holds > 0 || s.editing) return false
  if (s.snoozedAt && now - s.snoozedAt < LATER_SNOOZE_MS) return false
  return true
}

/**
 * Keep the banner away while a screen must not be interrupted. Returns a
 * release function; the banner can appear again once every hold is released
 * (for example when the scorer leaves the scoring screen).
 */
export function holdPwaUpdate() {
  state.holds += 1
  emit()
  let released = false
  return () => {
    if (released) return
    released = true
    state.holds = Math.max(0, state.holds - 1)
    emit()
  }
}

export function snoozePwaUpdate(now = Date.now()) {
  state.snoozedAt = now
  emit()
}

/** Re-evaluate time based rules (snooze expiry) without changing state. */
export function refreshPwaUpdatePrompt() {
  emit()
}

export function isEditableElement(el) {
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'textarea' || tag === 'select') return true
  if (el.isContentEditable) return true
  if (tag !== 'input') return false
  const type = String(el.type || 'text').toLowerCase()
  return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden'].includes(type)
}

// ---------------------------------------------------------- reload guard

/** Pure: may we reload now, given the last guarded reload timestamp? */
export function canReloadAt(lastReloadAt, now) {
  const last = Number(lastReloadAt) || 0
  return !last || now - last > RELOAD_GUARD_MS || now < last
}

let memoryReloadAt = 0

function readReloadAt(storage) {
  try {
    return Number(storage?.getItem(RELOAD_KEY)) || memoryReloadAt
  } catch {
    return memoryReloadAt
  }
}

function writeReloadAt(storage, now) {
  memoryReloadAt = now
  try {
    storage?.setItem(RELOAD_KEY, String(now))
  } catch {
    /* Private mode: the in-memory guard still prevents a loop in this page. */
  }
}

// ------------------------------------------------------------- controller

let controller = null

/**
 * Register the service worker. `registerSW` is the app's own
 * `virtual:pwa-register` export (kept out of Shared so tests never import it).
 */
export function setupPwaUpdates(registerSW, options = {}) {
  const win = options.win || (typeof window !== 'undefined' ? window : undefined)
  if (!win || !win.navigator || !('serviceWorker' in win.navigator)) return null
  const doc = win.document
  const now = options.now || (() => Date.now())
  const storage = (() => {
    try {
      return options.storage || win.sessionStorage
    } catch {
      return null
    }
  })()

  let registration = null
  let lastCheck = 0
  let fallbackTimer = null

  const reloadOnce = () => {
    const t = now()
    if (!canReloadAt(readReloadAt(storage), t)) return false
    writeReloadAt(storage, t)
    win.location.reload()
    return true
  }

  const check = (force = false) => {
    if (!registration?.update) return
    const t = now()
    if (!force && t - lastCheck < UPDATE_CHECK_THROTTLE_MS) return
    lastCheck = t
    try {
      Promise.resolve(registration.update()).catch(() => {})
    } catch {
      /* A failed update check is never fatal. */
    }
  }

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      // First install: no worker controlled this page yet, nothing to update from.
      if (!win.navigator.serviceWorker.controller) return
      state.waiting = true
      emit()
    },
    onNeedReload() {
      // The new worker now controls this page.
      if (state.updating) {
        reloadOnce()
        return
      }
      // Another tab activated it: tell this one, never reload it by surprise.
      state.waiting = true
      emit()
    },
    onOfflineReady() {},
    onRegisteredSW(_swUrl, swRegistration) {
      registration = swRegistration || null
      if (!registration) return
      // An installed app can stay open for days: check when the user comes back
      // and on a slow timer, not only on a cold start.
      win.addEventListener('focus', () => check())
      doc?.addEventListener('visibilitychange', () => {
        if (doc.visibilityState === 'visible') {
          check()
          refreshPwaUpdatePrompt()
        }
      })
      win.setInterval(() => check(true), options.intervalMs || UPDATE_CHECK_INTERVAL_MS)
    },
    onRegisterError() {
      /* Registration failure must not break the app. */
    },
  })

  // Do not pop the banner under someone who is typing.
  doc?.addEventListener('focusin', (event) => {
    const editing = isEditableElement(event.target)
    if (editing !== state.editing) {
      state.editing = editing
      emit()
    }
  })
  doc?.addEventListener('focusout', () => {
    // focusin on the next field (if any) fires right after; defer the check.
    win.setTimeout(() => {
      const editing = isEditableElement(doc.activeElement)
      if (editing !== state.editing) {
        state.editing = editing
        emit()
      }
    }, 0)
  })

  controller = {
    apply() {
      if (state.updating) return
      state.updating = true
      emit()
      if (registration?.waiting && typeof updateSW === 'function') {
        // Posts SKIP_WAITING; onNeedReload fires on controllerchange.
        Promise.resolve(updateSW(true)).catch(() => {})
        // Safety net if controllerchange never arrives.
        fallbackTimer = win.setTimeout(reloadOnce, CONTROLLER_WAIT_MS)
      } else {
        // Already active (another tab updated) or no worker: a plain reload.
        reloadOnce()
      }
    },
    check,
    _clear() {
      if (fallbackTimer) win.clearTimeout(fallbackTimer)
    },
  }
  return controller
}

/** Called by the Update button only. */
export function applyPwaUpdate() {
  if (controller) return controller.apply()
  return undefined
}

/** Test helper: reset the module state between tests. */
export function __resetPwaUpdateForTests(partial = {}) {
  controller?._clear?.()
  controller = null
  memoryReloadAt = 0
  Object.assign(state, { waiting: false, snoozedAt: 0, updating: false, holds: 0, editing: false }, partial)
  emit()
}
