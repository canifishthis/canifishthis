// (T1411 step 2) iPHONE (Mapbox): a saved satellite corridor's outline and key rows, the Android `corridors` scenario's
// twin without the no-connection half (the simulator shares the Mac's network: `device-ios.mjs` net). Mamquam River from
// search, seeded on its Map tab by the test bed's link (`ui-native/src/corridors/native/bench.ts`), then the Rules map at z12 and
// z8 on the river with the key open (the seeded store lives in memory: the next start is empty). Pictures:
// T1411-ios-corridor-*.png (only the PICTURE shows the outline). Not in `all`.
//   node app/tools/testbed/run-ios.mjs corridors-ios      (session-ios.sh; every build is Mapbox, T1433)
import path from 'node:path';

const WATER = process.env.CORRIDOR_Q ?? 'Mamquam';
const LINE = process.env.CORRIDOR_ROW ?? '.*Mamquam River.*';
const ON = (process.env.CORRIDOR_AT ?? '-122.926884,49.702973').split(',').map(Number);   // on the Mamquam (Android run's [corridor] line)
const KEY = /^Satellite (saved|still downloading)/;

export const corridorsIos = {
  id: 'corridors-ios',
  inAll: false,
  title: 'T1411: a saved satellite corridor on the iPhone: outline and key rows',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `T1411-ios-corridor-${n}.png`));
    /** (T1637) "New data has been downloaded." comes up over the map when a download ends: put off, or it covers the key and the tabs */
    const noUpdateSheet = async () => {
      if (d.screenText().some((x) => /^New data has been downloaded/.test(x))) { ctx.flow('tap-text', { TEXT: 'Later' }); await d.sleep(1500); }
    };
    const keyRows = async (name) => {
      await noUpdateSheet();
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500);
      const rows = [...d.screenText()].filter((x) => KEY.test(x));
      shot(name);
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
      return rows;
    };
    // the row's whole id, as the app writes it: testbed-static.test.ts looks each one up in the app's source
    const GROUND = { corridors: { ID: 'option-ground\\.corridors' }, map: { ID: 'option-ground\\.map' } };
    const ground = (id) => {
      ctx.flow('tap-text', { TEXT: 'Choose layers.*' });
      ctx.flow('scroll-to-id', GROUND[id]);
      ctx.flow('tap-id', GROUND[id]);
      ctx.flow('tap-text', { TEXT: 'Done' });
    };
    await ctx.step(`${WATER}: its Map tab, seeded as a kept corridor`, async () => {
      await ctx.ios.coldStart(ctx, { ms: 600_000 });
      await d.sleep(4000);
      // (T1637) the Corridors ground: since T1501 only it draws the saved corridors and their key rows
      ground('corridors');
      ctx.flow('search', { Q: WATER });
      await d.sleep(2000);
      ctx.flow('open-result', { LINE });
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page (water-back)' });
      ctx.flow('tap-id', { ID: 'water-view-map' });
      await d.sleep(5000);
      d.openUrl('canifishthis://testbed/corridor?state=kept&detail=standard');
      await d.sleep(8000);
      shot('water-map');
      return 'seeded (only the picture shows the outline)';
    }, { stop: true });
    await ctx.step('the Rules map on the river: z12 "Satellite saved", z8 "zoom in to see it"', async () => {
      ctx.flow('tap-id', { ID: 'water-back' }); await d.sleep(3000);
      d.openUrl(`canifishthis://testbed/camera?lon=${ON[0]}&lat=${ON[1]}&zoom=12`); await d.sleep(8000);
      const near = await keyRows('z12');
      d.openUrl(`canifishthis://testbed/camera?lon=${ON[0]}&lat=${ON[1]}&zoom=8`); await d.sleep(6000);
      const far = await keyRows('z8');
      if (!near.includes('Satellite saved') || !far.some((r) => /zoom in to see it/.test(r)))
        throw new Error(`key rows: z12 ${JSON.stringify(near)} · z8 ${JSON.stringify(far)}`);
      return `${near.join(' | ')} · ${far.join(' | ')}`;
    });
    await ctx.step('put back: the Map base', async () => { await noUpdateSheet(); ground('map'); return 'Map base'; });
  },
};
