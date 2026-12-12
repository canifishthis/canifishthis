// (T1531 proposal r3, branch proposal/0121-r3: never merged) THE OWNER'S OPEN LOOKS, shot at a 360 dp phone (density 480 on
// the kept 1080 px emulator; put back at the end). Not in `all`.
//   spot    where the save window's two pictures look, per test-bed switch: today (the river line, z16), bank (the nearest
//           bank of the water polygon), fit (the same spot, zoomed out until both banks are in). The Fraser at Lillooet, a
//           creek (Mashiter), a lake (Seton): R3-spot-<water>-<look>.png
//   words   "Finding the river on the map…" (shot as the window opens) and "This part: 0 km to N km": R3-words-*.png
//   browse  the browse map's Layers sheet, Corridors chosen, two corridors seeded: no save button (R3-browse-layers.png);
//           the corridors at z5.5 (group with count) and z7 (dots): R3-corridors-z*.png
//   node app/tools/testbed/run.mjs t1531-r3
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

const HOST = 'staging.canifishthis.ca';
const FRASER = 'gnis:39325', CREEK = 'gnis:14243', LAKE = 'wbk:329505191', MAMQUAM = 'gnis:12746';
const FRASER_PARTS = [14, 15, 13, 16, 17];
const SQUAMISH = { lon: -123.08, lat: 49.74 };
const LOOKS = ['today', 'bank', 'fit'];

export const t1531R3 = {
  id: 't1531-r3',
  inAll: false,
  title: 'T1531 proposal r3: the pictures\' spot on a wide river, and the open looks, at 360 dp',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const water = (item, part) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map${part === null ? '' : `&part=${part}`}`);
    const camera = (z, at = SQUAMISH) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
    const flag = (name, on) => link(`canifishthis://testbed/flag?name=${name}&on=${on ? 1 : 0}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `${n}.png`));
    const words = () => d.screenText();
    const setLook = async (look) => { flag('spot-bank', look === 'bank'); await d.sleep(400); flag('spot-fit', look === 'fit'); await d.sleep(600); };

    const openWindow = async (finding) => {
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the download button on the map' });
      await d.sleep(3000);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1500);
      for (let i = 0; i < 8 && !ctx.hasId('satellite-block-main'); i++) { d.sh('input swipe 540 2150 540 1550 400'); await d.sleep(800); }
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      if (finding) shot(finding);
      await ctx.until(() => words().some((w) => /^(This part|Whole (river|creek|lake|stream|water))/.test(w) || /could not read/.test(w)),
                      { ms: 60_000, what: 'the window\'s range line' });
    };
    const whole = async () => {
      const t = Date.now();
      const done = () => ['standard', 'closeup'].every((k) => ctx.hasId(`corridor-picture-${k}-idle`));
      for (; !done() && Date.now() - t < 30_000;) await d.sleep(1000);
      const ok = done();
      await d.sleep(1500);
      return ok ? `whole ${((Date.now() - t) / 1000).toFixed(0)} s` : 'not whole in 30 s';
    };
    const aimLine = () => d.logcatTag('ReactNativeJS').filter((l) => l.includes('"look"')).pop() ?? '';

    const density = d.sh('wm density').toString();
    const scale = d.sh('settings get system font_scale').toString().trim() || '1.0';
    await ctx.step('setup: online, light, text 1.0, 360 dp wide, Map layer', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.sh('settings put system font_scale 1.0');
      d.sh('wm density 480');
      await coldStart(ctx);
      await toMap(ctx);
      return density.trim();
    }, { shot: false, stop: true });

    const fraserPart = async () => {
      for (const p of FRASER_PARTS) {
        water(FRASER, p); await d.sleep(6000);
        if (words().some((w) => /tail race/i.test(w))) return p;
      }
      throw new Error('no Fraser part names the tail race');
    };
    for (const [name, open] of [['fraser', fraserPart], ['creek', async () => { water(CREEK, null); await d.sleep(5000); }],
                                ['lake', async () => { water(LAKE, null); await d.sleep(5000); }]]) {
      await ctx.step(`spot: ${name}, each look`, async () => {
        const out = [];
        await open();
        for (const look of LOOKS) {
          await setLook(look);
          await openWindow(name === 'fraser' && look === 'today' ? 'R3-words-finding' : null);
          const w = await whole();
          d.sh('input swipe 540 1700 540 1100 400'); await d.sleep(1000);   // the pictures and their sizes in view
          shot(`R3-spot-${name}-${look}`);
          if (name === 'fraser' && look === 'today') {
            d.sh('input swipe 540 1100 540 1700 400'); await d.sleep(1000); shot('R3-words-thispart');
          }
          const a = aimLine();
          out.push(`${look}: ${w}; ${a.slice(a.indexOf('{'), a.indexOf('{') + 200)}`);
          ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500);
        }
        await setLook('today');
        return out.join(' || ');
      });
    }

    await ctx.step('(review) offline, a water whose pictures were never loaded (Mamquam): each picture says it did not load', async () => {
      water(MAMQUAM, null); await d.sleep(6000);
      await d.net('offline'); await d.sleep(2000);
      try {
        await openWindow(null);
        await d.sleep(35_000);                              // past the 30 s wait
        d.sh('input swipe 540 1700 540 1100 400'); await d.sleep(1000);
        shot('R3-offline-window');
        const said = words().filter((x) => /did not load/.test(x)).length;
        ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500);
        if (said < 2) throw new Error(`offline: ${said} of 2 pictures say they did not load`);
        return 'both pictures say they did not load';
      } finally { await d.net('wifi'); await d.sleep(2000); }
    });
    await ctx.step('browse: Layers with Corridors chosen (two seeded), then z5.5 and z7', async () => {
      for (const item of [MAMQUAM, CREEK]) {
        water(item, null); await d.sleep(6000);
        link('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(6000);
      }
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('scroll-to-id', { ID: 'option-ground\\.corridors' }); await d.sleep(800);
      ctx.flow('tap-id', { ID: 'option-ground\\.corridors' }); await d.sleep(2000);
      shot('R3-browse-layers');
      const button = ctx.hasId('satellite-home-layers');
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      for (const z of [5.5, 7]) { camera(z); await d.sleep(7000); shot(`R3-corridors-z${z}`); }
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(1000);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      water(CREEK, null); await d.sleep(5000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      return button ? 'a save button IS shown on the browse map' : 'no save button on the browse map';
    });
    await ctx.step('put back: density and text size', async () => {
      d.sh('wm density reset'); d.sh(`settings put system font_scale ${scale}`);
    }, { shot: false });
  },
};

