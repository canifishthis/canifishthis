// T1650 (owner 2026-12-22: "can we make the feed work emails more obvious when I need to act to avoid email fatigue"):
// DOES THIS EVENT NEED THE OWNER? One answer, read by the subject tag (ACTION / FYI), the order of an email and the
// outbox (news that needs nothing waits for one email a week).
//
// NOTHING IS HIDDEN: an event is "act" unless the code that made it said `need: "fyi"` (or `fine`), or it is a feed's
// trouble that ended by itself before the email went out. A kind nobody thought about is therefore "act".
import type { FeedEvent } from "./events";

export type Need = "act" | "fyi";

/** a feed's trouble younger than this waits for the next run before it is told: most of them end by themselves */
export const SETTLE_MS = 2 * 3600_000;

/** the feed a health event is about: its state change (`data.job`) or one of its sources down (the key names it) */
export const feedOf = (e: FeedEvent): string | null =>
  e.kind !== "health" ? null : (e.data?.job as string | undefined) ?? /^source-down:([a-z]+):/.exec(e.key)?.[1] ?? null;

/** Did this feed's trouble end by itself: a later "ok" for the same feed is in `all`. (A feed is "ok" only when no
 *  source is held, so it ends a source-down line too.) */
export function endedByItself(e: FeedEvent, all: readonly FeedEvent[]): boolean {
  const job = feedOf(e);
  return !!job && !e.fine && all.some((x) => x.fine && feedOf(x) === job && Date.parse(x.at) > Date.parse(e.at));
}

/** `all`: the events told together with it (a recovery among them settles its feed's trouble) */
export const needOf = (e: FeedEvent, all: readonly FeedEvent[] = []): Need =>
  e.fine || e.need === "fyi" || endedByItself(e, all) ? "fyi" : "act";

/** Too young to call: a feed's trouble that has not ended and began less than SETTLE_MS ago. It stays in the queue. */
export const settling = (e: FeedEvent, all: readonly FeedEvent[], now: Date): boolean =>
  !!feedOf(e) && needOf(e, all) === "act" && now.getTime() - Date.parse(e.at) < SETTLE_MS;
