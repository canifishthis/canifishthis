// (T1423, iOS) PARKING OPENS THE PHONE'S OWN MAP-APP SHEET: the twin of scenarios/parking-menu.mjs. A spot with a parking
// point is saved at Cultus Lake's middle (the add page, At my location, the parking picked on the map); on its page
// "Parking" is tapped once. With two or more map apps answering canOpenURL the system action sheet lists them (title
// "Directions to the parking", "Choose a map app.", Cancel); with one the app opens at once; with none the app reports it
// and tries Apple Maps' web link. The step records which it saw and keeps the picture. The spot is deleted again at the end.
// Mapbox: session-ios.sh --engine mapbox (n1_iphone_mapbox, never TESTBED_SIM, never --fresh).
//
//   node app/tools/testbed/run-ios.mjs parking-menu
import path from 'node:path';
import { addAtMineIos } from './keyboard.mjs';

const LAKE = { lon: -121.9870, lat: 49.0535 };
const MINE = 'Testbed parking T1423';

export const parkingMenuIos = {
  id: 'parking-menu',
  inAll: false,
  title: "Parking (T1423, iOS): the system action sheet of map apps opens on Parking",
  async run(ctx) {
    const d = ctx.device;
    const tag = Date.now().toString(36).slice(-5);
    const A = `${MINE} ${tag}`;
    const shot = (name) => { const f = path.join(ctx.dir, `T1423-ios-${name}.png`); d.screenshot(f); return f; };
    const purge = async () => {
      let n = 0;
      for (let i = 0; i < 6; i++) {
        ctx.flow('tab', { TAB: 'Spots' });
        await d.sleep(1500);
        if (d.hasId('spot-title')) { ctx.flow('ios-tap-at', { POINT: '45,98' }); await d.sleep(1500); }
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
    await ctx.step('setup: GPS at Cultus Lake, cold start, old test spots deleted', async () => {
      d.geo(LAKE.lon, LAKE.lat);
      d.simctl(['privacy', d.udid(), 'grant', 'location', 'ca.canifishthis.app']);
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(3000);
      return `${await purge()} old test spot(s) deleted`;
    });
    await ctx.step(`save "${A}" with a parking picked on the map east of it`, async () => {
      ctx.flow('tab', { TAB: 'Spots' });
      await d.sleep(1500);
      await addAtMineIos(ctx);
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
    await ctx.step('tap Parking: the system sheet of map apps, or the one app, or the app says none answers', async () => {
      shot('1-spot-page');
      ctx.flow('tap-id', { ID: 'spot-parking-button' });
      await d.sleep(3000);
      const f = shot('2-after-parking');
      const words = d.screenText().slice(0, 14).join(' | ').slice(0, 300);
      const sheet = d.screenText().some((w) => /Choose a map app/.test(w));
      if (!sheet && d.hasId('spot-title')) throw new Error(`no sheet and the spot page is all there is (saw: ${words}; picture ${path.basename(f)})`);
      return sheet ? `the system sheet is up: ${words}` : `no sheet: ${words}`;
    });
    await ctx.step("cleanup: the app started again, this run's spot deleted", async () => {
      // the tap may have handed the phone to a map app (one app answering opens at once): the app is started again first
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(3000);
      return `${await purge()} test spot(s) deleted`;
    });
  },
};
