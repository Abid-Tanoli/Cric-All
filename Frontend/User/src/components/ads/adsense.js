/**
 * Minimal Google AdSense loader.
 *
 * Nothing is loaded unless VITE_ADS_ENABLED === 'true' and a valid client id is
 * configured. AdSlot asks for the script only when its first unit comes near
 * the screen, and then after window load, during idle time, so it never blocks
 * the first paint. It is injected once per page.
 */
const SCRIPT_ID = 'cricall-adsense-loader'
const SCRIPT_SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'

let loadPromise = null
let loadFailed = false
// One push per <ins> element, even if React StrictMode runs effects twice. A
// new page mounts new elements, so each page view asks for its own ads.
let pushedSlots = new WeakSet()

export function getClientId() {
  return (import.meta.env.VITE_ADSENSE_CLIENT || '').trim()
}

export function isAdsEnabled() {
  return (
    import.meta.env.VITE_ADS_ENABLED === 'true' &&
    /^ca-pub-\d+$/.test(getClientId())
  )
}

/**
 * Local layout check (VITE_ADS_PREVIEW=true): every allowed unit draws its
 * reserved box with the zone and size, and no Google script is loaded. Real ads
 * win when both are on.
 */
export function isAdPreview() {
  return import.meta.env.VITE_ADS_PREVIEW === 'true' && !isAdsEnabled()
}

export function isAdTestMode() {
  return import.meta.env.VITE_ADSENSE_TEST === 'true'
}

/**
 * @returns {Promise<boolean>} true when the Google loader is available, false
 * when it was blocked (ad blocker/offline). Never rejects and never logs.
 */
export function loadAdsense() {
  if (loadFailed) return Promise.resolve(false)
  if (window.adsbygoogle && document.getElementById(SCRIPT_ID)) {
    return Promise.resolve(true)
  }
  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve) => {
    const schedule = () => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => injectScript(resolve), { timeout: 2000 })
      } else {
        window.setTimeout(() => injectScript(resolve), 0)
      }
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
  })
  return loadPromise
}

function injectScript(resolve) {
  if (document.getElementById(SCRIPT_ID)) {
    resolve(Boolean(window.adsbygoogle))
    return
  }
  const script = document.createElement('script')
  script.id = SCRIPT_ID
  script.async = true
  script.crossOrigin = 'anonymous'
  script.src = `${SCRIPT_SRC}?client=${encodeURIComponent(getClientId())}`
  script.onload = () => resolve(true)
  script.onerror = () => {
    // Ad blocker or network failure: recover quietly, no console error.
    loadFailed = true
    loadPromise = null
    resolve(false)
  }
  document.head.appendChild(script)
}

/**
 * Ask AdSense to fill one <ins> element, once.
 * @param {Element} ins
 * @returns {boolean} false when this element was already pushed.
 */
export function pushSlot(ins) {
  if (!ins || pushedSlots.has(ins)) return false
  pushedSlots.add(ins)
  try {
    ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    return true
  } catch {
    // A broken/stale adsbygoogle array must never crash the page.
    return false
  }
}

/** Test helper: forget loader/push state between cases. */
export function resetAdsenseForTests() {
  pushedSlots = new WeakSet()
  loadPromise = null
  loadFailed = false
  document.getElementById(SCRIPT_ID)?.remove()
  delete window.adsbygoogle
}
