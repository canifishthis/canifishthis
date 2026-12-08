// T1464 review fix: the scale's top on the Map tab (under the day chip) and on Conditions (no chip: the scale takes its place).
// Pictures go to ctx.dir (scale-top-android-*.png).
import path from 'node:path';
import { coldStart, toMap } from './common.mjs';
export const scaleTop = {
  id: 'scale-top', inAll: false, title: 'T1464 scale top, with and without the day chip',
  async run(ctx) {
    const d = ctx.device;
    const shot = (n) => d.screenshot(path.join(ctx.dir, `scale-top-android-${n}.png`));
    await ctx.step('Map tab, then Conditions tab', async () => {
      await d.net('wifi'); d.link('full', 'none'); d.sh('cmd uimode night no');
      await coldStart(ctx, { ms: 120_000 }); await toMap(ctx); await d.sleep(10000);
      shot('map');
      ctx.flow('tab', { TAB: 'Conditions' }); await d.sleep(9000);
      shot('conditions');
      return 'ok';
    });
  },
};
