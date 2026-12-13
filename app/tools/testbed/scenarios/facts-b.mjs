// (T1555, T1557; 0.12.1 batch B lane C) THE FACTS TAB ON THE PHONE: Osoyoos Lake, Facts, the map key open (T1555), then a "Fish seen here"
// row opened (T1557), at text 1 and 1.3 (360 dp). Pictures: fb-<scale>-key.png, -fish.png.
// Not in `all`.   node app/tools/testbed/run.mjs facts-b   (FB_LAKE, FB_FISH = the row's testID suffix)
import path from 'node:path';
import { coldStart, closeWaters, toMap } from './common.mjs';

const LAKE = process.env.FB_LAKE ?? 'Osoyoos Lake';
const FISH = process.env.FB_FISH ?? 'KO';

export const factsB = {
  id: 'facts-b', inAll: false, title: `the Facts tab's map key and a fish row's species sheet (${LAKE}), text 1 and 1.3 (T1555, T1557)`,
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `fb-${n}.png`));
    try {
      for (const scale of ['1', '1.3']) {
        await ctx.step(`text ${scale}: Facts, key open, a fish row's species sheet`, async () => {
          d.sh('cmd uimode night no'); d.sh(`settings put system font_scale ${scale}`); d.sh('wm density 480');
          await d.net('wifi'); d.link('full', 'none');
          await coldStart(ctx, { ms: 300_000 });
          await closeWaters(ctx); await toMap(ctx);
          for (let t = 1; ; t++) { try { ctx.flow('search', { Q: LAKE }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(2000); } }
          for (let t = 1; ; t++) { try { ctx.flow('open-result', { LINE: 'Lake · .*' }); break; } catch (e) { if (t >= 3) throw e; await d.sleep(3000); } }
          await d.sleep(4000);
          ctx.flow('tap-id', { ID: 'water-view-info' }); await d.sleep(9000);
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(1500); shot(`${scale}-key`);
          ctx.flow('tap-id', { ID: 'map-key-chip' }); await d.sleep(800);
          ctx.flow('scroll-to-id', { ID: `info-fish-${FISH}` });
          ctx.flow('tap-id', { ID: `info-fish-${FISH}` }); await d.sleep(2500); shot(`${scale}-fish`);
          return `shots fb-${scale}-key / -fish`;
        });
      }
    } finally {
      d.sh('settings put system font_scale 1'); d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
