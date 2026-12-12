// (T1531, T1501) THE SATELLITE SAVE ON A LONG RIVER, AND THE CORRIDORS LAYER, on the kept Mapbox phone. Pictures for the
// owner, from the real screen; nothing is downloaded (the save window is opened and cancelled; the corridors are the test
// bed's seed, `corridors/native/bench.ts`). Not in `all`.
//   T1531  the Fraser at Lillooet (the part "From BC Hydro's tail race outflow channel to Seton River confluence"), a short
//          creek (Mashiter Creek) and a lake (Seton Lake): the water's Map tab, then the save window. Each window must frame
//          its own water or part, give a range line, and draw both pictures (no grey box, no "did not load").
//   T1501  two corridors seeded (Mashiter Creek, Mamquam River: near each other), Layers > Corridors chosen (the sheet stays,
//          no Offline maps), then the map at z5.5 (one group with its count), z7 (two dots), z9.5 (outlines), z12.5 (saved
//          satellite inside, plain outside), and the Map layer at z12.5 (no corridor drawn). Put back: Map, no corridors.
//   node app/tools/testbed/run.mjs t1531-shots      (pictures: out/<run>/T1531-*.png, T1501-*.png)
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';

const HOST = 'staging.canifishthis.ca';
const FRASER = 'gnis:39325', CREEK = 'gnis:14243', LAKE = 'wbk:329505191', MAMQUAM = 'gnis:12746';
/** the Fraser's parts round Lillooet (part_geo midpoints near 50.68 N): the one whose name says the tail race is used */
const FRASER_PARTS = [14, 15, 13, 16, 17];
const SQUAMISH = { lon: -123.08, lat: 49.74 };

