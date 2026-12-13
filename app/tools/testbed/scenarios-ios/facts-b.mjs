// (T1555, T1557; 0.12.1 batch B lane C) iPHONE (Mapbox) twin of the Android `facts-b`: Osoyoos Lake, Facts, the map key open (T1555); a "Fish seen
// here" row opened, Done (back on Facts), then the same fish opened from Rules (T1557). Light, text 1. Pictures: fb-ios-{key,fish,done,rules}.png.
//   node app/tools/testbed/run-ios.mjs facts-b-ios   (FB_LAKE, FB_FISH = the row's testID suffix, FB_ROW = its Rules row's words)
import path from 'node:path';

const LAKE = process.env.FB_LAKE ?? 'Osoyoos Lake';
const FISH = process.env.FB_FISH ?? 'KO';
const retry = async (d, f) => { for (let t = 1; ; t++) { try { return f(); } catch (e) { if (t >= 3) throw e; await d.sleep(2500); } } };   // poll interval: Maestro's typing into the field
const ROW = process.env.FB_ROW ?? 'Kokanee.*';

export const factsBIos = {
  id: 'facts-b-ios', inAll: false, title: `the Facts tab's map key and a fish row's species sheet (${LAKE}) on the iPhone (T1555, T1557)`,
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `fb-ios-${n}.png`));
    await ctx.step('cold start', async () => { await ctx.ios.coldStart(ctx, { ms: 600_000 }); await d.sleep(4000); }, { stop: true });
    await ctx.step('the lake: Rules tab, search, open, Facts view', async () => {
      ctx.flow('tap-point', { POINT: '10%,92%' }); await d.sleep(2500);
      await retry(d, () => ctx.flow('search', { Q: LAKE })); await d.sleep(2000);
      await retry(d, () => ctx.flow('open-result', { LINE: 'Lake · .*' }));
      await ctx.until(() => d.hasId('water-back'), { ms: 30_000, what: 'the water page' });
      ctx.flow('tap-id', { ID: 'water-view-info' }); await d.sleep(9000);
    });
    await ctx.step('T1555: the key open', async () => {
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500); shot('key');
      ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
    });
    await ctx.step('T1557: a fish row opens the sheet; Done returns to Facts', async () => {
      ctx.flow('scroll-low'); ctx.flow('scroll-to-id', { ID: `info-fish-${FISH}` });
      ctx.flow('tap-id', { ID: `info-fish-${FISH}` }); await d.sleep(2500); shot('fish');
      ctx.flow('tap-point', { POINT: '91%,27%' }); await d.sleep(1500); shot('done');   // the sheet's Done, by point (a text tap left the app for the home screen)
    });
    await ctx.step('T1557: the same fish from Rules', async () => {
      ctx.flow('tap-id', { ID: 'water-view-regs' }); await d.sleep(4000);
      ctx.flow('scroll-low');
      ctx.flow('tap-text', { TEXT: ROW }); await d.sleep(2000);
      try { ctx.flow('tap-text', { TEXT: 'Identification' }); await d.sleep(1200); } catch { /* the row opened on it already */ }
      shot('rules');
    });
  },
};
