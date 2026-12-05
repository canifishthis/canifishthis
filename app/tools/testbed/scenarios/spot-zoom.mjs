// (T1424 part 2) SPOT PINS SHOW ONLY FROM ZOOM 9 (owner 2026-12-05: "From zoom 9, all hide"). Android; the iPhone twin is
// scenarios-ios/spot-zoom.mjs. One spot is saved at SAVED_AT (default Cultus Lake's middle), then the camera link
// (`cameraTo`) puts the main map on it at zoom 8, 9.0 and 9.5 and the step reads BOTH what the app tells the screen reader (a
// `spot-mark:` node per pin drawn) and the picture (the pin finder, lib/spot-pin.mjs). Zoom 8: no node, no pin, and a tap
// on the spot's own place opens nothing. Zoom 9: the node and the pin. Last, the water page's own map (WATER_Q / WATER_ROW,
// default Cultus Lake) shows the spot at whatever zoom it opens at; WATER_FAR=1 expects that zoom to be under 9 (a big
// water such as Kootenay Lake: SAVED_AT=-116.95,49.65 WATER_Q=Kootenay WATER_ROW='Kootenay Lake.*' WATER_FAR=1).
// The spot is deleted again at the end, by its title. Mapbox AVD: `install -r` only, HEAVY_LOCK heavy-job-3.
//
//   node app/tools/testbed/run.mjs spot-zoom
import path from 'node:path';
import { addAtMine, openSpot, saveSpot } from './spots.mjs';
import { coldStart, toMap, closeWaters, openWater } from './common.mjs';
import { cameraTo } from './perf.mjs';
import { findPin } from '../lib/spot-pin.mjs';
import { all, look, screenSize } from '../lib/screen.mjs';

const AT = process.env.SAVED_AT ? (([lon, lat]) => ({ lon, lat }))(process.env.SAVED_AT.split(',').map(Number)) : { lon: -121.9870, lat: 49.0535 };
const WATER_Q = process.env.WATER_Q ?? 'Cultus';
const WATER_ROW = process.env.WATER_ROW ?? 'Lake · .*Lindell Beach.*';
const FAR = process.env.WATER_FAR === '1';
const MINE = 'Testbed zoom T1424';

export const spotZoom = {
  id: 'spot-zoom',
  title: 'Spot pins from zoom 9 (T1424): none at zoom 8, drawn at zoom 9, a tap at zoom 8 opens nothing, a water\'s own map shows its spot',
  async run(ctx) {
    const d = ctx.device;
    const { W, H } = screenSize(d);
    const dp = Number(d.sh('wm density').match(/(\d+)/)[1]) / 160;
    const A = `${MINE} ${Date.now().toString(36).slice(-5)}`;
    const shot = (name) => { const f = path.join(ctx.dir, `T1424-zoom-${name}.png`); d.screenshot(f); return f; };
    /** where the zoom-9 pin is (the camera is centred on the spot at every zoom): a pin 'found' elsewhere is chrome, not the spot */
    let home = null;
    const isHome = (p) => !!p && !!home && Math.hypot(p[0] - home[0], p[1] - home[1]) < 40;
    const marks = async () => all(await look(d), 'resource-id="spot-mark:"', { prefix: true }).length;
    const at = async (zoom, name) => {
      cameraTo(ctx, { ...AT, zoom });
      await d.sleep(6000);
      const f = shot(name);
      return { f, nodes: await marks(), pin: findPin(f, W / dp) };
    };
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
    await ctx.step('setup: Wi-Fi, GPS at the spot, cold start, old test spots deleted', async () => {
      await d.net('wifi'); d.link('full', 'none');
      d.geo(AT.lon, AT.lat);
      await coldStart(ctx);
      await closeWaters(ctx);
      await toMap(ctx);
      return `${await purge()} old test spot(s) deleted`;
    }, { shot: false, stop: true });

    await ctx.step(`save "${A}"`, async () => {
      await addAtMine(ctx, { title: A });
      await saveSpot(ctx, { skip: true });
    }, { stop: true });

    await ctx.step('the main map at zoom 9 and 9.5: the pin is drawn (a spot-mark node and the pin in the picture)', async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      const out = [];
      for (const [z, n] of [[9, 'z9'], [9.5, 'z9.5']]) {
        const r = await at(z, n);
        home ??= r.pin;
        if (r.nodes < 1 || !isHome(r.pin)) throw new Error(`zoom ${z}: the pin should be drawn (spot-mark nodes ${r.nodes}, pin ${r.pin}; see ${r.f})`);
        out.push(`zoom ${z}: ${r.nodes} node(s), pin at ${r.pin}`);
      }
      return out.join('; ');
    });

    await ctx.step('the main map at zoom 8 and 8.5: no pin, no node; a tap on the spot\'s place opens nothing', async () => {
      const out = [];
      for (const [z, n] of [[8.5, 'z8.5'], [8, 'z8']]) {
        const r = await at(z, n);
        if (r.nodes !== 0 || isHome(r.pin)) throw new Error(`zoom ${z}: nothing should be drawn (spot-mark nodes ${r.nodes}, pin ${r.pin}; see ${r.f})`);
        out.push(`zoom ${z}: ${r.nodes} nodes, no pin`);
      }
      // a tap where the pin was drawn at zoom 9 (the camera stays centred on the spot)
      d.sh(`input tap ${Math.round(home[0] * dp)} ${Math.round(home[1] * dp)}`);
      await d.sleep(2500);
      const opened = ctx.hasId('spot-title');
      shot('z8-tap-after');
      if (opened) throw new Error('a tap where the hidden pin is opened the spot');
      return `${out.join('; ')}; a tap on the hidden spot's place opened no spot`;
    });

    await ctx.step(`the water page's own map (${WATER_Q} → Map): the spot is drawn${FAR ? ' although the water opens further out than zoom 9' : ''}`, async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      await openWater(ctx, { q: WATER_Q, row: WATER_ROW, view: 'map' });
      await d.sleep(6000);
      const f = shot('water');
      const n = await marks(), pin = findPin(f, W / dp);
      if (n < 1 || !pin) throw new Error(`the water's own map should draw the spot (nodes ${n}, pin ${pin}; see ${f})`);
      return `the water's own map: ${n} node(s), pin at ${pin}`;
    });

    await ctx.step('the test spot is deleted again', async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      return `${await purge()} spot(s) deleted`;
    }, { shot: false });
  },
};
