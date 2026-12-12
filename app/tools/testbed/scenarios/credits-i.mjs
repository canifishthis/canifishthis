// (T1542, owner 2026-12-11 "A: white card everywhere") THE FOLDED CREDITS "i" ON ITS CARD, on the Mapbox phone at 360 dp, light and dark:
// the Fraser River's save window (the Map layer chosen; the camera on the Fraser at Lillooet first) and the Satellite layer map over
// Garibaldi Park. Each shot waits for the fold (map-credits-fold). Pictures: credits-i-<where>-<light|dark>.png. Not in `all`.
//
//   node app/tools/testbed/run.mjs credits-i
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';

const PARK = { lon: -122.98, lat: 49.88 };
const LILLOOET = { lon: -121.938, lat: 50.686 };
const FRASER = { q: 'Fraser Riv', row: 'Stream · Regions 2, 3, 5 and 7a.*' };
const FOLDED = 5000 + 2500;                                       // CREDITS_FOLD_MS, and the fold drawn

export const creditsI = {
  id: 'credits-i', inAll: false, title: 'T1542: the folded credits "i" on its card, the Fraser save window and Satellite, light and dark',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `credits-i-${n}.png`));
    const night = async (on) => { d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`); await d.sleep(5000); };
    const camera = async (c, z) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${z}' ${d.APP_ID} >/dev/null`); await d.sleep(7000); };
    const ground = async (id) => {
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: id === 'satellite' ? 'option-ground\\.satellite' : 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };
    const folded = async () => { await ctx.until(() => ctx.hasId('map-credits-fold'), { ms: 20_000, what: 'the folded "i" (map-credits-fold)' }); await d.sleep(1500); };
    try {
      await ctx.step('setup: 360 dp wide, light, text 1, online, a cold start', async () => {
        await night(false); d.sh('settings put system font_scale 1'); d.sh('wm density 480');
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 300_000 });
        return 'ok';
      }, { shot: false, stop: true });
      await ctx.step('the Fraser save window (the Map layer chosen), light and dark', async () => {
        await closeWaters(ctx); await ground('map');
        await camera(LILLOOET, 10);
        await openWater(ctx, { q: FRASER.q, row: FRASER.row, view: 'map' });
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
        ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(2500);
        if (ctx.hasId('satellite-block')) ctx.flow('tap-id', { ID: 'satellite-block' });
        await d.sleep(10000); await folded(); shot('fraser-save-light');
        await night(true); await d.sleep(FOLDED); await folded(); shot('fraser-save-dark');
        await night(false);
        return 'ok';
      });
      await ctx.step('the Satellite layer map over a park, light and dark', async () => {
        await closeWaters(ctx); await ground('satellite');
        await camera(PARK, 10.5); await d.sleep(FOLDED); await folded(); shot('satellite-light');
        await night(true); await d.sleep(FOLDED); await folded(); shot('satellite-dark');
        await night(false);
        return 'ok';
      });
    } finally {
      d.sh('wm density reset'); d.sh('cmd uimode night no');
      try { await closeWaters(ctx); await ground('map'); } catch { /* the walk's own error stands */ }
    }
  },
};
