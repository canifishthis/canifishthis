// T1650 (owner 2026-12-22: "can we make the feed work emails more obvious when I need to act to avoid email fatigue"):
// DOES THIS EVENT NEED THE OWNER? One answer, read by the subject tag (ACTION / FYI), the order of an email and the
// outbox (news that needs nothing waits for one email a week).
//
// NOTHING IS HIDDEN: an event is "act" unless the code that made it said `need: "fyi"` (or `fine`), or it is a feed's
// trouble that ended by itself soon (SHORT_MS). A kind nobody thought about is therefore "act".
import type { FeedEvent } from "./events";

export type Need = "act" | "fyi";

/** a feed's trouble that ended by itself within this is news; one that lasted longer is his to look at, over or not */
export const SHORT_MS = 3 * 3600_000;

/** the feed a health event is about: its state change (`data.job`) or one of its sources down (the key names it) */
export const feedOf = (e: FeedEvent): string | null =>
  e.kind !== "health" ? null : (e.data?.job as string | undefined) ?? /^source-down:([a-z]+):/.exec(e.key)?.[1] ?? null;

/** How long this feed's trouble lasted: to the first later "ok" of the same feed in `all`; null while it has not ended.
 *  (A feed is "ok" only when no source is held, so its "ok" ends a source-down line too.) */
export function lastedMs(e: FeedEvent, all: readonly FeedEvent[]): number | null {
  const job = feedOf(e);
  if (!job || e.fine) return null;
  const ends = all.filter((x) => x.fine && feedOf(x) === job).map((x) => Date.parse(x.at) - Date.parse(e.at)).filter((ms) => ms > 0);
  return ends.length ? Math.min(...ends) : null;
}

/** `all`: the events told together with it (a recovery among them ends its feed's trouble) */
export function needOf(e: FeedEvent, all: readonly FeedEvent[] = []): Need {
  if (e.fine || e.need === "fyi") return "fyi";
  const ms = lastedMs(e, all);
  return ms !== null && ms <= SHORT_MS ? "fyi" : "act";
}
