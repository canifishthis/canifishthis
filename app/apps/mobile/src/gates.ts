/**
 * (T1465) THE TWO VERSION GATES, the same on every platform. A web tab can run old code against newer data (a tab left
 * open across a site deploy, or data released before the site), so the web is gated like a phone: the feed gate and the
 * boot both carry the app's version. Pulled out of App.tsx so a test reads what they return.
 */
import { createFeedGate, type AppVersion, type FeedGate } from "@app/core";

/** The gate every feed reader and the update service share: an index stamped for a newer app is refused. */
export function appFeedGate(app: AppVersion): FeedGate {
  return createFeedGate(app);
}

/** The release boot's version options: `appVersion` always; a phone's requests also name the app (`fetch`). */
export function bootGate(app: AppVersion, phoneFetch: typeof fetch | null): { appVersion: AppVersion; fetch?: typeof fetch } {
  return phoneFetch ? { fetch: phoneFetch, appVersion: app } : { appVersion: app };
}
