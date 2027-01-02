// (T1555, T1557; 0.12.1 batch B lane C) THE FACTS TAB ON THE PHONE: Osoyoos Lake, Facts, the map key open (T1555); then a "Fish seen here" row
// opened (T1557), Done (back on Facts), and the same fish opened from Rules (T1784: Facts shows its looks alone, Rules its tabs). Text 1 and 1.3, light and dark (360 dp). Pictures:
// fb-<scale>-<light|dark>-{key,fish,done,rules}.png. Not in `all`.   node app/tools/testbed/run.mjs facts-b   (FB_LAKE, FB_FISH, FB_ROW = its Rules row's words)
import path from 'node:path';
import { coldStart, closeWaters, toMap } from './common.mjs';

const LAKE = process.env.FB_LAKE ?? 'Osoyoos Lake';
const FISH = process.env.FB_FISH ?? 'KO';
const ROW = process.env.FB_ROW ?? 'Kokanee.*';
const retry = async (d, f) => { for (let t = 1; ; t++) { try { return f(); } catch (e) { if (t >= 3) throw e; await d.sleep(2500); } } };

export const factsB = {
  id: 'facts-b', inAll: false, title: `the Facts tab's map key and what a fish row shows (${LAKE}), text 1 and 1.3, light and dark (T1555, T1557)`,
  async run(ctx) {
    const d = ctx.device;
    try {
      for (const scale of ['1', '1.3']) for (const theme of ['light', 'dark']) {
        if (process.env.FB_ONLY && process.env.FB_ONLY !== `${scale}-${theme}`) continue;   // FB_ONLY=1-light: one combination
        const shot = (n) => d.screenshot(path.join(ctx.dir, `fb-${scale}-${theme}-${n}.png`));
        await ctx.step(`text ${scale}, ${theme}: Facts key; a fish row's sheet, Done, the same fish from Rules`, async () => {
          d.sh(`cmd uimode night ${theme === 'dark' ? 'yes' : 'no'}`); d.sh(`settings put system font_scale ${scale}`); d.sh('wm density 480');
          await d.net('wifi'); d.link('full', 'none');
          await coldStart(ctx, { ms: 300_000 });
          await closeWaters(ctx); await toMap(ctx);
          await retry(d, () => ctx.flow('search', { Q: LAKE }));
          await retry(d, () => ctx.flow('open-result', { LINE: 'Lake · .*' }));
          await d.sleep(4000);
          ctx.flow('tap-id', { ID: 'water-view-info' }); await d.sleep(9000);
          await d.sleep(1500); shot('key');   // the small map's key is always in sight, on the bar under it
          // a Maestro scroll would start on the map and pan it: swipe up from the lower page
          d.sh('input swipe 540 2100 540 700 350'); await d.sleep(800);   // the map is off screen: a scroll from the middle now moves the page
          ctx.flow('scroll-to-id', { ID: 'info-fish-all' }); ctx.flow('tap-id', { ID: 'info-fish-all' }); await d.sleep(1500);   // the rest of the fish
          ctx.flow('scroll-to-id', { ID: `info-fish-${FISH}` });
          ctx.flow('tap-id', { ID: `info-fish-${FISH}` }); await d.sleep(2500); shot('fish');
          ctx.flow('tap-text', { TEXT: 'Done' }); await d.sleep(1500); shot('done');
          ctx.flow('tap-id', { ID: 'water-view-regs' }); await d.sleep(4000);
          d.sh('input swipe 540 1800 540 1300 300'); await d.sleep(800);
          ctx.flow('tap-text', { TEXT: ROW }); await d.sleep(2000);
          try { ctx.flow('tap-text', { TEXT: 'Identification' }); await d.sleep(1200); } catch { /* the row opened on it already */ }
          shot('rules');
          return `shots fb-${scale}-${theme}-key / fish / done / rules`;
        });
      }
    } finally {
      d.sh('cmd uimode night no'); d.sh('settings put system font_scale 1'); d.sh('wm density reset');
      try { await closeWaters(ctx); } catch { /* the walk's own error stands */ }
    }
  },
};