export const t1531Shots = {
  id: 't1531-shots',
  inAll: false,
  title: 'T1531 + T1501: the save window frames the open part of a long river; Layers > Corridors is a layer',
  async run(ctx) {
    const d = ctx.device;
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const water = (item, part) => link(`https://${HOST}/?regs=${encodeURIComponent(item)}&view=map${part === null ? '' : `&part=${part}`}`);
    const camera = (z, at = SQUAMISH) => link(`canifishthis://testbed/camera?lon=${at.lon}&lat=${at.lat}&zoom=${z}`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `${n}.png`));
    const words = () => d.screenText();
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);

    const saveWindow = async (name) => {
      await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the download button on the map' });
      await d.sleep(4000);
      shot(`T1531-${name}-map`);
      ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1500);
      shot(`T1531-${name}-place`);
      // the place scrolls under the map: a swipe INSIDE it (a swipe from the screen's middle pans the map), until its main
      // button is on screen
      for (let i = 0; i < 6 && !ctx.hasId('satellite-block-main'); i++) { d.sh('input swipe 540 2150 540 1550 400'); await d.sleep(800); }
      ctx.flow('tap-id', { ID: 'satellite-block-main' });
      const t0 = Date.now();
      await ctx.until(() => words().some((w) => /^(This part|Whole (river|creek|lake|stream)|From \d)/.test(w) || /could not read/.test(w)),
                      { ms: 60_000, what: 'the window\'s range line' });
      const ranged = Date.now() - t0;
      // (T1531) the two live pictures: wait until each is whole (its map idle, every tile in), at most 30 s
      const t1 = Date.now();
      const whole = () => ['standard', 'closeup'].every((k) => ctx.hasId(`corridor-picture-${k}-idle`));
      for (; !whole() && Date.now() - t1 < 30_000;) await d.sleep(1000);
      const wasWhole = whole();
      const idleS = wasWhole ? `pictures whole in ${((Date.now() - t1) / 1000).toFixed(1)} s` : 'pictures NOT whole in 30 s';
      await d.sleep(1000);
      shot(`T1531-${name}-window`);
      const w = words();
      const range = w.find((x) => /^(This part|Whole |From \d)/.test(x)) ?? '(none)';
      const bad = w.filter((x) => /did not load|could not read|Finding the river/.test(x));
      night(true); await d.sleep(3000); shot(`T1531-${name}-window-dark`); night(false); await d.sleep(2000);
      ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500);
      if (bad.length) throw new Error(`${name}: ${bad.join(' | ')}`);
      if (!wasWhole) ctx.finding(`${name}: ${idleS}`);
      return `${name}: "${range}" in ${(ranged / 1000).toFixed(1)} s; ${idleS}`;
    };

    // the kept emulator's text size, put back at the end: the pictures are at the default size (1.0)
    const scale = d.sh('settings get system font_scale').toString().trim() || '1.0';
    await ctx.step('setup: online, light, text size 1.0, Map layer, no corridors', async () => {
      night(false); await d.net('wifi');
      d.sh('settings put system font_scale 1.0');
      await coldStart(ctx);
      await toMap(ctx);
    }, { shot: false, stop: true });

    await ctx.step('T1531 the Fraser at Lillooet: the save window frames the part, its pictures and size come', async () => {
      let part = null;
      for (const p of FRASER_PARTS) {
        water(FRASER, p); await d.sleep(6000);
        if (words().some((w) => /tail race/i.test(w))) { part = p; break; }
      }
      if (part === null) throw new Error(`no Fraser part among ${FRASER_PARTS.join(', ')} names the tail race`);
      const said = await saveWindow('fraser');
      // the same spot as the pictures, on the main map in Satellite at their zoom: what the pictures should look like
      const line = d.logcatTag('ReactNativeJS').filter((l) => l.includes('"picture":"standard"')).pop();
      const spot = line && JSON.parse(line.slice(line.indexOf('{'))).idle;
      if (spot) {
        await toMap(ctx);
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
        ctx.flow('tap-id', { ID: 'option-ground\\.satellite' }); await d.sleep(1000);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
        camera(16, { lon: spot[0], lat: spot[1] }); await d.sleep(10_000);
        shot('T1531-fraser-spot-satellite-z16');
        camera(13, { lon: spot[0], lat: spot[1] }); await d.sleep(8000);
        shot('T1531-fraser-spot-satellite-z13');
        ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
        ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(1000);
        ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      }
      return `part ${part}; ${said}; spot ${spot ? spot.map((v) => v.toFixed(5)).join(',') : '(not logged)'}`;
    });
    await ctx.step('T1531 a short creek (one part: the whole creek, as before)', async () => {
      water(CREEK, null); await d.sleep(5000);
      return saveWindow('creek');
    });
    await ctx.step('T1531 a lake (the whole lake)', async () => {
      water(LAKE, null); await d.sleep(5000);
      return saveWindow('lake');
    });

    await ctx.step('(T1531 review) offline, pictures never loaded (Mamquam): each says it did not load, after the wait', async () => {
      water(MAMQUAM, null); await d.sleep(6000);
      await d.net('offline'); await d.sleep(2000);
      try {
        await ctx.until(() => ctx.hasId('satellite-home-rail'), { ms: 30_000, what: 'the download button on the map' });
        ctx.flow('tap-id', { ID: 'satellite-home-rail' }); await d.sleep(1500);
        for (let i = 0; i < 6 && !ctx.hasId('satellite-block-main'); i++) { d.sh('input swipe 540 2150 540 1550 400'); await d.sleep(800); }
        ctx.flow('tap-id', { ID: 'satellite-block-main' });
        await d.sleep(40_000);
        shot('T1531-offline-window');
        const said = words().filter((x) => /did not load/.test(x)).length;
        ctx.flow('tap-id', { ID: 'corridor-save-cancel' }); await d.sleep(1500);
        if (said < 2) throw new Error(`offline: ${said} of 2 pictures say they did not load`);
        return 'both pictures say they did not load';
      } finally { await d.net('wifi'); await d.sleep(2000); }
    });
    await ctx.step('T1501 two corridors seeded; Layers > Corridors is chosen and the sheet stays (no Offline maps)', async () => {
      for (const item of [MAMQUAM, CREEK]) {
        water(item, null); await d.sleep(6000);
        link('canifishthis://testbed/corridor?state=kept&detail=standard'); await d.sleep(6000);
      }
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('scroll-to-id', { ID: 'option-ground\\.corridors' }); await d.sleep(800);
      ctx.flow('tap-id', { ID: 'option-ground\\.corridors' }); await d.sleep(2000);
      shot('T1501-layers-sheet');
      if (words().includes('Offline maps')) throw new Error('Corridors opened Offline maps');
      if (!ctx.hasId('satellite-home-layers')) ctx.finding('no satellite button under the choices on the water\'s Map tab');
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      return 'chosen, sheet stayed';
    });
    await ctx.step('T1501 the browse map\'s Layers sheet with Corridors chosen: no water open, so no save button under the choices', async () => {
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('scroll-to-id', { ID: 'option-ground\\.corridors' }); await d.sleep(800);
      shot('T1501-browse-layers-sheet');
      const button = ctx.hasId('satellite-home-layers');
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      return button ? 'a save button is shown' : 'no save button (no water open)';
    });
    for (const [z, what] of [[5.5, 'group'], [7, 'dots'], [9.5, 'outline'], [12.5, 'satellite']]) {
      await ctx.step(`T1501 the Corridors layer at z${z}: ${what}`, async () => {
        await toMap(ctx);
        camera(z); await d.sleep(7000);
        shot(`T1501-corridors-z${z}`);
      });
    }
    await ctx.step('T1501 the Map layer at z12.5: no corridor drawn; then put back (Map, no corridors)', async () => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1500);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(1000);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      camera(12.5); await d.sleep(7000);
      shot('T1501-map-layer-z12.5');
      water(CREEK, null); await d.sleep(5000);
      link('canifishthis://testbed/corridor?clear=1'); await d.sleep(1500);
    });
    await ctx.step(`put back: text size ${scale}`, async () => { d.sh(`settings put system font_scale ${scale}`); }, { shot: false });
  },
};
