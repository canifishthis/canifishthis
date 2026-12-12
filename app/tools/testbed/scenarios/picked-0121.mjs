// (T1534 A, T1536 A tuned; owner picks 2026-12-11) THE BUILT LOOKS ON THE MAPBOX PHONE at 360 dp, the same examples as the options' pictures
// (branch proposal/0121-r2): the docked bar on the Map tab, Facts Runs and Depth, Conditions Flow (each closed, then with the key open);
// the Facts small map: Coquitlam River, its mark 1 at zoom 13.3, Cultus Lake (closed, then with the key open). Pictures: p0121-<what>.png.
// Not in `all`.
//
//   node app/tools/testbed/run.mjs picked-0121
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { look, screenSize, shown, tap } from '../lib/screen.mjs';

const RIVER = { lon: -121.93, lat: 49.083 };
const MARK1 = { lon: -122.79625, lat: 49.25055 };   // Coquitlam River's "Along the river" 1 (the dam at 4.2 km)
const STREAM = { q: 'Coquitlam River', row: '.* · Region 2 · MU 2-8.*' };
const LAKE = { q: 'Cultus Lake', row: 'Lake · Lower Mainland · near Lindell Beach.*' };

export const picked0121 = {
  id: 'picked-0121', inAll: false, title: 'T1534 A and T1536 A tuned on the phone, the options\' examples',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `p0121-${n}.png`));
    const camera = async (c, z) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${z}' ${d.APP_ID} >/dev/null`); await d.sleep(7000); };
    const cell = async (words, low = 0.4) => {
      const H = screenSize(d).H;
      const n = (await look(d)).filter((x) => (x.text === words || x.desc === words) && shown(x) && x.box.y0 > H * low && x.box.y1 < H * 0.93)
        .sort((a, b) => b.box.y0 - a.box.y0)[0];
      if (!n) throw new Error(`no "${words}" cell`);
      tap(d, n); await d.sleep(3500);
    };
    const keyed = async (what) => { await cell('Key'); shot(`${what}-key`); await cell('Key'); };
    try {
      await ctx.step('setup: 360 dp wide, light, text 1, online, a cold start', async () => {
        d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1'); d.sh('wm density 480');
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 300_000 });
        return 'ok';
      }, { shot: false, stop: true });
      await ctx.step('T1534 A: Map, Facts Runs and Depth, Conditions Flow; each with the key open', async () => {
        await closeWaters(ctx); await toMap(ctx);
        await camera(RIVER, 11);
        shot('t1534-rules'); await keyed('t1534-rules');
        ctx.flow('tab', { TAB: 'Facts' }); await d.sleep(4000);
        await cell('Runs'); shot('t1534-runs'); await keyed('t1534-runs');
        await cell('Depth'); shot('t1534-depth'); await keyed('t1534-depth');
        await cell('Runs');
        ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(5000);
        shot('t1534-conditions'); await keyed('t1534-conditions');
        ctx.flow('tab', { TAB: 'Rules' }); await d.sleep(1500);
        return 'ok';
      });
      await ctx.step('T1536 A tuned: Coquitlam River\'s Facts, mark 1 at zoom 13.3; Cultus Lake\'s Facts, the key open', async () => {
        await closeWaters(ctx); await toMap(ctx);
        await openWater(ctx, { q: STREAM.q, row: STREAM.row, view: 'info' });
        await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Facts view (water-info)' });
        await d.sleep(9000); shot('t1536-stream');
        await camera(MARK1, 13.3); shot('t1536-stream-z13');
        await openWater(ctx, { q: LAKE.q, row: LAKE.row, view: 'info' });
        await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Facts view (water-info)' });
        await d.sleep(9000); shot('t1536-lake');
        await cell('Key', 0.1); shot('t1536-lake-key');
        return 'ok';
      });
    } finally {
      d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
