// (T1417) THE INFO MAP'S NUMBERED BADGES READ THEIR NUMBERS ("1–2", "3–5", "6"), never "min–max" (iOS read the cluster
// properties' operator words as text). Mamquam River from search, its Facts tab: a screenshot (`T1417-info.png`). The badges are
// map text, not screen words: ONLY the screenshot proves them (look at it). Not in `all`.
//   node app/tools/testbed/run.mjs t1417        (session.sh --engine mapbox for the Mapbox AVD)
import path from 'node:path';
import { coldStart, openWater } from './common.mjs';

export const t1417 = {
  id: 't1417',
  inAll: false,
  title: "T1417: the Info map's badges read their numbers, not min/max",
  async run(ctx) {
    const d = ctx.device;
    await ctx.step('Mamquam River, Facts: the badges (screenshot)', async () => {
      await d.net('wifi'); d.link('full', 'none');
      await coldStart(ctx);
      await openWater(ctx, { q: 'Mamquam', row: '.*Mamquam River.*', view: 'info' });
      await d.sleep(8000);
      d.screenshot(path.join(ctx.dir, 'T1417-info.png'));
      const bad = d.screenText().filter((x) => /\bmin\b|\bmax\b/i.test(x));
      if (bad.length) throw new Error(`the Info map says ${JSON.stringify(bad)}`);
      return 'screenshot T1417-info.png taken: only the PICTURE shows the badges';
    });
  },
};
