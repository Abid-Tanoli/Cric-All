/**
 * Shares a page with the phone's share sheet, or copies its link where there
 * is none. Returns "shared", "cancelled" (the share sheet was closed),
 * "copied" or "none" (no share sheet and no clipboard).
 */
export async function shareLink({ url, title, text } = {}) {
  const shareUrl = url || window.location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: title || document.title, text: text || "", url: shareUrl });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    return "copied";
  } catch {
    return "none";
  }
}
