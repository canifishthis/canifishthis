// (PROPOSAL, branch proposal/0121-r4, never merged; owner 2026-12-11 "Should light mode be white here too?") THE FOLDED CREDITS "i"
// ON THE MAPBOX PHONE, 360 dp, light: Today (one tone, no fill: ink on the map, white on satellite), A (a white card, ink frame and
// ink "i" on every ground), B (the card on the map only; satellite keeps today's white mark). Each option at the same four places:
// the Fraser at Lillooet's save window, the Rules map over a dark park, the Satellite layer map, a Facts small map. Switched by the
// test-bed link canifishthis://testbed/proposal?p=fold:<option>. Pictures: r4-<option>-<where>.png. Not in `all`.
//
//   node app/tools/testbed/run.mjs proposals-r4
import path from 'node:path';
import { coldStart, closeWaters, openWater, toMap } from './common.mjs';
import { look } from '../lib/screen.mjs';

const OPTIONS = (process.env.R4_OPTIONS ?? 'today,a,b').split(',');
const PARK = { lon: -122.98, lat: 49.88 };                       // Garibaldi Park: dark green ground under the map's foot
const FRASER = { q: process.env.R4_FRASER_Q ?? 'Fraser Riv', row: process.env.R4_FRASER_ROW ?? 'Stream · Regions 2, 3, 5 and 7a.*' };
const LILLOOET = { lon: -121.938, lat: 50.686 };                // the camera on the Fraser at Lillooet before the water opens
const ONLY = process.env.R4_ONLY ?? '';
const FRASER_GROUND = process.env.R4_FRASER_GROUND ?? 'satellite';   // the Layers ground chosen before the window opens                          // 'fraser': that step alone (Satellite chosen first)
const STREAM = { q: 'Coquitlam River', row: '.* · Region 2 · MU 2-8.*' };
const FOLDED = 5000 + 2500;                                       // CREDITS_FOLD_MS, and the fold drawn

export const proposalsR4 = {
  id: 'proposals-r4', inAll: false, title: 'the folded credits "i": Today, A, B at four places (proposal branch only)',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `r4-${n}.png`));
    const pick = async (p) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/proposal?p=${p}' ${d.APP_ID} >/dev/null`); await d.sleep(2500); };
    const camera = async (c, z) => { d.sh(`am start -a android.intent.action.VIEW -d 'canifishthis://testbed/camera?lon=${c.lon}&lat=${c.lat}&zoom=${z}' ${d.APP_ID} >/dev/null`); await d.sleep(7000); };
    const ground = async (id) => {
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: `option-ground\\.${id}` }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };
    const folded = async () => { await ctx.until(() => ctx.hasId('map-credits-fold'), { ms: 20_000, what: 'the folded "i" (map-credits-fold)' }); await d.sleep(1500); };
    try {
      await ctx.step('setup: 360 dp wide, light, text 1, online, a cold start', async () => {
        d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1'); d.sh('wm density 480');
        await d.net('wifi'); d.link('full', 'none');
        await coldStart(ctx, { ms: 300_000 });
        return 'ok';
      }, { shot: false, stop: true });
      for (const o of OPTIONS) {
        if (!ONLY) await ctx.step(`${o}: the Rules map over a dark park; the Satellite layer map`, async () => {
          await closeWaters(ctx); await ground('map');
          await pick(`fold:${o}`);
          await camera(PARK, 10.5); await d.sleep(FOLDED); await folded(); shot(`${o}-park`);
          await ground('satellite');
          await camera(PARK, 10.5); await d.sleep(FOLDED); await folded(); shot(`${o}-satellite`);
          return 'ok';
        });
        await ctx.step(`${o}: the Fraser at Lillooet's save window (Satellite chosen, its Map tab, Save satellite)`, async () => {
          if (ONLY) { await closeWaters(ctx); await ground(FRASER_GROUND); await pick(`fold:${o}`); }
          await camera(LILLOOET, 10);
          await openWater(ctx, { q: FRASER.q, row: FRASER.row, view: 'map' });
          await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 20_000, what: 'the save row (satellite-home-rail)' });
          ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(2500);
          const block = (await look(d)).find((x) => /^satellite-block/.test(x.id ?? ''));
          if (block) { ctx.flow('tap-id', { ID: block.id }); }
          await d.sleep(10000); await folded(); shot(`${o}-fraser-save-${FRASER_GROUND}`);
          return block ? `block ${block.id}` : 'no block row: the window as opened';
        });
        if (!ONLY) await ctx.step(`${o}: a Facts small map (Coquitlam River)`, async () => {
          await closeWaters(ctx); await ground('map');
          await openWater(ctx, { q: STREAM.q, row: STREAM.row, view: 'info' });
          await ctx.until(() => ctx.hasId('water-info'), { ms: 30_000, what: 'the Facts view (water-info)' });
          await d.sleep(FOLDED + 4000); await folded(); shot(`${o}-facts`);
          await closeWaters(ctx);
          return 'ok';
        });
      }
    } finally {
      d.sh('wm density reset');
      try { await pick('fold:today'); await closeWaters(ctx); await ground('map'); } catch { /* the walk's own error stands */ }
    }
  },
};
