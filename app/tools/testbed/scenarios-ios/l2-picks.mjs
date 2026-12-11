// (T1497 T1504 T1498 T1483 T1488 T1510, 0.12.1 picks) iPHONE: THE PICKS ON THE MAPBOX PHONE, shot from the real screen: the
// credits open then folded to the square "i" (streets, satellite), the Key button, the "you are here" pin on a ring, and
// a river part's Map tab (the place under the name, the "Go to X?" sheet). Light and dark, text 1 and the
// larger content size `extra-extra-extra-large` (about 1.3: iOS has steps, not a scale). The simulator's appearance and
// content size are PUT BACK in `finally` (the kept simulator is shared). The iPhone 17 is 402 pt wide: the narrow
// Key (under 360) cannot be shot here. Pictures: l2-ios-<what>-<light|dark>-t<1|1.3>.png. Not in `all`.
//   node app/tools/testbed/run-ios.mjs l2-picks-ios
import path from 'node:path';

const LAKE = { lon: -121.9870, lat: 49.0535 };
const RIVER = { lon: -121.93, lat: 49.083 };   // the Chilliwack River south of the town: gauges reach it
const Q = process.env.L2_Q ?? 'Coquitlam River';   // three parts: a place line under the name
const LINE = process.env.L2_LINE ?? `Show ${Q},.*Region 2.*`;
const LAKE_Q = 'Stave Lake', LAKE_LINE = 'Show Stave Lake,.*';   // flows into Blind Slough: "Go to Blind Slough?"
const BIG = 'extra-extra-extra-large';

export const l2PicksIos = {
  id: 'l2-picks-ios', inAll: false, title: '0.12.1 map chrome picks on the iPhone: credits, Key, you-are-here, Map tab',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `l2-ios-${n}.png`));
    const size = (s) => d.simctl(['ui', d.udid(), 'content_size', s]);
    const was = d.simctl(['ui', d.udid(), 'content_size']).toString().trim().split(/\s+/).pop() || 'large';
    const four = async (what) => {
      for (const [t, s] of [['1', was], ['1.3', BIG]]) {
        size(s); await d.sleep(4000);
        for (const dark of [false, true]) { d.appearance(dark ? 'dark' : 'light'); await d.sleep(4000); shot(`${what}-${dark ? 'dark' : 'light'}-t${t}`); }
        d.appearance('light');
      }
      size(was); d.appearance('light'); await d.sleep(3000);
    };
    try {
      await ctx.step('setup: GPS at Cultus Lake, light, text 1, a cold start; the credits stand open', async () => {
        d.appearance('light'); size(was); try { d.privacy('grant'); } catch { /* said by the pin shot */ }
        d.geo(LAKE.lon, LAKE.lat); await d.net('wifi');
        await ctx.ios.coldStart(ctx, { ms: 600_000 }); await ctx.ios.toMap(ctx); await d.sleep(3000);
        if (d.hasId('search-field') && d.screenText().some((w) => /Close search/.test(w))) { ctx.flow('tap-text', { TEXT: 'Close search' }); await d.sleep(1500); }
        shot('credits-open'); return 'ok';
      });
      await ctx.step('the credits fold to the "i" after 5 s; the Key and the pin on a ring (streets)', async () => {
        d.openUrl(`canifishthis://testbed/camera?lon=${LAKE.lon}&lat=${LAKE.lat}&zoom=14`); await d.sleep(9000);
        if (!d.hasId('map-credits-fold')) throw new Error('the credits did not fold to the "i" (map-credits-fold) after 9 s');
        await four('streets'); return 'ok';
      });
      await ctx.step('satellite: the folded "i" in white', async () => {
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1000);
        ctx.flow('tap-id', { ID: 'option-ground\\.satellite' }); await d.sleep(800);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(10000);
        await four('satellite');
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
        ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(3000); return 'ok';
      });
      await ctx.step('Conditions: a place tapped, the pin on a ring ("you are here")', async () => {
        ctx.flow('tap-text', { TEXT: 'Conditions' }); await d.sleep(2500);
        d.openUrl(`canifishthis://testbed/camera?lon=${RIVER.lon}&lat=${RIVER.lat}&zoom=12`); await d.sleep(6000);
        ctx.flow('ios-tap-at', { POINT: '50%,45%' }); await d.sleep(5000);
        await four('here');
        ctx.flow('tap-text', { TEXT: 'Rules' }); await d.sleep(1500);
        return 'ok';
      });
      await ctx.step(`${Q}: Map tab, the place under the name`, async () => {
        ctx.flow('search', { Q }); await d.sleep(2500);
        ctx.flow('open-result', { LINE });
        await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${Q} page (water-back)` });
        ctx.flow('tap-id', { ID: 'water-view-map' });
        await ctx.until(() => d.hasId('water-place'), { ms: 20_000, what: 'the place line under the name (water-place)' });
        await d.sleep(3000);
        await four('map-tab');
        return 'ok';
      });
      await ctx.step(`${LAKE_Q}: its "Flows into" step asks "Go to …?"`, async () => {
        ctx.flow('tap-id', { ID: 'water-close' }); await d.sleep(2000);
        ctx.flow('search', { Q: LAKE_Q }); await d.sleep(2500);
        ctx.flow('open-result', { LINE: LAKE_LINE });
        await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: `the ${LAKE_Q} page (water-back)` });
        ctx.flow('tap-id', { ID: 'water-view-map' });
        await ctx.until(() => d.hasId('water-map-step-down'), { ms: 20_000, what: 'the Flows into step (water-map-step-down)' });
        await d.sleep(2000);
        ctx.flow('tap-id', { ID: 'water-map-step-down' });
        await ctx.until(() => d.hasId('water-map-leave-go'), { ms: 10_000, what: 'the Go to … sheet (water-map-leave-go)' });
        await d.sleep(1500); shot('go-to-sheet-light-t1');
        d.appearance('dark'); await d.sleep(4000); shot('go-to-sheet-dark-t1'); d.appearance('light'); await d.sleep(3000);
        size(BIG); await d.sleep(4000); shot('go-to-sheet-light-t1.3'); size(was);
        ctx.flow('tap-id', { ID: 'water-map-leave-stay' }); await d.sleep(1500);
        return 'ok';
      });
    } finally {
      d.appearance('light'); size(was);
    }
  },
};
