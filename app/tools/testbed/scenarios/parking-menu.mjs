// (T1423) PARKING OPENS THE PHONE'S OWN MAP-APP LIST (Android; the iPhone twin is scenarios-ios/parking-menu.mjs).
// A spot with a parking point is saved at Cultus Lake's middle (the add page, At my location, the parking picked on the
// map); on its page "Parking" is tapped once. Android answers the app's `geo:` link with its own "Open with" list (or opens
// the one map app that answers it, or none does and the app says "Could not open directions in a maps app."). The step
// records which of the three it saw (the screen's words) and keeps the picture; it FAILS if the spot page is still the
// only thing on the screen. The spot is deleted again at the end, by its own title. Mapbox AVD: `install -r` only.
//
//   node app/tools/testbed/run.mjs parking-menu        (through session.sh --engine mapbox, heavy.sh, HEAVY_LOCK heavy-job-3)
import path from 'node:path';
import { addAtMine, saveSpot } from './spots.mjs';
import { coldStart, toMap, closeWaters } from './common.mjs';
import { screenSize } from '../lib/screen.mjs';

const AT = { lon: -121.9870, lat: 49.0535 };   // Cultus Lake's middle
const MINE = 'Testbed parking T1423';

export const parkingMenu = {
  id: 'parking-menu',
  title: "Parking (T1423): the phone's own map-app list opens on Parking",
  async run(ctx) {
    const d = ctx.device;
    const { W, H } = screenSize(d);
    const tag = Date.now().toString(36).slice(-5);
    const A = `${MINE} ${tag}`;
    const shot = (name) => { const f = path.join(ctx.dir, `T1423-${name}.png`); d.screenshot(f); return f; };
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
    await ctx.step('setup: Wi-Fi, GPS at Cultus Lake, cold start, old test spots deleted', async () => {
      await d.net('wifi'); d.link('full', 'none');
      d.geo(AT.lon, AT.lat);
      await coldStart(ctx);
      await closeWaters(ctx);
      await toMap(ctx);
      return `${await purge()} old test spot(s) deleted`;
    }, { shot: false, stop: true });
    await ctx.step(`save "${A}" with a parking picked on the map east of it`, async () => {
      await addAtMine(ctx, { title: A, atStep2: async () => {
        ctx.flow('tap-text', { TEXT: 'Pick on the map' });
        await ctx.waitText(/^Where do you park/, 20_000);
        await d.sleep(2500);
        d.sh(`input tap ${Math.round(W / 2 + 250)} ${Math.round(H * 0.38)}`);
        await d.sleep(1500);
        ctx.flow('tap-text', { TEXT: 'Use this point' });
        await d.sleep(1500);
      } });
      await saveSpot(ctx, { skip: true });
    }, { stop: true });
    await ctx.step('tap Parking: the phone answers with its own list, or opens the one app, or the app says it could not', async () => {
      shot('1-spot-page');
      ctx.flow('tap-id', { ID: 'spot-parking-button' });
      await d.sleep(4000);
      const f = shot('2-after-parking');
      const words = d.screenText().slice(0, 14).join(' | ').slice(0, 300);
      const stillSpot = ctx.hasId('spot-title');
      const said = d.screenText().some((w) => /Could not open directions in a maps app/.test(w));
      if (stillSpot && !said) throw new Error(`Parking did nothing: the spot page is all there is (saw: ${words}; picture ${path.basename(f)})`);
      return said ? `the app said it could not open directions (no map app answers geo:) (saw: ${words})` : `the phone took over: ${words}`;
    }, { stop: true });
    await ctx.step("cleanup: back to the app, this run's spot deleted", async () => {
      for (let i = 0; i < 3 && !ctx.hasId('spot-title'); i++) { d.sh('input keyevent 4'); await d.sleep(1500); }
      return `${await purge()} test spot(s) deleted`;
    });
  },
};
