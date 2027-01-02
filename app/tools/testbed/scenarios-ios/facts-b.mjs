// (T1555, T1557; 0.12.1 batch B lane C) iPHONE (Mapbox) twin of the Android `facts-b`: Osoyoos Lake, Facts, the map key open (T1555); a "Fish seen
// here" row opened, Done (back on Facts), then the same fish opened from Rules (T1557). Light, text 1. Pictures: fb-ios-{key,fish,done,rules}.png.
//   node app/tools/testbed/run-ios.mjs facts-b-ios   (FB_LAKE, FB_FISH = the row's testID suffix, FB_ROW = its Rules row's words)
import fs from 'node:fs';
import path from 'node:path';

const LAKE = process.env.FB_LAKE ?? 'Osoyoos Lake';
const FISH = process.env.FB_FISH ?? 'KO';
const retry = async (d, f) => { for (let t = 1; ; t++) { try { return f(); } catch (e) { if (t >= 3) throw e; await d.sleep(2500); } } };   // poll interval: Maestro's typing into the field
const ROW = process.env.FB_ROW ?? 'Kokanee.*';

export const factsBIos = {
  id: 'facts-b-ios', inAll: false, title: `the Facts tab's map key and what a fish row shows (${LAKE}) on the iPhone (T1555, T1557)`,
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `fb-ios-${n}.png`));
    await ctx.step('cold start', async () => { await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000); }, { stop: true });
    await ctx.step('the lake: Rules tab, search, open, Facts view', async () => {
      ctx.flow('tap-point', { POINT: '10%,92%' }); await d.sleep(2500);
      // the names index may still be loading: search again, waiting longer each time, until the water page stands open
      for (let attempt = 0; attempt < 4 && !d.hasId('water-back'); attempt++) {
        try {
          ctx.flow('search', { Q: LAKE }); await d.sleep(4000 + 3000 * attempt);
          ctx.flow('tap-id', { ID: 'Search' }); await d.sleep(2500);
          ctx.flow('open-result', { LINE: `Show ${LAKE},.*` });
          await d.sleep(2500);
        } catch { await ctx.ios.toMap(ctx).catch(() => {}); await d.sleep(3000); }
      }
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page' });
      ctx.flow('tap-id', { ID: 'water-view-info' }); await d.sleep(9000);
    });
    await ctx.step('T1555: the key in sight', async () => {
      await d.sleep(1500); shot('key');   // the small map's key is always in sight, on the bar under it
    });
    await ctx.step('T1557: a fish row opens the sheet; Done returns to Facts', async () => {
      ctx.flow('scroll-low'); ctx.flow('scroll-to-id', { ID: 'info-fish-all' }); ctx.flow('tap-id', { ID: 'info-fish-all' }); await d.sleep(1500);   // the rest of the fish
      ctx.flow('scroll-to-id', { ID: `info-fish-${FISH}` });
      ctx.flow('tap-id', { ID: `info-fish-${FISH}` }); await d.sleep(2500); shot('fish');
      ctx.flow('tap-point', { POINT: '91%,27%' }); await d.sleep(1500); shot('done');   // the sheet's Done, by point (a text tap left the app for the home screen); T1784 took the sheet's tabs away: look at `done`, and move the point if the sheet still stands
    });
    await ctx.step('T1557: the same fish from Rules', async () => {
      ctx.flow('tap-id', { ID: 'water-view-regs' }); await d.sleep(4000);
      ctx.flow('scroll-low');
      ctx.flow('tap-text', { TEXT: ROW }); await d.sleep(2000);
      try { ctx.flow('tap-text', { TEXT: 'Identification' }); await d.sleep(1200); } catch { /* the row opened on it already */ }
      shot('rules');
    });
    // a no-op must not pass: the pictures of the fish sheet and of the Rules row have to exist
    await ctx.step('the fish pictures exist', async () => {
      for (const n of ['fish', 'rules']) if (!fs.existsSync(path.join(ctx.dir, `fb-ios-${n}.png`))) throw new Error(`fb-ios-${n}.png was not written`);
      return 'ok';
    });
  },
};
