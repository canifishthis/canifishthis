/**
 * (T1670, owner 2026-12-22: "Should have date be defined one place that propogates through all words in all pages like
 * this") THE DAY A PAGE ANSWERS FOR, SAID ONCE.
 *
 * A page, a sheet and a salmon card answer for ONE day: today, or the day the reader picked. Words about that day never
 * say "today" themselves: they hold the slot `{day}` ("Open {day}", "Here, {day}", "applies {day}"), and the view model
 * is filled once, where it leaves core (`buildRegsPage`, its sheets, `salmonCardLive`), with the one phrase the page's
 * top line uses (`dayPhrase`): "today", or "on Jul 20". So a new line about the page's day cannot name another day.
 *
 * NOT the page's day, and so never the slot: the angler's own fishing day ("Fished elsewhere today?", "stop fishing this
 * river today"), a gauge's latest reading, and a control that goes back to today.
 */
export const DAY_SLOT = "{day}";

/** A view model with every `{day}` in it said as `phrase`. Strings, arrays and plain objects are walked; anything else (a
 *  function, a Map, a Date) is kept as it is. A part with no slot in it is returned as the same object. */
export function sayDay<T>(v: T, phrase: string): T {
  const walk = (x: unknown): unknown => {
    if (typeof x === "string") return x.includes(DAY_SLOT) ? x.replaceAll(DAY_SLOT, phrase) : x;
    if (Array.isArray(x)) {
      const out = x.map(walk);
      return out.some((y, i) => y !== x[i]) ? out : x;
    }
    if (x && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype) {
      let changed = false;
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(x)) { out[k] = walk(val); changed ||= out[k] !== val; }
      return changed ? out : x;
    }
    return x;
  };
  return walk(v) as T;
}
