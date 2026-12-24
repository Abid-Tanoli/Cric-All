import net from "node:net";

// key -> { hits: the times of the requests let through, windowMs }
const store = new Map();

/**
 * The visitor's address as the limits count it. `req.ip` is the visitor, not
 * the proxy, once TRUST_PROXY is set (config/trustProxy.js). An IPv6 address
 * counts by its /64 network: one home or phone gets that many addresses and can
 * switch between them freely.
 */
export function clientAddress(req) {
  const ip = String(req?.ip || req?.connection?.remoteAddress || "unknown").replace(/^::ffff:(?=\d+\.)/i, "");
  if (!net.isIPv6(ip)) return ip;
  const [head, tail] = ip.toLowerCase().split("%")[0].split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const last = tail ? tail.split(":") : [];
    while (groups.length + last.length < 8) groups.push("0");
    groups.push(...last);
  }
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

function requestKey(req) {
  const actor = req.user?._id || req.user?.id || clientAddress(req);
  const matchId = req.params?.matchId || req.params?.id || "global";
  // Include the mount path: `req.route.path` is router-relative, so
  // /api/auth/login and /api/admin/login both read "/login" — without the
  // baseUrl they share one bucket despite configuring separate budgets
  // (25/5min user vs 20/5min admin), letting ordinary user traffic exhaust
  // the admin login allowance.
  const route = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path || req.originalUrl || "unknown";
  return `${actor}:${matchId}:${req.method}:${route}`;
}

const recentHits = (key, windowMs, now) => (store.get(key)?.hits || []).filter((t) => t > now - windowMs);

const decide = (hits, { windowMs, max }, now) =>
  hits.length < max
    ? { allowed: true, retryAfterMs: 0 }
    : { allowed: false, retryAfterMs: Math.max(0, (hits[hits.length - max] ?? now) + windowMs - now) };

/** Read-only view of a bucket (used before consuming a verification slot). */
export function peekRateLimit(key, { windowMs = 1000, max = 5 } = {}, now = Date.now()) {
  return decide(recentHits(key, windowMs, now), { windowMs, max }, now);
}

/**
 * Sliding-window check shared by the Express middleware and the one-off
 * checks used when a code is issued from inside a controller (signup). A
 * refused request is not counted, so the wait is what Retry-After says even for
 * someone who keeps trying.
 */
export function checkRateLimit(key, { windowMs = 1000, max = 5 } = {}, now = Date.now()) {
  const hits = recentHits(key, windowMs, now);
  const result = decide(hits, { windowMs, max }, now);
  if (result.allowed) hits.push(now);
  store.set(key, { hits, windowMs });
  return result;
}

export default function rateLimiter({ windowMs = 1000, max = 5, keyBuilder = requestKey } = {}) {
  return (req, res, next) => {
    const result = checkRateLimit(keyBuilder(req), { windowMs, max });
    if (!result.allowed) {
      res.set("Retry-After", String(Math.max(1, Math.ceil(result.retryAfterMs / 1000))));
      return res.status(429).json({
        message: `Too many requests. Max ${max} per ${windowMs / 1000}s. Try again shortly.`,
      });
    }
    next();
  };
}

/** Test seam: bucket state is process-local, so wipe it between suites. */
export function resetRateLimiterForTests() {
  store.clear();
}

// Every minute, drop the buckets whose own window has passed.
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, { windowMs }] of store) {
    if (recentHits(key, windowMs, now).length === 0) store.delete(key);
  }
}, 60000);
cleanupTimer.unref?.();
