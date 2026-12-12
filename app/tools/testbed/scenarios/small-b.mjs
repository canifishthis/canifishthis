// (0.12.1 lane B: T1491, T1471, T1484) THE THREE PHONE MAP FIXES, SHOT. Not in `all`. Pictures `small-b-<name>.png` beside the report.
//   T1491  Facts tab, the map key open (words beside each swatch), text 1 and 2.0, light and dark
//   T1471  a spot group ("2") and a Parking "P" at one place, light and dark (the marks' size and the glyph whole)
//   T1484  Coquitlam River's Map tab: the "Flows into …" tag inside the map and clear of the scale, text 1 and 2.0
//
//   node app/tools/testbed/run.mjs small-b       (SMALLB_ONLY=key,marks,tag narrows)
import path from 'node:path';
import { addAtMine, saveSpot } from './spots.mjs';
import { closeWaters, coldStart, openWater, toMap } from './common.mjs';
import { cameraTo } from './perf.mjs';
import { find, look, screenSize, tap } from '../lib/screen.mjs';

const ONLY = (process.env.SMALLB_ONLY ?? 'key,marks,tag').split(',');
const RIVER = { lon: -121.93, lat: 49.083, zoom: 11 };
const AT = { lon: -121.9870, lat: 49.0535 };   // Cultus Lake's middle
const MINE = 'Testbed small-b';

export const smallB = {
  id: 'small-b', inAll: false, title: '0.12.1 lane B: the Facts key words, the spot marks, the mouth tag (T1491, T1471, T1484)',
  async run(ctx) {
    const d = ctx.device;
    const { W, H } = screenSize(d);
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const shot = (name) => { const f = path.join(ctx.dir, `small-b-${name}.png`); d.screenshot(f); return f; };
    const text = (scale) => { d.sh(`settings put system font_scale ${scale}`); };
    const purge = async () => {
      let n = 0;
      for (let i = 0; i < 6; i++) {
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(1500);
        const row = d.screenText().find((w) => w.startsWith(MINE));
        if (!row) break;
        ctx.flow('tap-text', { TEXT: row });
        await ctx.until(() => ctx.hasId('spot-title'), { ms: 8000, soft: true });
        ctx.flow('spot-delete');
        await d.sleep(2000);
        n++;
      }
      return n;
    };
    const restart = async () => { await d.net('wifi'); d.link('full', 'none'); await coldStart(ctx, { ms: 300_000 }); await closeWaters(ctx); await toMap(ctx); };
    try {
      for (const scale of ['1', '2.0']) {
        text(scale);
        if (ONLY.includes('key')) {
          await ctx.step(`T1491: Facts tab, the key open, text ${scale}, light then dark`, async () => {
            night(false); await restart();
            cameraTo(ctx, RIVER); await d.sleep(7000);
            ctx.flow('tab', { TAB: 'Facts' }); await d.sleep(5000);
            const chip = find(await look(d), 'resource-id="map-key-chip"');
            if (!chip) throw new Error('no Key chip (map-key-chip)');
            tap(d, chip);
            await ctx.until(() => ctx.hasId('map-key-card'), { ms: 8000, what: 'the key card (map-key-card)' });
            await d.sleep(1500);
            shot(`key-t${scale}-light`);
            night(true); await d.sleep(3500);
            shot(`key-t${scale}-dark`);
            const words = d.screenText().filter((w) => w.length > 2).slice(0, 40).join(' | ').slice(0, 500);
            night(false);
            return words;
          }, { stop: true });
        }
        if (ONLY.includes('tag')) {
          await ctx.step(`T1484: Coquitlam River's Map tab, text ${scale}`, async () => {
            night(false); await restart();
            await openWater(ctx, { q: 'Coquitlam River', row: '.* · Region 2 · MU 2-8.*', view: 'map' });
            await d.sleep(9000);
            shot(`tag-coquitlam-t${scale}`);
            return d.screenText().filter((w) => /Flows into/.test(w)).join(' | ');
          }, { stop: true });
        }
        if (scale === '1' && ONLY.includes('marks')) {
          await ctx.step('T1471: a spot group and a Parking P, light then dark', async () => {
            night(false); d.geo(AT.lon, AT.lat); await restart();
            await purge();
            await addAtMine(ctx, { title: `${MINE} A ${Date.now().toString(36).slice(-4)}`, atStep2: async () => {
              ctx.flow('tap-text', { TEXT: 'Pick on the map' });
              await ctx.waitText(/^Where do you park/, 20_000);
              await d.sleep(2500);
              d.sh(`input tap ${Math.round(W / 2 + 250)} ${Math.round(H * 0.38)}`);
              await d.sleep(1500);
              ctx.flow('tap-text', { TEXT: 'Use this point' });
              await d.sleep(1500);
            } });
            await saveSpot(ctx, { skip: true });
            await addAtMine(ctx, { title: `${MINE} B ${Date.now().toString(36).slice(-4)}` });
            await saveSpot(ctx, { skip: true });
            await closeWaters(ctx); await toMap(ctx);
            cameraTo(ctx, { ...AT, zoom: 14 }); await d.sleep(8000);
            shot('marks-light');
            night(true); await d.sleep(3500);
            shot('marks-dark');
            night(false);
            return `${(await look(d)).filter((x) => x.id.startsWith('spot-mark:')).length} spot mark node(s)`;
          }, { stop: true });
          await ctx.step('cleanup: this run\'s spots deleted', async () => `${await purge()} deleted`);
        }
      }
    } finally {
      d.sh('settings put system font_scale 1'); d.sh('cmd uimode night no');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
