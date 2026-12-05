// (T1424, iOS) A TAP ON A SPOT'S PIN OPENS THE SPOT, the twin of scenarios/spot-tap.mjs: a spot saved at Cultus Lake's
// middle (the add page, At my location), "Show on map" (the pin framed), the pin found in the screenshot (its solid
// dark square) and tapped once: the spot's page must open. Then the same on the WATER PAGE's own map (Cultus Lake → Map).
// The spot is deleted again at the end. Run it on MapLibre (session-ios.sh) or Mapbox (session-ios.sh --engine mapbox).
//
//   node app/tools/testbed/run-ios.mjs spot-tap
import path from 'node:path';
import { addAtMineIos } from './keyboard.mjs';
import { findPin } from '../lib/spot-pin.mjs';

// the search row by its accessibility text (a data name: kept out of the static check's literal scan, as t884's)
const CULTUS = 'Show Cultus Lake,.*Lindell Beach.*';
const LAKE = { lon: -121.9870, lat: 49.0535 };

/** Every spot this scenario saved (its title is the water's: "Cultus Lake") deleted: two at one place are a group, not a pin. */
async function purge(ctx) {
  const d = ctx.device;
  let n = 0;
  for (let i = 0; i < 6; i++) {
    ctx.flow('tab', { TAB: 'Spots' });
    await d.sleep(1500);
    if (d.hasId('spot-title')) { await ctx.ios.back(ctx); await d.sleep(1000); }
    try { ctx.flow('tap-text', { TEXT: 'Cultus Lake' }); } catch { break; }
    await d.sleep(1500);
    if (!d.hasId('spot-title')) break;
    ctx.flow('spot-delete');
    await d.sleep(2000);
    n++;
  }
  return n;
}

export const spotTapIos = {
  id: 'spot-tap',
  inAll: false,
  title: 'Spot pin tap (T1424, iOS): one tap on the pin opens the spot, on the main map and the water page map',
  async run(ctx) {
    const d = ctx.device;
    const title = 'the spot at Cultus Lake';
    const screenW = () => { const w = d.nodes().find((n) => n.box.x0 === 0 && n.box.y0 === 0 && n.box.x1 > 0); return w ? w.box.x1 : 390; };
    const tapPin = async (name) => {
      const shot = path.join(ctx.dir, `T1424-ios-${name}-before.png`);
      d.screenshot(shot);
      const at = findPin(shot, screenW());
      if (!at) throw new Error(`the pin is not on the ${name} map (see ${path.basename(shot)})`);
      ctx.flow('ios-tap-at', { POINT: `${at[0]},${at[1]}` });
      for (let i = 0; i < 6 && !d.hasId('spot-title'); i++) await d.sleep(1000);
      d.screenshot(path.join(ctx.dir, `T1424-ios-${name}-after.png`));
      if (!d.hasId('spot-title')) throw new Error(`no spot page after one tap on the pin at ${at} (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
      return `the spot page opened (pin at ${at} pt)`;
    };
    await ctx.step('setup: GPS at Cultus Lake, cold start, old test spots removed, the Spots tab', async () => {
      d.geo(LAKE.lon, LAKE.lat);
      d.simctl(['privacy', d.udid(), 'grant', 'location', 'ca.canifishthis.app']);   // an earlier scenario may have denied it (no erase, no uninstall)
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(3000);
      const gone = await purge(ctx);
      ctx.flow('tab', { TAB: 'Spots' });
      await d.sleep(2000);
      return `${gone} old test spot(s) deleted`;
    });
    await ctx.step(`add and save a spot at my location`, async () => {
      await addAtMineIos(ctx);
      ctx.flow('tap-id', { ID: 'add-next' });                  // the name stays the water's (no keyboard)
      for (let i = 0; i < 8 && !d.hasId('add-save'); i++) await d.sleep(1000);
      ctx.flow('tap-id', { ID: 'add-save' });
      for (let i = 0; i < 20 && !d.hasId('spot-title'); i++) await d.sleep(1500);
      if (!d.hasId('spot-title')) throw new Error(`the spot's page did not open (saw: ${d.screenText().slice(0, 10).join(' | ').slice(0, 300)})`);
    });
    await ctx.step('Show on map, then one tap on the pin', async () => {
      ctx.flow('tap-id', { ID: 'spot-map' });
      await d.sleep(5000);
      return tapPin('main');
    });
    await ctx.step("the water page's map: one tap on the pin", async () => {
      await ctx.ios.toMap(ctx);
      ctx.flow('search', { Q: 'Cultus' });
      await d.sleep(2500);
      ctx.flow('open-result', { LINE: CULTUS });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: "Cultus Lake's page (water-back)" });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await d.sleep(6000);
      return tapPin('water');
    });
    await ctx.step('cleanup: the test spot deleted', async () => {
      await ctx.ios.toMap(ctx);
      return `${await purge(ctx)} test spot(s) deleted`;
    });
  },
};
