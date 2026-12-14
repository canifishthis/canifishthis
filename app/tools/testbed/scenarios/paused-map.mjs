// (T1386) THE PAUSED MAP AT STEP 3 ON THE PHONE, shot: the staging feeds worker's map guard is set to step 3, the app
// cold-started so it asks and pulls the step, then every phone map is shot light and dark (the Map tab, a water's Facts mini
// map and its Map view); then the step is put back to 0 and the map shot back on. STAGING only (never prod); the step is put
// back in `finally`; the run token is read from the gitignored file and never printed.
//   scripts/heavy.sh testbed 30 -- bash app/tools/testbed/session.sh -- node app/tools/testbed/run.mjs paused-map
// Pictures: `paused-<where>-<light|dark>.png`, `paused-back-on-*.png`. Not in `all`.
import fs from 'node:fs';
import path from 'node:path';
import { coldStart, openWater, closeWaters, toMap } from './common.mjs';

const FEEDS = 'https://bc-fishing-feeds-staging.horvath-dawson.workers.dev';
const TOKEN_FILE = new URL('../../../workers/feeds/.run-token', import.meta.url);
const Q = process.env.PM_Q ?? 'Coquitlam River';
const ROW = process.env.PM_ROW ?? '.* · Region 2 · MU 2-8.*';

/** POST /run/mapguard (no step reads); the answer's `step` / `stepIs`, never the token */
async function guard(step) {
  const tok = fs.readFileSync(TOKEN_FILE, 'utf8').replace(/\s+/g, '');
  const r = await fetch(`${FEEDS}/run/mapguard${step == null ? '' : `?step=${step}`}`, { method: 'POST', headers: { authorization: `Bearer ${tok}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`mapguard ${step ?? 'read'}: HTTP ${r.status}`);
  return j;
}

export const pausedMap = {
  id: 'paused-map', inAll: false, title: 'T1386: the paused map (step 3) on every phone map, light and dark, then step 0 and the map back on',
  async run(ctx) {
    const d = ctx.device;
    const shot = (name) => { const f = path.join(ctx.dir, `paused-${name}.png`); d.screenshot(f); return path.basename(f); };
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const held = () => ctx.hasId('map-paused');
    try {
      await ctx.step('staging step 3, app relaunched so it pulls the step', async () => {
        await d.net('wifi'); night(false);
        const before = await guard();
        const set = await guard(3);
        const read = await guard();
        await coldStart(ctx, { ms: 150_000 });
        await ctx.until(held, { ms: 60_000, what: 'the paused map card (map-paused) on the Map tab' });
        return `before ${JSON.stringify(before.step ?? before)}; set ${JSON.stringify(set.stepIs ?? set)}; read ${JSON.stringify(read.step ?? read)}`;
      });
      for (const [mode, scale] of [['light', 1], ['dark', 1], ['light', 1.3], ['dark', 1.3]]) {
        await ctx.step(`${mode}, text ${scale}: Map tab, Facts mini map, water Map view`, async () => {
          d.sh(`settings put system font_scale ${scale}`);   // (T1565) the card at normal and large text
          night(mode === 'dark'); await d.sleep(5000);
          await closeWaters(ctx); await toMap(ctx);
          await ctx.until(held, { ms: 30_000, what: 'map-paused on the Map tab' });
          const sfx = scale === 1 ? mode : `${mode}-t${scale}`;
          const a = shot(`map-tab-${sfx}`);
          await openWater(ctx, { q: Q, row: ROW, view: 'info' });
          await ctx.until(held, { ms: 30_000, what: 'map-paused in the Facts mini map' });
          await d.sleep(2000);
          const b = shot(`facts-${sfx}`);
          let c = 'no map view';
          if (ctx.hasId('water-view-map')) {
            ctx.flow('tap-id', { ID: 'water-view-map' }); await d.sleep(3000);
            await ctx.until(held, { ms: 30_000, what: 'map-paused in the water Map view' });
            c = shot(`water-map-${sfx}`);
          }
          return [a, b, c].join(', ');
        });
      }
    } finally {
      await ctx.step('staging step back to 0, app relaunched, the map back on', async () => {
        const set = await guard(0);   // first: a dead device must never strand the staging step at 3 (T1565)
        const read = await guard();
        try { night(false); d.sh('settings put system font_scale 1'); } catch { /* the device is gone: the step is already back */ }
        if (read.step !== 0 && read.step !== undefined) throw new Error(`the step reads ${JSON.stringify(read)} after setting 0`);
        await closeWaters(ctx);
        await coldStart(ctx, { ms: 150_000 });
        await toMap(ctx);
        await ctx.until(() => !held(), { ms: 60_000, what: 'the paused card gone on the Map tab' });
        await d.sleep(9000);
        const a = shot('back-on-map-tab');
        await openWater(ctx, { q: Q, row: ROW, view: 'info' });
        await d.sleep(9000);
        const b = shot('back-on-facts');
        return `set ${JSON.stringify(set.stepIs ?? set)}; read ${JSON.stringify(read.step ?? read)} (${read.stepIs ?? ''}); ${a}, ${b}`;
      });
    }
  },
};
