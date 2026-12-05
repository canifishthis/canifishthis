// (T1424) A TAP ON A SPOT'S PIN OPENS THE SPOT: a spot saved on the Fraser at Hope (the add page, as saved-spots), then
// "Show on map" frames the map on it (its pin selected, in the middle), and one finger tap on the pin must open the
// spot's page (the one the Spots row opens), not the water under it (the pin sits on the Fraser: a tap landing on both
// is the spot's). Taps by adb at the screen's middle, then the pin's own target is walked outward (a 44 dp square).
//
// Then the same tap on the WATER PAGE's own map (Cultus Lake → Map): the pin found in the screenshot (its solid dark
// square), tapped once; the spot page must open over the water.
//
//   node app/tools/testbed/run.mjs spot-tap        SAVED_AT="lon,lat"
import path from 'node:path';
import { addAtMine, openSpot, saveSpot } from './spots.mjs';
import { coldStart, toMap, closeWaters, openWater } from './common.mjs';
import { findPin } from '../lib/spot-pin.mjs';
import { all, look, screenSize } from '../lib/screen.mjs';

const AT = process.env.SAVED_AT ? (([lon, lat]) => ({ lon, lat }))(process.env.SAVED_AT.split(',').map(Number)) : { lon: -121.9870, lat: 49.0535 };   // Cultus Lake's middle: a lake's own page frames it, the pin in sight

export const spotTap = {
  id: 'spot-tap',
  title: 'Spot pin tap (T1424): one tap on the pin on the map opens the spot, not the water under it',
  async run(ctx) {
    const d = ctx.device;
    const spot = { title: `Testbed pin ${Date.now().toString(36).slice(-5)}` };
    const { W, H } = screenSize(d);
    await ctx.step('setup: Wi-Fi, GPS on the Fraser at Hope, a cold start', async () => {
      await d.net('wifi'); d.link('full', 'none');
      d.geo(AT.lon, AT.lat);
      await coldStart(ctx);
      await closeWaters(ctx);
      await toMap(ctx);
    }, { shot: false, stop: true });
    await ctx.step(`add and save "${spot.title}" at my location`, async () => {
      await addAtMine(ctx, { title: spot.title });
      await saveSpot(ctx, { skip: true });
    }, { stop: true });
    await ctx.step('Show on map: the pin is on the map, selected', async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      await openSpot(ctx, spot.title);
      ctx.flow('tap-id', { ID: 'spot-map' });
      await ctx.until(async () => all(await look(d), 'resource-id="spot-mark:"', { prefix: true }).length > 0, { ms: 20_000, what: 'the spot-mark node' });
      await d.sleep(2500);
      d.screenshot(path.join(ctx.dir, 'T1424-before-tap.png'));
    });
    await ctx.step('one tap on the pin opens the spot page', async () => {
      const cx = Math.round(W / 2), cy = Math.round(H / 2);
      const tried = [];
      for (const [dx, dy] of [[0, 0], [0, -30], [0, 30], [30, 0], [-30, 0]]) {
        d.sh(`input tap ${cx + dx} ${cy + dy}`);
        tried.push(`${cx + dx},${cy + dy}`);
        const opened = await ctx.until(() => ctx.hasId('spot-title'), { ms: 4000, soft: true });
        d.screenshot(path.join(ctx.dir, `T1424-after-tap-${tried.length}.png`));
        if (opened) return `the spot page opened on tap ${tried.length} (${tried.join(' ')})`;
        if (ctx.hasId('water-close')) throw new Error(`a WATER opened under the pin (tap ${cx + dx},${cy + dy})`);
      }
      throw new Error(`no spot page after ${tried.join(' ')} (saw: ${d.screenText().slice(0, 10).join(' | ')})`);
    });
    await ctx.step("the water page's map: one tap on the pin opens the spot page", async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      await openWater(ctx, { q: 'Cultus', row: 'Lake · .*Lindell Beach.*', view: 'map' });
      await d.sleep(4000);
      const shot = path.join(ctx.dir, 'T1424-water-before-tap.png');
      d.screenshot(shot);
      const dp = Number(d.sh('wm density').match(/(\d+)/)[1]) / 160;     // px per dp: findPin speaks dp, `input tap` px
      const dpAt = findPin(shot, W / dp);
      const at = dpAt && [dpAt[0] * dp, dpAt[1] * dp];
      if (!at) throw new Error('the pin is not on the water page map (see T1424-water-before-tap.png)');
      d.sh(`input tap ${Math.round(at[0])} ${Math.round(at[1])}`);
      const opened = await ctx.until(() => ctx.hasId('spot-title'), { ms: 6000, soft: true });
      d.screenshot(path.join(ctx.dir, 'T1424-water-after-tap.png'));
      if (!opened) throw new Error(`no spot page after a tap on the pin at ${at} (saw: ${d.screenText().slice(0, 10).join(' | ')})`);
      return `the spot page opened over the water (pin at ${at})`;
    });
    // the test spot is removed again (the Mapbox emulator keeps its data between runs)
    await ctx.step('cleanup: the test spot deleted', async () => {
      await closeWaters(ctx);
      await toMap(ctx);
      await openSpot(ctx, spot.title);
      ctx.flow('spot-delete');
    }, { shot: false });
  },
};
