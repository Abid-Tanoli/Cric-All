import log from "../utils/logger.js";

/**
 * Whose X-Forwarded-For header is believed when `req.ip` is worked out.
 *
 * TRUST_PROXY is a comma-separated list of the proxies in front of this server:
 * addresses, CIDR ranges, or Express's names `loopback`, `linklocal` and
 * `uniquelocal` (the private ranges). Blank or "false" believes nobody, so
 * `req.ip` is whoever opened the connection. There is no "believe everyone" on
 * purpose: a caller could then make up an address and get a fresh rate limit
 * with every request.
 */
export function applyTrustProxy(app, value = process.env.TRUST_PROXY) {
  const proxies = String(value ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  if (proxies.length === 0 || proxies[0].toLowerCase() === "false") return;
  try {
    app.set("trust proxy", proxies);
  } catch (error) {
    // A typo must not keep the API down; the limits then count the proxy.
    app.set("trust proxy", false);
    log.error({ reason: error.message }, "TRUST_PROXY is not valid, so no proxy is trusted");
  }
}
