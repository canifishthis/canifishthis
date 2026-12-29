// (T255) THE LOCAL ADAPTER — spots are device-local today: "stored" is the Spots list (the spots file), "pending" is
// what the spot itself says it is missing (`refreshReason`: no weather, the week before or the day's flow not read),
// "synced" is that line gone after the network returned (the reconnect refresh, T255) and the spot still listed.
// (T1317) What a visit recorded, and that line, are on the VISIT's page now: `open` goes on from the spot's page to its
// newest visit's card, and `back` returns through the spot's page to the Spots list.

import { onSpotPage } from '../scenarios/common.mjs';

/**
 * What a spot says while something it records is still to be read (`@app/data/spots` refreshReason words). (T1317) Not a
 * bare "not recorded": the visit's page says that of every empty cell of its table and tile ("Rain, Mon 25: not
 * recorded", read aloud and so in the dump), which a reading the record never held stays after any refresh.
 */
export const MISSING = /No weather was recorded|it can be filled in|have not been read|still to read|days? (are )?pending|Refresh this spot/i;
/**
 * (T314) What must be gone once the reconnect refresh ran: what the spot RECORDS (weather, the day's flow, its gauges).
 * Not the Refresh button's label ("Refresh this spot"): a spot saved on its own day keeps the banner while days of the
 * week before are not published yet ("Some days of the week before were not available yet …") — no refresh can fill
 * those until the day's record exists (seen 2026-10-31 00:50: the same page before and after a manual Refresh).
 */
/** (T314) the visit day's own flow on its own day: filled from the day's record AFTER the day — no refresh can sooner */
export const DAY_RECORD = /from the day's record/i;
export const UNFILLED = /No weather was recorded|it can be filled in|have not been read|still to read|days? (are )?pending/i;

export function localAdapter(ctx) {
  const open = async (spot) => {
    ctx.flow('tab', { TAB: 'Spots' });
    await ctx.waitText(new RegExp(spot.title), 15_000);
    ctx.flow('tap-text', { TEXT: spot.title });          // the row's own label ("Show … on the map" is the other button)
    await ctx.until(() => onSpotPage(ctx), { ms: 10_000, what: "the spot's page (spot-title, spot-visits)" });
    // the newest visit's card: its label is "Open this visit: <day>, …" (SPOT_PAGE_WORDS.card.open)
    ctx.flow('scroll-to', { TEXT: 'Open this visit: .*' });
    ctx.flow('tap-text', { TEXT: 'Open this visit: .*' });
    await ctx.until(() => ctx.hasId('visit-title'), { ms: 10_000, what: "the visit's page (visit-title)" });
    await ctx.device.sleep(1000);
  };
  /** the visit's page → the spot's page → the Spots list */
  const back = async () => {
    ctx.device.sh('input keyevent 4');
    await ctx.until(() => onSpotPage(ctx) && !ctx.hasId('visit-title'), { ms: 8000, what: "the spot's page after back" });
    ctx.device.sh('input keyevent 4');
  };
  return {
    name: 'local',
    async setup() {},
    async expectStored(spot) {
      ctx.flow('tab', { TAB: 'Spots' });
      return ctx.waitText(new RegExp(spot.title), 15_000);
    },
    async expectPending(spot) {
      await open(spot);
      const said = await ctx.waitText(MISSING, 10_000);
      await back();
      return said;
    },
    async expectSynced(spot, ms = 120_000) {
      const end = Date.now() + ms;
      let left = null;
      while (Date.now() < end) {
        await open(spot);
        left = ctx.device.screenText().find((w) => UNFILLED.test(w) && !DAY_RECORD.test(w)) ?? null;
        await back();
        if (!left) return 'filled in: nothing missing';
        await ctx.device.sleep(10_000);
      }
      throw new Error(`still missing after reconnect: "${left}"`);
    },
    async teardown() {},
  };
}
