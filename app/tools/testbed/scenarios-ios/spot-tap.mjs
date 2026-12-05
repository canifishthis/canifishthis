// (T1424, iOS) A TAP ON A SPOT'S PIN, OR ITS PARKING P, OPENS THE SPOT: the twin of scenarios/spot-tap.mjs. Spot A is saved
// at Cultus Lake's middle with a parking 146 m east (the add page, At my location, then "Use my location" with the
// simulator's GPS moved), then spot B 15 m from A (one group at the framing zoom). Every tap is ONE tap at a place read off
// the screenshot (lib/spot-pin.mjs); the step FAILS unless that first tap opens the spot's page (no second try).
//   1 the selected pin, centred (Show on map)   2 the parking P   3 (a) an UNSELECTED pin at the framing zoom, off-centre
//   4 (b') a pin tapped at once after a double-tap zoom-IN about it: the simulator has no pinch and Maestro no
//         two-finger gesture, so the zoom-OUT case (the one `spotsAt`'s old zoom can miss) is NOT driven on iPhone
//   5 the water page's map (Cultus Lake → Map)   6 (c) a group: a tap zooms in and opens no spot
// Only this run's spots (titles "Testbed pin T1424 …") are deleted, each by its own title. Run it on MapLibre
// (session-ios.sh) or Mapbox (session-ios.sh --engine mapbox: n1_iphone_mapbox, never TESTBED_SIM, never --fresh).
//
//   node app/tools/testbed/run-ios.mjs spot-tap
import path from 'node:path';
import { addAtMineIos } from './keyboard.mjs';
import { findPin, findFace } from '../lib/spot-pin.mjs';
import { changed, readPng } from '../lib/png.mjs';

// the search row by its accessibility text (a data name: kept out of the static check's literal scan, as t884's)
const CULTUS = 'Show Cultus Lake,.*Lindell Beach.*';
const LAKE = { lon: -121.9870, lat: 49.0535 };
const PARKING_EAST = 0.002, B_EAST = 0.0002;
/** the titles of this scenario's spots start so: only these are ever deleted */
const MINE = 'Testbed pin T1424';

