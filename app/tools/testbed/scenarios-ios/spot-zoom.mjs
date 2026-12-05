// (T1424 part 2, iOS) SPOT PINS SHOW ONLY FROM ZOOM 9 (owner 2026-12-05: "From zoom 9, all hide"): the twin of
// scenarios/spot-zoom.mjs. One spot is saved at Cultus Lake's middle; the test camera link (`openurl`) puts the main map on
// it at zoom 9, 9.5, 8.5 and 8; the pin finder (lib/spot-pin.mjs) must find the pin at 9 and 9.5 and nothing at 8.5 and 8; a
// tap on the hidden spot's place opens nothing; the water page's own map (Cultus Lake → Map) draws it. Deleted again at the end.
// Mapbox: session-ios.sh --engine mapbox (n1_iphone_mapbox, never TESTBED_SIM, never --fresh).
//
//   node app/tools/testbed/run-ios.mjs spot-zoom
import path from 'node:path';
import { addAtMineIos } from './keyboard.mjs';
import { findPin } from '../lib/spot-pin.mjs';

const CULTUS = 'Show Cultus Lake,.*Lindell Beach.*';
const LAKE = { lon: -121.9870, lat: 49.0535 };
/** short, and with no tag: the simulator's typing stalls in a long name's tail (as spot-tap's B) */
const MINE = 'Zoom T1424';

export const spotZoomIos = {
  id: 'spot-zoom',
  inAll: false,
  title: "Spot pins from zoom 9 (T1424, iOS): none at zoom 8, drawn at zoom 9, a tap at zoom 8 opens nothing, a water's own map shows its spot",
  async run(ctx) {
    const d = ctx.device;
    const A = MINE;
    const screenW = () => { const w = d.nodes().find((n) => n.box.x0 === 0 && n.box.y0 === 0 && n.box.x1 > 0); return w ? w.box.x1 : 390; };
    const shot = (name) => { const f = path.join(ctx.dir, `T1424-ios-zoom-${name}.png`); d.screenshot(f); return f; };
    const back = async () => {
      ctx.flow('ios-tap-at', { POINT: '45,98' });
      for (let i = 0; i < 6 && d.hasId('spot-title'); i++) await d.sleep(1000);
      await d.sleep(1500);
    };
    const purge = async () => {
      let n = 0;
      for (let i = 0; i < 6; i++) {
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(1500);
        if (d.hasId('spot-title')) await back();
        const row = d.screenText().find((w) => w.startsWith(MINE));
        if (!row) break;
        ctx.flow('tap-text', { TEXT: row });
        await d.sleep(1500);
        if (!d.hasId('spot-title')) break;
        ctx.flow('spot-delete');
        await d.sleep(2000);
        n++;
      }
      return n;
    };
    let home = null;   // the zoom-9 pin: a pin 'found' elsewhere is chrome, not the spot
    const isHome = (p) => !!p && !!home && Math.hypot(p[0] - home[0], p[1] - home[1]) < 40;
    const at = async (zoom, name) => {
      d.openUrl(`canifishthis://testbed/camera?lon=${LAKE.lon}&lat=${LAKE.lat}&zoom=${zoom}`);
      await d.sleep(2000);
      // iOS asks "Open in Can I Fish?" before it hands a custom link to the app
      if (d.screenText().some((w) => /^Open in /.test(w))) ctx.flow('tap-text', { TEXT: 'Open' });
      await d.sleep(5000);
      const f = shot(name);
      // what the app tells VoiceOver (a `spot-mark:` node per pin drawn, T674): the Mapbox pin is small and sits on a name, so the picture finder misses it
      const m = d.nodes().find((n) => n.id.startsWith('spot-mark:'));
      return { f, nodes: d.nodes().filter((n) => n.id.startsWith('spot-mark:')).length,
               pin: m ? [Math.round((m.box.x0 + m.box.x1) / 2), Math.round((m.box.y0 + m.box.y1) / 2)] : null };
    };

    await ctx.step('setup: GPS at Cultus Lake, cold start, old test spots deleted', async () => {
      d.geo(LAKE.lon, LAKE.lat);
      d.simctl(['privacy', d.udid(), 'grant', 'location', 'ca.canifishthis.app']);
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(3000);
      return `${await purge()} old test spot(s) deleted`;
    });
    await ctx.step(`save "${A}"`, async () => {
      ctx.flow('tab', { TAB: 'Spots' });
      await d.sleep(1500);
      await addAtMineIos(ctx);
      // the parking is picked as spot-tap does: that path leaves step 2 in the state "Next" reliably leaves (a bare name + Next stalled here)
      ctx.flow('tap-text', { TEXT: 'Pick on the map' });
      await ctx.waitText(/^Where do you park/, 20_000);
      await d.sleep(3000);
      ctx.flow('tap-point', { POINT: '72%,43%' });
      await d.sleep(1500);
      ctx.flow('tap-text', { TEXT: 'Use this point' });
      await d.sleep(1500);
      ctx.flow('spot-name-nokb', { TITLE: A });
      ctx.flow('tap-id', { ID: 'add-skip' });
      for (let i = 0; i < 20 && !d.hasId('spot-title'); i++) await d.sleep(1500);
      if (!d.hasId('spot-title')) throw new Error(`the spot's page did not open (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
    });
    await ctx.step('the main map at zoom 9 and 9.5: the pin is drawn', async () => {
      await ctx.ios.toMap(ctx);
      const out = [];
      for (const [z, n] of [[9, 'z9'], [9.5, 'z9.5']]) {
        const r = await at(z, n);
        home ??= r.pin;
        if (!isHome(r.pin)) throw new Error(`zoom ${z}: the pin should be drawn (see ${r.f})`);
        out.push(`zoom ${z}: ${r.nodes} spot-mark node(s), pin at ${r.pin}`);
      }
      return out.join('; ');
    });
    await ctx.step("the main map at zoom 8 and 8.5: no pin; a tap on the spot's place opens nothing", async () => {
      const out = [];
      for (const [z, n] of [[8.5, 'z8.5'], [8, 'z8']]) {
        const r = await at(z, n);
        if (isHome(r.pin)) throw new Error(`zoom ${z}: nothing should be drawn (pin ${r.pin}; see ${r.f})`);
        out.push(`zoom ${z}: no pin`);
      }
      ctx.flow('ios-tap-at', { POINT: `${Math.round(home[0])},${Math.round(home[1])}` });   // where the pin was drawn at zoom 9
      await d.sleep(2500);
      const opened = d.hasId('spot-title');
      shot('z8-tap-after');
      if (opened) throw new Error('a tap where the hidden pin is opened the spot');
      return `${out.join('; ')}; a tap on the hidden spot's place opened no spot`;
    });
    await ctx.step("the water page's own map (Cultus Lake → Map): the spot is drawn", async () => {
      await ctx.ios.toMap(ctx);
      ctx.flow('search', { Q: 'Cultus' });
      await d.sleep(2500);
      ctx.flow('open-result', { LINE: CULTUS });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: "Cultus Lake's page (water-back)" });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await d.sleep(6000);
      const f = shot('water');
      const pin = findPin(f, screenW());
      if (!pin) throw new Error(`the water's own map should draw the spot (see ${f})`);
      return `the water's own map: pin at ${pin}`;
    });
    await ctx.step('cleanup: the test spot deleted', async () => {
      await ctx.ios.toMap(ctx);
      return `${await purge()} test spot(s) deleted`;
    });
  },
};
