// (T1411 step 2) THE SATELLITE CORRIDORS ON A PHONE (Mapbox; the owner's pick B, "Outline always, plain outside").
// Saving is not built yet, so a corridor is put in the one store by the test bed's seed link (`ui-native/src/corridors/
// native/bench.ts`) with the water open on its Map tab, then looked at on the Rules map, where the key is:
//   the accent outline and "Satellite saved" (online, the Corridors ground chosen), the plain ground outside it with no connection
//   (light and dark), the band and "zoom in to see it" zoomed out, "less sharp at this zoom" past z15, the grey outline and
//   "Satellite still downloading". Pictures: out/<run>/T1411-corridor-*.png. Put back at the end: Wi-Fi, the Map base,
//   light (the seeded store is in memory only). Not in `all`.
//   node app/tools/testbed/run.mjs corridors        (session.sh; every build is Mapbox, T1433)
//   CORRIDOR_Q / CORRIDOR_ROW: the water (default Mamquam River)
import path from 'node:path';
import { coldStart, openWater, toMap } from './common.mjs';

const Q = process.env.CORRIDOR_Q ?? 'Mamquam';
const ROW = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const KEY = /^Satellite (saved|still downloading)/;

export const corridors = {
  id: 'corridors',
  inAll: false,
  title: 'T1411: a saved satellite corridor: outline, plain ground with no connection, key rows (light and dark)',
  async run(ctx) {
    const d = ctx.device;
    const night = (on) => d.sh(`cmd uimode night ${on ? 'yes' : 'no'}`);
    const link = (u) => d.sh(`am start -a android.intent.action.VIEW -d '${u}' ${d.APP_ID} >/dev/null`);
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1411-corridor-${n}.png`));
    const seen = () => d.logcatJs().split('\n').filter((l) => l.includes('[corridor]'));
    let on = null;
    const camera = (zoom) => link(`canifishthis://testbed/camera?lon=${on[0]}&lat=${on[1]}&zoom=${zoom}`);   // on the river
    /** the key card opened, its corridor rows read, closed again */
    const keyRows = async (name) => {
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500);
      const rows = d.screenText().filter((x) => KEY.test(x));
      shot(name);
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
      return rows;
    };
    const want = (rows, re, where) => { if (!rows.some((r) => re.test(r))) throw new Error(`${where}: key rows ${JSON.stringify(rows)}`); };

    await ctx.step('Corridors chosen, the water open on its Map tab, seeded as a kept corridor', async () => {
      night(false); await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await toMap(ctx);
      // (T1637) the Corridors ground, not Satellite: since T1501 only it draws the saved corridors and their key rows
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('scroll-to-id', { ID: 'option-ground\\.corridors' }); await d.sleep(800);
      ctx.flow('tap-id', { ID: 'option-ground\\.corridors' }); await d.sleep(1500);
      ctx.flow('tap-text', { TEXT: 'Done' });
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await d.sleep(6000);
      d.logcatClear();
      link('canifishthis://testbed/corridor?state=kept&detail=standard');
      await ctx.until(() => seen().some((l) => l.includes('"kept"')), { ms: 30_000, what: 'the [corridor] kept line' });
      const kept = seen().find((l) => l.includes('"kept"'));
      on = JSON.parse(kept.slice(kept.indexOf('{'))).on;
      if (!on) throw new Error(`no point on the river: ${kept}`);
      await d.sleep(4000);
      shot('water-map-light');
      return kept.slice(kept.indexOf('{'));
    }, { stop: true });

    await ctx.step('the Rules map at z12, online: the outline and "Satellite saved"', async () => {
      await toMap(ctx);
      camera(12); await d.sleep(8000);
      const rows = await keyRows('z12-online-light');
      want(rows, /^Satellite saved$/, 'online z12');
      return rows.join(' | ');
    });

    await ctx.step('no connection: plain ground outside the outline (light, dark)', async () => {
      await d.net('offline'); await d.sleep(8000);
      camera(12.5); await d.sleep(6000);
      const rows = await keyRows('z12-offline-light');
      want(rows, /^Satellite saved$/, 'offline z12');
      night(true); await d.sleep(5000);
      const dark = await keyRows('z12-offline-dark');
      night(false); await d.sleep(4000);
      return `${rows.join(' | ')} · dark: ${dark.join(' | ')}`;
    });

    await ctx.step('zoomed out (z8): the band, "zoom in to see it"; past z15: "less sharp at this zoom"', async () => {
      camera(8); await d.sleep(6000);
      const out = await keyRows('z8-offline-light');
      want(out, /zoom in to see it/, 'z8');
      camera(15.5); await d.sleep(6000);
      const close = await keyRows('z15-offline-light');
      want(close, /less sharp at this zoom/, 'z15.5');
      return `${out.join(' | ')} · ${close.join(' | ')}`;
    });

    await ctx.step('still downloading: the grey outline and its row (online)', async () => {
      await d.net('wifi'); await d.sleep(5000);
      // the seed needs the water open on its Map tab
      await openWater(ctx, { q: Q, row: ROW, view: 'map' });
      await d.sleep(4000);
      link('canifishthis://testbed/corridor?state=downloading&detail=standard');
      await d.sleep(6000);
      await toMap(ctx);
      camera(11.5); await d.sleep(6000);
      const rows = await keyRows('z11-downloading-light');
      want(rows, /still downloading/, 'downloading');
      return rows.join(' | ');
    });

    // the seeded store lives in memory: the app's next start is empty
    await ctx.step('put back: the Map base, light, Wi-Fi', async () => {
      night(false); await d.net('wifi');
      await toMap(ctx);
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' }); await d.sleep(1200);
      ctx.flow('tap-id', { ID: 'option-ground\\.map' }); await d.sleep(800);
      ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500);
      return 'Map base, light, Wi-Fi';
    });
  },
};