// (T1501, owner 2026-12-11 "Should only be able to view where in corridor layer ... same basemap as the default layer") THE
// THREE LAYERS AT THREE ZOOMS, Mashiter Creek and the Mamquam saved (the test bed's seed), at 360 dp: Map, Satellite,
// Corridors at z6, z9, z12.5; then Corridors > Map > Corridors at z12.5 (switching back and forth), and the water's Map tab
// with Corridors chosen. G-<layer>-z<zoom>.png, G-switch-*.png, G-water-tab.png
export const t1501Grid = {
  id: 't1501-grid',
  inAll: false,
  title: 'T1501: Map, Satellite and Corridors at z6, z9, z12.5 with two saved corridors; switching; the water\'s Map tab',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const water = (item) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map`);
    const camera = (z) => link(`canifishthis://testbed/camera?lon=${SQUAMISH.lon}&lat=${SQUAMISH.lat}&zoom=${z}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `${n}.png`));
    const choose = async (layer) => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('scroll-to-id', { ID: `option-ground\\.${layer}` }); await d.sleep(600);
      ctx.flow('tap-id', { ID: `option-ground\\.${layer}` }); await d.sleep(1200);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
    };
    const scale = d.sh('settings get system font_scale').toString().trim() || '1.0';
    await ctx.step('setup: online, light, text 1.0, 360 dp, two corridors seeded', async () => {
      d.sh('cmd uimode night no'); await d.net('wifi');
      d.sh('settings put system font_scale 1.0'); d.sh('wm density 480');
      await coldStart(ctx);
      for (const item of [MAMQUAM, CREEK]) {
        water(item); await d.sleep(6000);
        link('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(6000);
      }
      await toMap(ctx);
    }, { shot: false, stop: true });
    for (const layer of ['map', 'satellite', 'corridors']) {
      await ctx.step(`${layer} at z6, z9, z12.5`, async () => {
        await toMap(ctx);
        await choose(layer);
        for (const z of [6, 9, 12.5]) { camera(z); await d.sleep(8000); shot(`G-${layer}-z${z}`); }
      });
    }
    await ctx.step('switching at z12.5: Corridors > Map > Corridors', async () => {
      await choose('map'); await d.sleep(3000); shot('G-switch-1-map');
      await choose('corridors'); await d.sleep(5000); shot('G-switch-2-corridors');
    });
    await ctx.step('the water\'s Map tab with Corridors chosen (Mashiter Creek)', async () => {
      water(CREEK); await d.sleep(8000); shot('G-water-tab');
    });
    await ctx.step('put back: Map, no corridors, density, text size', async () => {
      await toMap(ctx); await choose('map');
      water(CREEK); await d.sleep(5000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
      d.sh('wm density reset'); d.sh(`settings put system font_scale ${scale}`);
    }, { shot: false });
  },
};
