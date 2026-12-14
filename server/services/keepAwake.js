/**
 * Keeps the site awake on Render's free plan.
 *
 * A free service sleeps after 15 minutes without inbound requests. While it
 * sleeps, Render answers /robots.txt itself with "Disallow: /" (documented at
 * https://render.com/docs/free), so Google is told not to crawl any page, and
 * the next visitor waits about a minute. One request to our own public
 * address every 5 minutes counts as inbound traffic and prevents both.
 *
 * - Runs only on Render (RENDER_EXTERNAL_URL is set there), never in
 *   development or tests. KEEP_AWAKE=false turns it off; do that after moving
 *   to a paid plan, which never sleeps.
 * - It can't wake a service that is already asleep; .github/workflows/
 *   keep-awake.yml pings from outside as the backup for that.
 * - The free plan allows 750 hours a month per workspace. One service awake
 *   all month uses up to 744, so a second always-on free service in the same
 *   workspace would run out and Render would suspend both.
 */
export const PING_INTERVAL_MS = 5 * 60 * 1000;
const PING_TIMEOUT_MS = 30 * 1000;

/** The address to ping, or null when this isn't a server that should. */
export const keepAwakeUrl = (env = process.env) => {
  if (env.NODE_ENV !== "production" || env.KEEP_AWAKE === "false" || !env.RENDER_EXTERNAL_URL) return null;
  // A real app route: Render answers /robots.txt itself without waking us.
  return `${env.RENDER_EXTERNAL_URL.replace(/\/+$/, "")}/api/health`;
};

/** Starts the pings; returns a function that stops them (or null if not needed). */
export const startKeepAwake = ({ env = process.env, fetchImpl = fetch, intervalMs = PING_INTERVAL_MS } = {}) => {
  const url = keepAwakeUrl(env);
  if (!url) return null;

  const ping = async () => {
    try {
      const response = await fetchImpl(url, {
        headers: { "User-Agent": "keep-awake" },
        signal: AbortSignal.timeout(PING_TIMEOUT_MS),
      });
      // Read the body so the connection is released.
      await response.arrayBuffer();
      if (!response.ok) console.warn(`[keep-awake] ping answered ${response.status}`);
    } catch (error) {
      // One missed ping is harmless: the next still comes 10 minutes after
      // the last good one, inside the 15. The outside job covers longer gaps.
      console.warn(`[keep-awake] ping failed: ${error.message}`);
    }
  };

  const timer = setInterval(ping, intervalMs);
  timer.unref?.();
  console.log("[keep-awake] on: pinging this service every 5 minutes");
  return () => clearInterval(timer);
};
