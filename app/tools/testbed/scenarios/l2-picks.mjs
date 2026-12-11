// (T1497 T1504 T1498 T1483 T1488 T1510, 0.12.1 picks) THE PICKS ON THE MAPBOX PHONE, shot from the real screen: the credits
// open then folded to the square "i" (streets and satellite), the Key button (display size wide and narrow: under 360 dp
// the bars alone), the "you are here" pin on a ring, and a river part's Map tab: the place under the name, the
// "Go to X?" sheet. Light and dark, text 1 and 1.3. The device's night mode, font scale and density are PUT BACK in `finally`
// (the kept emulator is shared). Pictures: l2-android-<what>-<light|dark>-t<1|1.3>.png. Not in `all`.
//
//   node app/tools/testbed/run.mjs l2-picks
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';

const LAKE = { lon: -121.9870, lat: 49.0535 };
const RIVER = { lon: -121.93, lat: 49.083 };   // the Chilliwack River south of the town: gauges reach it
const Q = process.env.L2_Q ?? 'Coquitlam River';   // three parts: a place line under the name
const ROW = process.env.L2_ROW ?? '.* · Region 2 · MU 2-8.*';
const LAKE_Q = 'Stave Lake', LAKE_ROW = 'Lake · Region 2 · MU 2-8 · near Stave Falls.*';   // flows into Blind Slough: "Go to Blind Slough?"

export const l2Picks = {
  id: 'l2-picks', inAll: false, title: '0.12.1 map chrome picks on the phone: credits, Key, you-are-here, Map tab',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `l2-android-${n}.png`));
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const scale = (s) => d.sh(`settings put system font_scale ${s}`);
    /** the four looks of one screen: light and dark at text 1 and 1.3 */
    const four = async (what) => {
      for (const t of ['1', '1.3']) {
        scale(t); await d.sleep(4000);
        for (const dark of [false, true]) { night(dark); await d.sleep(4000); shot(`${what}-${dark ? 'dark' : 'light'}-t${t}`); }
        night(false);
      }
      scale('1'); night(false); await d.sleep(3000);
    };
    try {
      await ctx.step('setup: GPS at Cultus Lake, online, light, text 1, a cold start; the credits stand open', async () => {
        night(false); scale('1'); d.sh('wm density reset'); d.geo(LAKE.lon, LAKE.lat); await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 300_000 });
        await toMap(ctx);
        shot('credits-open'); return 'ok';
      });
      await ctx.step('the credits fold to the "i" after 5 s; the Key and the pin on a ring (streets)', async () => {
        d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${LAKE.lon}&lat=${LAKE.lat}&zoom=14' ${d.APP_ID} >/dev/null`);
        await d.sleep(9000);
        if (!ctx.hasId('map-credits-fold')) throw new Error('the credits did not fold to the "i" (map-credits-fold) after 9 s');
        await four('streets');
        return 'ok';
      });
      await ctx.step('satellite: the folded "i" in white', async () => {
        ctx.flow('layers-satellite'); ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(10000);
        await four('satellite');
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
        ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(3000);
        return 'ok';
      });
      await ctx.step('Conditions: a place tapped, the pin on a ring ("you are here")', async () => {
        ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(2500);
        d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${RIVER.lon}&lat=${RIVER.lat}&zoom=12' ${d.APP_ID} >/dev/null`); await d.sleep(6000);
        ctx.flow('tap-point', { POINT: '50%,45%' }); await d.sleep(5000);
        await four('here');
        ctx.flow('tab', { TAB: 'Rules' }); await d.sleep(1500);
        return 'ok';
      });
      await ctx.step('the Key button on a narrow screen (display size up: under 360 dp)', async () => {
        d.sh('wm density 560'); await d.sleep(6000);
        shot('key-narrow-light'); night(true); await d.sleep(4000); shot('key-narrow-dark'); night(false);
        d.sh('wm density reset'); await d.sleep(5000);
        shot('key-wide-light'); return 'ok';
      });
      await ctx.step(`${Q}: Map tab, the place under the name`, async () => {
        await openWater(ctx, { q: Q, row: ROW, view: 'map' });
        await ctx.until(() => ctx.hasId('water-place'), { ms: 20_000, what: 'the place line under the name (water-place)' });
        await d.sleep(3000);
        await four('map-tab');
        return 'ok';
      });
      await ctx.step(`${LAKE_Q}: its "Flows into" step asks "Go to …?"`, async () => {
        await coldStart(ctx, { ms: 300_000 });   // the text size changes just before restart the screens
        await openWater(ctx, { q: LAKE_Q, row: LAKE_ROW, view: 'map' });
        await ctx.until(() => ctx.hasId('water-map-step-down'), { ms: 20_000, what: 'the Flows into step (water-map-step-down)' });
        await d.sleep(2000);
        ctx.flow('tap-id', { ID: 'water-map-step-down' });
        await ctx.until(() => ctx.hasId('water-map-leave-go'), { ms: 10_000, what: 'the Go to … sheet (water-map-leave-go)' });
        await d.sleep(1500); shot('go-to-sheet-light-t1');
        night(true); await d.sleep(4000); shot('go-to-sheet-dark-t1'); night(false); await d.sleep(3000);
        ctx.flow('tap-id', { ID: 'water-map-leave-stay' }); await d.sleep(1500);
        // a text size change restarts the screen: the sheet is opened again at 1.3
        scale('1.3'); await d.sleep(9000);
        await ctx.until(() => ctx.hasId('water-map-step-down'), { ms: 30_000, what: 'the Flows into step at text 1.3' });
        ctx.flow('tap-id', { ID: 'water-map-step-down' });
        await ctx.until(() => ctx.hasId('water-map-leave-go'), { ms: 10_000, what: 'the Go to … sheet at text 1.3' });
        await d.sleep(1500); shot('go-to-sheet-light-t1.3'); scale('1'); await d.sleep(6000);
        return 'ok';
      });
    } finally {
      night(false); scale('1'); d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the device is put back; the walk's own error stands */ }
    }
  },
};
