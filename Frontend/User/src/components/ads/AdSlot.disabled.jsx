/**
 * Build-time replacement for AdSlot when neither VITE_ADS_ENABLED nor
 * VITE_ADS_PREVIEW is "true". Vite aliases AdSlot to this module so no AdSense
 * code or script URL ends up in the production bundle while ads are off (the
 * default). It must export the same names as AdSlot.jsx.
 */
export default function AdSlot() {
  return null
}

export function ListAd() {
  return null
}
