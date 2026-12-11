// (PROPOSAL T1534, T1536; branch proposal/0121-r2, never merged) THE OPTIONS ON THE MAPBOX PHONE, shot from the real screen at 360 dp:
// each option switched by the test-bed link canifishthis://testbed/proposal?p=<ticket>:<option> ("today": today's screen).
// T1534: Rules (Game fish | Salmon), Facts Runs, Facts Depth, Conditions Flow. T1536: Coquitlam River's Facts, its mark 1 at zoom 13.3,
// Cultus Lake's Facts. Pictures: r2-<ticket>-<option>-<what>.png. Not in `all`.
//
//   node app/tools/testbed/run.mjs proposals-r2
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { look, screenSize, shown, tap } from '../lib/screen.mjs';

const RIVER = { lon: -121.93, lat: 49.083 };
const MARK1 = { lon: -122.79625, lat: 49.25055 };   // Coquitlam River's "Along the river" 1 (the dam at 4.2 km)
const OPTIONS = (process.env.R2_OPTIONS ?? 'today,a,b,c').split(',');
const STREAM = { q: 'Coquitlam River', row: '.* · Region 2 · MU 2-8.*' };
const LAKE = { q: 'Cultus Lake', row: 'Lake · Lower Mainland · near Lindell Beach.*' };

export const proposalsR2 = {
  id: 'proposals-r2', inAll: false, title: 'T1534/T1536 options on the phone (proposal branch only)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `r2-${n}.png`));
    const pick = async (p) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/proposal?p=${p}' ${d.APP_ID} >/dev/null`); await d.sleep(2500); };
    const camera = async (c, z) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${z}' ${d.APP_ID} >/dev/null`); await d.sleep(7000); };
    const cell = async (words) => {
      const H = screenSize(d).H;
      const n = (await look(d)).filter((x) => (x.text === words || x.desc === words) && shown(x) && x.box.y0 > H * 0.4 && x.box.y1 < H * 0.93)
        .sort((a, b) => b.box.y0 - a.box.y0)[0];
      if (!n) throw new Error(`no "${words}" cell`);
      tap(d, n); await d.sleep(3500);
    };
    try {
      await ctx.step('setup: 360 dp wide, light, text 1, online, a cold start', async () => {
        d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1'); d.sh('wm density 480');
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 300_000 });
        return 'ok';
      }, { shot: false, stop: true });
      for (const o of OPTIONS) {
        await ctx.step(`T1534 ${o}: Rules, Facts Runs and Depth, Conditions Flow`, async () => {
          await closeWaters(ctx); await toMap(ctx);
          await pick(`t1534:${o}`);
          await camera(RIVER, 11);
          shot(`t1534-${o}-rules`);
          ctx.flow('tab', { TAB: 'Facts' }); await d.sleep(4000);
          await cell('Runs'); shot(`t1534-${o}-runs`);
          await cell('Depth'); shot(`t1534-${o}-depth`);
          await cell('Runs');
          ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(5000);
          shot(`t1534-${o}-conditions`);
          ctx.flow('tab', { TAB: 'Rules' }); await d.sleep(1500);
          return 'ok';
        });
      }
      await pick('t1534:today');
      for (const o of OPTIONS) {
        await ctx.step(`T1536 ${o}: Coquitlam River's Facts, mark 1 at zoom 13.3; Cultus Lake's Facts`, async () => {
          await closeWaters(ctx); await toMap(ctx);
          await pick(`t1536:${o}`);
          await openWater(ctx, { q: STREAM.q, row: STREAM.row, view: 'info' });
          await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Facts view (water-info)' });
          await d.sleep(9000); shot(`t1536-${o}-stream`);
          await camera(MARK1, 13.3); shot(`t1536-${o}-stream-z13`);
          await openWater(ctx, { q: LAKE.q, row: LAKE.row, view: 'info' });
          await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Facts view (water-info)' });
          await d.sleep(9000); shot(`t1536-${o}-lake`);
          return 'ok';
        });
      }
    } finally {
      d.sh('wm density reset');
      try { await pick('today:today'); await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