export const spotTapIos = {
  id: 'spot-tap',
  inAll: false,
  title: 'Spot pin tap (T1424, iOS): the pin, the parking P, an unselected pin, a group, on the main map and the water page map',
  async run(ctx) {
    const d = ctx.device;
    const tag = Date.now().toString(36).slice(-5);
    const A = `${MINE} A ${tag}`, B = `${MINE} B ${tag}`;
    const screenW = () => { const w = d.nodes().find((n) => n.box.x0 === 0 && n.box.y0 === 0 && n.box.x1 > 0); return w ? w.box.x1 : 390; };
    const shot = (name) => { const f = path.join(ctx.dir, `T1424-ios-${name}.png`); d.screenshot(f); return f; };
    const tapAt = (p) => ctx.flow('ios-tap-at', { POINT: `${Math.round(p[0])},${Math.round(p[1])}` });
    const back = async () => { await ctx.ios.back(ctx); await d.sleep(1500); };
    /** ONE tap; the spot's page must be up within 6 s. Back to the map after. */
    const opens = async (name, at, what) => {
      if (!at) throw new Error(`${what} is not on the screen (see T1424-ios-${name}.png)`);
      tapAt(at);
      for (let i = 0; i < 6 && !d.hasId('spot-title'); i++) await d.sleep(1000);
      const ok = d.hasId('spot-title');
      shot(`${name}-after`);
      if (!ok) throw new Error(`the first tap on ${what} at ${at} did not open the spot (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 200)})`);
      await back();
      return `the FIRST tap on ${what} at ${at} opened the spot`;
    };
    /** this scenario's old spots deleted, each by its own title */
    const purge = async () => {
      let n = 0;
      for (let i = 0; i < 6; i++) {
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(1500);
        if (d.hasId('spot-title')) { await ctx.ios.back(ctx); await d.sleep(1000); }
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
    /** a spot saved at the add page: the parking (with the GPS moved east) when asked, the title typed, Skip: spot only */
    const save = async (title, { east = 0, parking = false } = {}) => {
      d.geo(LAKE.lon + east, LAKE.lat);
      await addAtMineIos(ctx);
      if (parking) {
        d.geo(LAKE.lon + PARKING_EAST, LAKE.lat);
        ctx.flow('tap-text', { TEXT: 'Use my location' });
        await ctx.waitText(/^Parking saved/, 20_000);
        d.geo(LAKE.lon, LAKE.lat);
      }
      ctx.flow('spot-name-nokb', { TITLE: title });
      ctx.flow('tap-id', { ID: 'add-skip' });
      for (let i = 0; i < 20 && !d.hasId('spot-title'); i++) await d.sleep(1500);
      if (!d.hasId('spot-title')) throw new Error(`the spot's page did not open (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
    };
    const show = async (title) => {
      await ctx.ios.toMap(ctx);
      ctx.flow('tab', { TAB: 'Spots' });
      await d.sleep(1500);
      ctx.flow('tap-text', { TEXT: title });
      for (let i = 0; i < 8 && !d.hasId('spot-title'); i++) await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'spot-map' });
      await d.sleep(5000);
    };

    await ctx.step('setup: GPS at Cultus Lake, cold start, old test spots deleted', async () => {
      d.geo(LAKE.lon, LAKE.lat);
      d.simctl(['privacy', d.udid(), 'grant', 'location', 'ca.canifishthis.app']);   // an earlier scenario may have denied it (no erase, no uninstall)
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(3000);
      return `${await purge()} old test spot(s) deleted`;
    });
    await ctx.step(`save "${A}" with a parking 146 m east`, async () => { await save(A, { parking: true }); });
    await ctx.step('Show on map: the selected pin, centred: ONE tap opens the spot', async () => {
      await show(A);
      return opens('1-framed', findPin(shot('1-framed'), screenW()), 'the selected pin');
    });
    await ctx.step('the parking P: ONE tap opens the spot', async () => {
      const f = shot('2-parking');
      const pin = findPin(f, screenW());
      return opens('2-parking', findFace(f, screenW(), { avoid: pin ? [pin] : [] }), 'the parking P');
    });
    await ctx.step('(a) an unselected pin at the framing zoom, off-centre (after a pan): ONE tap opens the spot', async () => {
      const W = screenW();
      ctx.swipe([Math.round(W * 0.72), 520], [Math.round(W * 0.34), 580], 400);
      await d.sleep(2500);
      return opens('3-unselected', findPin(shot('3-unselected'), screenW()), 'the unselected pin');
    });
    await ctx.step("(b') a pin tapped at once after a double-tap zoom-in about it (the zoom-out case is not driven on iPhone)", async () => {
      const pin = findPin(shot('4-before-zoom'), screenW());
      if (!pin) throw new Error('the pin is not on the screen before the zoom (see T1424-ios-4-before-zoom.png)');
      ctx.flow('ios-double-tap-at', { POINT: `${pin[0]},${pin[1]}` });
      return opens('4-after-zoom', [pin[0] - 12, pin[1]], 'the pin (12 pt off its middle) at once after the double-tap zoom');
    });
    await ctx.step("the water page's map (Cultus Lake → Map): ONE tap on the pin opens the spot", async () => {
      await ctx.ios.toMap(ctx);
      ctx.flow('search', { Q: 'Cultus' });
      await d.sleep(2500);
      ctx.flow('open-result', { LINE: CULTUS });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: "Cultus Lake's page (water-back)" });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await d.sleep(6000);
      return opens('5-water', findPin(shot('5-water'), screenW()), 'the pin on the water page map');
    });
    await ctx.step(`save "${B}" 15 m from A: the two are one group`, async () => { await save(B, { east: B_EAST }); });
    await ctx.step('(c) a group: a tap zooms in and opens no spot', async () => {
      await show(B);
      const f = shot('6-group');
      const W = screenW();
      const grp = findFace(f, W) ?? [Math.round(W / 2), 422];
      tapAt(grp);
      await d.sleep(3000);
      const opened = d.hasId('spot-title');
      const g = shot('6-group-after');
      const a = readPng(f), b = readPng(g), k = a.w / W;
      const moved = changed(a, b, { x: 0, y: Math.round(a.h * 0.15), w: a.w, h: Math.round(a.h * 0.7) });
      if (opened) throw new Error(`a tap on the group at ${grp} opened a spot`);
      if (moved < 0.05) throw new Error(`a tap on the group at ${grp} did not zoom the map (${(moved * 100).toFixed(0)} % changed, ${k} px/pt)`);
      return `a tap on the group at ${grp} zoomed the map in (${(moved * 100).toFixed(0)} % changed), no spot page`;
    });
    await ctx.step("cleanup: this run's test spots deleted", async () => {
      await ctx.ios.toMap(ctx);
      return `${await purge()} test spot(s) deleted`;
    });
  },
};
