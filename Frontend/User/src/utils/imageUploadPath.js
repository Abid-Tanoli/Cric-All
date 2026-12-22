// The local `/uploads/...` path in an image upload answer (an absolute URL on
// the API host is cut down to its path). Anything else gives "", so a form
// never keeps an off-site address.
export function imageUploadPath(data) {
  const raw = String(data?.url || "");
  if (raw.startsWith("/uploads/")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.pathname.startsWith("/uploads/")) return parsed.pathname;
  } catch {
    /* not a URL */
  }
  return "";
}
